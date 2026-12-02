/**
 * OpenAI-compatible chat/completions provider.
 * Works with: NVIDIA build (build.nvidia.com), OpenAI API, and any
 * OpenAI-compatible proxy endpoint (POST /v1/chat/completions).
 * Supports function-calling tools via the standard `tools` parameter.
 */

import { BaseProvider } from './base.js';

export class OpenAICompatibleProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();

    const body = {
      model: this.model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 4096,
      stream: false,
    };

    if (tools && tools.length > 0) {
      body.tools = tools;
      body.tool_choice = 'auto';
    }

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Provider ${this.name} (${this.endpoint}) returned ${res.status}: ${errText}`
      );
    }

    const data = await res.json();
    const choice = data.choices?.[0];
    if (!choice) throw new Error(`Provider ${this.name} returned no choices`);

    const message = choice.message || {};
    const toolCalls = (message.tool_calls || []).map((tc) => ({
      id: tc.id,
      name: tc.function?.name || tc.name,
      input: typeof tc.function?.arguments === 'string'
        ? JSON.parse(tc.function.arguments)
        : (tc.function?.arguments || {}),
    }));

    return {
      text: message.content || '',
      toolCalls,
      finishReason: choice.finish_reason || 'stop',
      usage: data.usage || null,
      reasoningContent: message.reasoning_content || message.reasoning || null,
      model: data.model || this.model,
    };
  }
}
