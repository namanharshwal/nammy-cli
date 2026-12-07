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
async function* sseData(body, idleMs = 90_000) {
  const decoder = new TextDecoder();
  let buf = '';
  const it = body[Symbol.asyncIterator]();
  let stalled = false;
  while (true) {
    let chunk;
    try {
      chunk = await Promise.race([
        it.next(),
        new Promise((_, rej) => setTimeout(() => rej(new Error('stream-idle-timeout')), idleMs)),
      ]);
    } catch (err) {
      if (err.message === 'stream-idle-timeout') { stalled = true; break; }
      throw err;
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
  // Stream stalled mid-generation: emit a truncation marker so the loop's
  // continuation logic retries instead of hanging forever.
  if (stalled) {
    yield JSON.stringify({ nammy_stream_stalled: true, finish_reason: 'length' });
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

    const res = await fetchWithRetry(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!wantsStream || !res.body) {
      const data = await res.json();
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
    const toolAcc = [];

    for await (const payload of sseData(res.body)) {
      let evt;
      try { evt = JSON.parse(payload); } catch { continue; } // skip keep-alives
      if (evt.usage) usage = evt.usage;
      if (evt.model) model = evt.model;
      if (evt.nammy_stream_stalled) finishReason = 'length'; // idle-stalled stream → continuation
      const choice = evt.choices?.[0];
      if (!choice) continue;
      if (choice.finish_reason) finishReason = choice.finish_reason;
      const delta = choice.delta || {};
      if (delta.reasoning_content) {
        reasoning += delta.reasoning_content;
        opts.onReasoning?.(delta.reasoning_content);
      } else if (delta.reasoning) {
        reasoning += delta.reasoning;
        opts.onReasoning?.(delta.reasoning);
      }
      if (delta.content) {
        text += delta.content;
        opts.onToken?.(delta.content);
      }
      if (delta.tool_calls) accToolCalls(toolAcc, delta.tool_calls);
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
      model,
    };
  }
}
