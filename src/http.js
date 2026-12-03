/**
 * Shared HTTP helper for tool files: fetch with a hard timeout so a stalled
 * endpoint can never hang the agent. Caller-supplied signals are respected.
 */
export function fetchT(url, opts = {}, timeoutMs = 60_000) {
  const { signal, ...rest } = opts;
  return fetch(url, { ...rest, signal: signal ?? AbortSignal.timeout(timeoutMs) });
}
