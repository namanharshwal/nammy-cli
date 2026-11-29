/**
 * Rate limiting — rate limit API calls and tool executions.
 * Token bucket algorithm.
 */

export class RateLimiter {
  constructor(tokensPerSecond = 10, burstSize = 20) {
    this.tokensPerSecond = tokensPerSecond;
    this.burstSize = burstSize;
    this.tokens = burstSize;
    this.lastUpdate = Date.now();
  }

  async acquire(tokens = 1) {
    this.refill();
    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return true;
    }
    const waitMs = ((tokens - this.tokens) / this.tokensPerSecond) * 1000;
    await new Promise(r => setTimeout(r, waitMs));
    this.refill();
    this.tokens -= tokens;
    return true;
  }

  refill() {
    const now = Date.now();
    const elapsed = (now - this.lastUpdate) / 1000;
    this.tokens = Math.min(this.burstSize, this.tokens + elapsed * this.tokensPerSecond);
    this.lastUpdate = now;
  }

  tryAcquire(tokens = 1) {
    this.refill();
    if (this.tokens >= tokens) {
      this.tokens -= tokens;
      return true;
    }
    return false;
  }

  status() {
    this.refill();
    return { tokens: Math.floor(this.tokens), burstSize: this.burstSize, rate: this.tokensPerSecond };
  }
}

// Global rate limiter for model API calls
const modelRateLimiter = new RateLimiter(5, 10); // 5 calls/sec, burst 10

export function getModelRateLimiter() {
  return modelRateLimiter;
}

export async function rateLimitModel() {
  await modelRateLimiter.acquire(1);
}
