/**
 * Anthropic Messages API provider (Claude).
 * Works with: https://api.anthropic.com/v1/messages
 * Supports tool use via the standard `tools` parameter.
 */

import { BaseProvider, fetchWithRetry } from './base.js';

export class AnthropicProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();

    // Convert OpenAI-style messages to Anthropic format
    let system = '';
    const converted = [];
    for (const msg of messages) {
      if (msg.role === 'system') {
        system = msg.content;
        continue;
      }
      if (msg.role === 'tool') {
        // Anthropic uses user role for tool results with tool_use id
        converted.push({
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
        converted.push({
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
        converted.push({
          role: msg.role,
          content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
        });
      }
    }

    // Merge consecutive same-role messages (Anthropic rejects them)
    const anthropicMessages = [];
    for (const msg of converted) {
      const prev = anthropicMessages[anthropicMessages.length - 1];
      if (prev && prev.role === msg.role && typeof prev.content === 'string' && typeof msg.content === 'string') {
        prev.content = `${prev.content}\n\n${msg.content}`;
      } else if (prev && prev.role === msg.role && Array.isArray(prev.content) && Array.isArray(msg.content)) {
        prev.content = [...prev.content, ...msg.content];
      } else {
        anthropicMessages.push(msg);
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
      body.tools = tools.map((t) => {
        const fn = t.function || t;
        return {
          name: fn.name,
          description: fn.description,
          input_schema: fn.parameters,
        };
      });
    }

    const res = await fetchWithRetry(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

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
