/**
 * OpenAI-compatible chat/completions provider.
 * Works with: NVIDIA build (build.nvidia.com), OpenAI API, and any
 * OpenAI-compatible proxy endpoint (POST /v1/chat/completions).
 * Supports function-calling tools via the standard `tools` parameter,
 * and true SSE token streaming (opts.stream + opts.onToken).
 */

import { BaseProvider, fetchWithRetry } from './base.js';

/** Convert internal message history to the exact wire format the API expects. */
function toAPIMessages(messages) {
  return messages.map((m) => {
    if (m.role === 'assistant' && m.toolCalls?.length) {
      return {
        role: 'assistant',
        content: m.content || '',
        tool_calls: m.toolCalls.map((tc) => ({
          type: 'function',
          id: tc.id,
          function: {
            name: tc.name,
            arguments: typeof tc.input === 'string' ? tc.input : JSON.stringify(tc.input ?? {}),
          },
        })),
      };
    }
    if (m.role === 'tool') {
      return {
        role: 'tool',
        tool_call_id: m.toolCallId,
        content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? ''),
      };
    }
    return { role: m.role, content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? '') };
  });
}

function parseToolCalls(message) {
  return (message.tool_calls || []).map((tc, i) => {
    const raw = tc.function?.arguments ?? tc.arguments;
    let input = {};
    if (typeof raw === 'string' && raw.trim()) {
      try { input = JSON.parse(raw); } catch { input = { _raw: raw }; }
    } else if (raw && typeof raw === 'object') {
      input = raw;
    }
    return {
      id: tc.id || `call_${Date.now()}_${i}`,
      name: tc.function?.name || tc.name,
      input,
    };
  });
}

/** Accumulate streamed tool_call deltas (indexed fragments) into calls. */
function accToolCalls(acc, deltaToolCalls) {
  for (const d of deltaToolCalls || []) {
    const i = d.index ?? 0;
    if (!acc[i]) acc[i] = { id: '', name: '', args: '' };
    if (d.id) acc[i].id = d.id;
    if (d.function?.name) acc[i].name += d.function.name;
    if (d.function?.arguments) acc[i].args += d.function.arguments;
  }
}

/**
 * Consume an SSE body: yields complete `data:` payload strings.
 * Handles CRLF, multi-line events, [DONE], and provider keep-alives.
 */
async function* sseData(body, idleMs) {
  const configuredIdle = Number(process.env.NAMMY_STREAM_IDLE_MS);
  const chunkTimeout = idleMs ?? (Number.isFinite(configuredIdle) && configuredIdle > 0 ? configuredIdle : 45_000);
  const decoder = new TextDecoder();
  let buf = '';
  const it = body[Symbol.asyncIterator]();
  let stalled = false;
  let stallReason = '';
  while (true) {
    let chunk;
    let timer = null;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`no stream data for ${Math.round(chunkTimeout / 1000)}s`)), chunkTimeout);
      });
      chunk = await Promise.race([it.next(), timeout]);
    } catch (err) {
      // The response headers arrived, so a read failure here is a broken or
      // idle stream. Return a recoverable result rather than hanging forever.
      stalled = true;
      stallReason = err.message || 'stream read failed';
      break;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (chunk.done) break;
    buf += decoder.decode(chunk.value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).replace(/\r$/, '');
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      yield payload;
    }
  }
  if (stalled) {
    // Cancel the locked reader where supported; do not await a broken stream.
    try {
      const closing = it.return?.();
      closing?.catch?.(() => {});
    } catch { /* best-effort cleanup */ }
    yield JSON.stringify({ nammy_stream_stalled: true, reason: stallReason });
  }
}

export class OpenAICompatibleProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();
    const wantsStream = !!opts.stream;

    const body = {
      model: this.model,
      messages: toAPIMessages(messages),
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 4096,
      stream: wantsStream,
    };

    if (tools && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const headers = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    opts.onStage?.('contacting');
    const res = await fetchWithRetry(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }, {
      // Non-streaming responses arrive only after the FULL generation, so a
      // slow/cold model needs a larger deadline; recovery uses one attempt.
      timeoutMs: wantsStream ? 120_000 : 600_000,
      retries: wantsStream ? 2 : opts.recovery ? 0 : 1,
      headersOnly: wantsStream,
    });
    opts.onStage?.(wantsStream ? 'connected-stream' : 'connected-response');

    if (!wantsStream || !res.body) {
      const data = await res.json();
      opts.onStage?.('receiving');
      const choice = data.choices?.[0];
      if (!choice) throw new Error(`Provider ${this.name} returned no choices`);
      const message = choice.message || {};
      return {
        text: message.content || '',
        toolCalls: parseToolCalls(message),
        finishReason: choice.finish_reason || 'stop',
        usage: data.usage || null,
        reasoningContent: message.reasoning_content || message.reasoning || null,
        model: data.model || this.model,
      };
    }

    // ---- SSE streaming ----
    let text = '';
    let reasoning = '';
    let finishReason = 'stop';
    let model = this.model;
    let usage = null;
    let streamError = null;
    let received = false;
    const toolAcc = [];
    const markReceiving = () => {
      if (received) return;
      received = true;
      opts.onStage?.('receiving');
    };

    for await (const payload of sseData(res.body)) {
      let evt;
      try { evt = JSON.parse(payload); } catch { continue; } // skip keep-alives
      if (evt.usage) usage = evt.usage;
      if (evt.model) model = evt.model;
      if (evt.nammy_stream_stalled) {
        finishReason = 'stalled';
        streamError = evt.reason || 'stream stalled';
      }
      const choice = evt.choices?.[0];
      if (!choice) continue;
      if (choice.finish_reason) finishReason = choice.finish_reason;
      const delta = choice.delta || {};
      if (delta.reasoning_content) {
        markReceiving();
        reasoning += delta.reasoning_content;
        opts.onReasoning?.(delta.reasoning_content);
      } else if (delta.reasoning) {
        markReceiving();
        reasoning += delta.reasoning;
        opts.onReasoning?.(delta.reasoning);
      }
      if (delta.content) {
        markReceiving();
        text += delta.content;
        opts.onToken?.(delta.content);
      }
      if (delta.tool_calls) {
        markReceiving();
        accToolCalls(toolAcc, delta.tool_calls);
      }
    }

    const toolCalls = toolAcc.map((tc, i) => {
      let input = {};
      if (tc.args && tc.args.trim()) {
        try { input = JSON.parse(tc.args); } catch { input = { _raw: tc.args }; }
      }
      return { id: tc.id || `call_${Date.now()}_${i}`, name: tc.name, input };
    });

    return {
      text,
      toolCalls,
      finishReason,
      usage,
      reasoningContent: reasoning || null,
      streamError,
      model,
    };
  }
}
