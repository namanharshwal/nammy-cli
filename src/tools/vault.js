import { fetchT } from '../http.js';
/**
 * Vault tools — HashiCorp Vault secrets management.
 */

export async function vault({ action = 'read', url = 'http://localhost:8200', token, path, data, field }, workdir) {
  try {
    if (!token) return { error: 'Vault token required (set VAULT_TOKEN env var)' };
    const baseUrl = url.replace(/\/$/, '');

    const headers = { 'X-Vault-Token': token, 'Content-Type': 'application/json' };

    switch (action) {
      case 'read': {
        if (!path) return { error: 'Path required for read' };
        const res = await fetchT(`${baseUrl}/v1/${path}`, { headers });
        if (res.status === 404) return { content: 'Not found' };
        const data = await res.json();
        return field ? { content: String(data.data?.data?.[field] || data.data?.[field] || ''), value: data.data?.data?.[field] || data.data?.[field] }
          : { content: JSON.stringify(data.data?.data || data.data, null, 2), data: data.data?.data || data.data };
      }

      case 'write': {
        if (!path || !data) return { error: 'Path and data required for write' };
        const res = await fetchT(`${baseUrl}/v1/${path}`, { method: 'POST', headers, body: JSON.stringify(data) });
        return { content: 'Written successfully', status: res.status };
      }

      case 'delete': {
        if (!path) return { error: 'Path required for delete' };
        const res = await fetchT(`${baseUrl}/v1/${path}`, { method: 'DELETE', headers });
        return { content: 'Deleted', status: res.status };
      }

      case 'list': {
        if (!path) return { error: 'Path required for list' };
        const res = await fetchT(`${baseUrl}/v1/${path}?list=true`, { headers });
        const response = await res.json();
        return { content: (response.data?.keys || []).join('\n'), keys: response.data?.keys || [] };
      }

      case 'enable-engine': {
        if (!path) return { error: 'Path required for enable-engine' };
        const res = await fetchT(`${baseUrl}/v1/sys/mounts/${path}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ type: 'kv-v2', ...data }),
        });
        return { content: `Engine enabled at ${path}`, status: res.status };
      }

      case 'disable-engine': {
        if (!path) return { error: 'Path required for disable-engine' };
        const res = await fetchT(`${baseUrl}/v1/sys/mounts/${path}`, { method: 'DELETE', headers });
        return { content: `Engine disabled at ${path}`, status: res.status };
      }

      case 'generate-secret': {
        if (!path) return { error: 'Path required for generate-secret' };
        const res = await fetchT(`${baseUrl}/v1/${path}/generate`, { method: 'POST', headers, body: JSON.stringify(data) });
        const response = await res.json();
        return { content: JSON.stringify(response.data, null, 2), data: response.data };
      }

      default:
        return { error: `Unknown Vault action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}