import { fetchT } from '../http.js';
/**
 * Fetch tool — HTTP GET/POST to any URL.
 * Connects nammy-cli to any web-based software, API, or website.
 */

export async function fetch({ url, method = 'GET', body, headers }, workdir) {
  try {
    const fetchHeaders = { 'User-Agent': 'nammy-cli/2.0.0', ...(headers || {}) };
    const fetchOpts = { method, headers: fetchHeaders };

    if (body && method !== 'GET' && method !== 'HEAD') {
      if (typeof body === 'object') {
        fetchHeaders['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify(body);
      } else {
        fetchOpts.body = String(body);
      }
    }

    const res = await fetchT(url, fetchOpts);
    const contentType = res.headers.get('content-type') || '';
    let bodyText;

    if (contentType.includes('application/json')) {
      bodyText = JSON.stringify(await res.json(), null, 2);
    } else {
      bodyText = await res.text();
    }

    return {
      content: `HTTP ${res.status} ${res.statusText}\n${bodyText.slice(0, 50_000)}${
        bodyText.length > 50_000 ? '\n...[truncated]...' : ''
      }`,
      status: res.status,
      statusText: res.statusText,
    };
  } catch (err) {
    return { error: err.message };
  }
}
