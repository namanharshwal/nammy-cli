/**
 * Anthropic Messages API provider (Claude).
 * Works with: https://api.anthropic.com/v1/messages
 * Supports tool use via the standard `tools` parameter.
 */

import { BaseProvider } from './base.js';

export class AnthropicProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();

    // Convert OpenAI-style messages to Anthropic format
    let system = '';
    const anthropicMessages = [];
    for (const msg of messages) {
      if (msg.role === 'system') {
        system = msg.content;
        continue;
      }
      if (msg.role === 'tool') {
        // Anthropic uses user role for tool results with tool_use id
        anthropicMessages.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: msg.toolCallId || msg.id || 'unknown',
              content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
            },
          ],
        });
        continue;
      }
      if (msg.role === 'assistant' && msg.toolCalls) {
        anthropicMessages.push({
          role: 'assistant',
          content: [
            ...(msg.content ? [{ type: 'text', text: msg.content }] : []),
            ...msg.toolCalls.map((tc) => ({
              type: 'tool_use',
              id: tc.id,
              name: tc.name,
              input: tc.input,
            })),
          ],
        });
        continue;
      }
      if (msg.role === 'user' || msg.role === 'assistant') {
        anthropicMessages.push({
          role: msg.role,
          content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
        });
      }
    }

    const body = {
      model: this.model,
      system,
      messages: anthropicMessages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 4096,
    };

    if (tools && tools.length > 0) {
      body.tools = tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }

    const res = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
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
    const textParts = [];
    const toolCalls = [];

    for (const block of data.content || []) {
      if (block.type === 'text') {
        textParts.push(block.text);
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          name: block.name,
          input: block.input || {},
        });
      }
    }

    return {
      text: textParts.join('\n'),
      toolCalls,
      finishReason: data.stop_reason || 'stop',
      usage: data.usage || null,
    };
  }
}
