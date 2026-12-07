/**
 * Google Gemini provider (Generative Language API).
 * Works with: https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
 * Supports function calling via tools.
 */

import { BaseProvider, fetchWithRetry } from './base.js';

export class GeminiProvider extends BaseProvider {
  constructor(config) {
    super(config);
    this.baseUrl = config.endpoint.replace(/\/$/, '');
  }

  async chat(messages, tools, opts = {}) {
    const apiKey = this.getApiKey();

    // Convert to Gemini format
    const geminiContents = [];
    let systemInstruction = '';

    for (const msg of messages) {
      if (msg.role === 'system') {
        systemInstruction = msg.content;
        continue;
      }
      const role = msg.role === 'tool' ? 'user' : msg.role === 'assistant' ? 'model' : 'user';
      const parts = [];

      if (msg.role === 'tool') {
        // Gemini expects the FUNCTION NAME here, not a call id.
        // loop.js stores the resolved name on toolName; fall back to stripping
        // the timestamp suffix from the synthetic id (name-<ts>).
        const fnName = msg.toolName
          || String(msg.toolCallId || 'unknown').replace(/-\d+.*$/, '');
        parts.push({
          functionResponse: {
            name: fnName,
            response: { result: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content) },
          },
        });
      } else if (msg.role === 'assistant' && msg.toolCalls) {
        if (msg.content) parts.push({ text: msg.content });
        for (const tc of msg.toolCalls) {
          parts.push({
            functionCall: {
              name: tc.name,
              args: tc.input || {},
            },
          });
        }
      } else {
        parts.push({ text: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content) });
      }

      geminiContents.push({ role, parts });
    }

    const body = {
      contents: geminiContents,
      generationConfig: {
        temperature: opts.temperature ?? 0.7,
        maxOutputTokens: opts.maxTokens ?? 4096,
      },
    };

    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    if (tools && tools.length > 0) {
      body.tools = [{
        functionDeclarations: tools.map((t) => {
          const fn = t.function || t;
          return {
            name: fn.name,
            description: fn.description,
            parameters: fn.parameters,
          };
        }),
      }];
    }

    const res = await fetchWithRetry(
      `${this.baseUrl}/models/${this.model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    const data = await res.json();
    const candidate = data.candidates?.[0];
    if (!candidate) throw new Error(`Provider ${this.name} returned no candidates`);

    const textParts = [];
    const toolCalls = [];

    for (const part of candidate.content?.parts || []) {
      if (part.text) textParts.push(part.text);
      if (part.functionCall) {
        toolCalls.push({
          id: part.functionCall.name + '-' + Date.now(),
          name: part.functionCall.name,
          input: part.functionCall.args || {},
        });
      }
    }

    return {
      text: textParts.join('\n'),
      toolCalls,
      finishReason: candidate.finishReason || 'stop',
      usage: data.usageMetadata || null,
    };
  }
}
