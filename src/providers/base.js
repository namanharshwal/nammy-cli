/**
 * Abstract model provider interface.
 * All providers implement chat(messages, tools, opts) -> { text, toolCalls, finishReason, usage }
 */

export class BaseProvider {
  constructor({ name, endpoint, model, apiKeyEnv }) {
    this.name = name;
    this.endpoint = endpoint;
    this.model = model;
    this.apiKeyEnv = apiKeyEnv;
  }

  getApiKey() {
    const key = process.env[this.apiKeyEnv];
    if (!key) {
      throw new Error(
        `API key not found. Set environment variable ${this.apiKeyEnv}=your-key-here`
      );
    }
    return key;
  }

  async chat(messages, tools, opts = {}) {
    throw new Error('chat() not implemented by provider');
  }
}
