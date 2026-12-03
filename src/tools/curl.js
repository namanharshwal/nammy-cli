import { fetchT } from '../http.js';
/**
 * Curl tool — make HTTP requests to any URL with full control.
 * Like `curl` but built-in.
 */

export async function curl({ url, method = 'GET', headers, body, data, follow = true, maxRedirects = 10 }, workdir) {
  try {
    const fetchHeaders = { 'User-Agent': 'nammy-cli/2.0.0', ...(headers || {}) };
    const fetchOpts = { method, headers: fetchHeaders, redirect: follow ? 'follow' : 'manual' };

    if (body || data) {
      const bodyContent = body || data;
      if (typeof bodyContent === 'object') {
        fetchHeaders['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify(bodyContent);
      } else {
        fetchOpts.body = String(bodyContent);
      }
    }

    const start = Date.now();
    const res = await fetchT(url, fetchOpts);
    const latency = Date.now() - start;
    const contentType = res.headers.get('content-type') || '';
    let bodyText;

    if (contentType.includes('application/json')) {
      bodyText = JSON.stringify(await res.json(), null, 2);
    } else {
      bodyText = await res.text();
    }

    return {
      content: `HTTP ${res.status} ${res.statusText} (${latency}ms)\n${bodyText.slice(0, 50_000)}${
        bodyText.length > 50_000 ? '\n...[truncated]...' : ''
      }`,
      status: res.status,
      statusText: res.statusText,
      latencyMs: latency,
      headers: Object.fromEntries(res.headers.entries()),
    };
  } catch (err) {
    return { error: err.message };
  }
}
