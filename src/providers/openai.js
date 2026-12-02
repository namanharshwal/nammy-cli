/**
 * OpenAI-compatible chat/completions provider.
 * Works with: NVIDIA build (build.nvidia.com), OpenAI API, and any
 * OpenAI-compatible proxy endpoint (POST /v1/chat/completions).
 * Supports function-calling tools via the standard `tools` parameter.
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

export class OpenAICompatibleProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();

    const body = {
      model: this.model,
      messages: toAPIMessages(messages),
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 4096,
      stream: false,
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
}
