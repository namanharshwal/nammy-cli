import { fetchT } from '../http.js';
/**
 * GraphQL/REST API client — full-featured API client like Postman/Insomnia.
 */

export async function graphql({ query, variables, endpoint, headers }, workdir) {
  try {
    if (!endpoint) return { error: 'GraphQL endpoint required' };
    if (!query) return { error: 'GraphQL query required' };

    const fetchHeaders = { 'Content-Type': 'application/json', 'User-Agent': 'nammy-cli/2.0.0', ...(headers || {}) };
    const body = JSON.stringify({ query, variables: variables || {} });

    const res = await fetchT(endpoint, { method: 'POST', headers: fetchHeaders, body });
    const data = await res.json();

    return {
      content: `GraphQL ${res.status} (${Date.now()}ms)\n${JSON.stringify(data, null, 2).slice(0, 50_000)}`,
      status: res.status,
      data,
    };
  } catch (err) {
    return { error: err.message };
  }
}

export async function rest({ method = 'GET', endpoint, headers, body, params }, workdir) {
  try {
    if (!endpoint) return { error: 'REST endpoint required' };

    const url = new URL(endpoint);
    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.append(k, String(v)));
    }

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

    const start = Date.now();
    const res = await fetchT(url.toString(), fetchOpts);
    const latency = Date.now() - start;
    const contentType = res.headers.get('content-type') || '';
    let bodyText;

    if (contentType.includes('application/json')) {
      bodyText = JSON.stringify(await res.json(), null, 2);
    } else {
      bodyText = await res.text();
    }

    return {
      content: `REST ${method} ${res.status} ${res.statusText} (${latency}ms)\n${bodyText.slice(0, 50_000)}`,
      status: res.status,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return { error: err.message };
  }
}