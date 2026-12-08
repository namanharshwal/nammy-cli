/**
 * Abstract model provider interface.
 * All providers implement chat(messages, tools, opts) -> { text, toolCalls, finishReason, usage }
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch with hard timeout + automatic retry on transient failures.
 * Retries: network errors, timeouts, 408/429/5xx. Honors Retry-After.
 * Returns the raw Response (ok). Throws descriptive Error otherwise.
 */
export async function fetchWithRetry(url, options = {}, { retries = 2, timeoutMs = 120_000, headersOnly = false } = {}) {
  for (let attempt = 0; ; attempt++) {
    let res;
    // Streaming responses need a deadline for HEADERS, not for the entire
    // body. AbortSignal.timeout() otherwise aborts an active stream at 120s
    // even while tokens are arriving normally.
    const controller = headersOnly ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => controller.abort(new Error('response headers timed out')), timeoutMs)
      : null;
    try {
      res = await fetch(url, {
        ...options,
        signal: controller ? controller.signal : AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      const reason = controller?.signal.aborted || err.name === 'TimeoutError' ? 'timed out' : 'network error';
      if (attempt >= retries) {
        throw new Error(`Provider ${reason} after ${attempt + 1} attempt(s): ${err.message}`);
      }
      await sleep(1000 * 2 ** attempt);
      continue;
    } finally {
      // Once headers arrive, the provider's per-chunk idle watchdog owns the
      // stream lifetime. Clearing this timer is the critical distinction.
      if (timer) clearTimeout(timer);
    }
    if (res.ok) return res;
    const errText = await res.text().catch(() => '');
    const retryable = res.status === 408 || res.status === 429 || res.status >= 500;
    if (!retryable || attempt >= retries) {
      throw new Error(`Provider returned ${res.status}: ${errText.slice(0, 600)}`);
    }
    const ra = parseFloat(res.headers.get('retry-after'));
    const waitMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** attempt;
    await sleep(Math.min(waitMs, 15_000));
  }
}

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
