import { fetchT } from '../http.js';
/**
 * Consul wrapper.
 */

export async function consul({ action = 'services', host = 'localhost:8500', token, ...opts }, workdir) {
  try {
    const baseUrl = `http://${host}/v1`;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['X-Consul-Token'] = token;

    switch (action) {
      case 'services': {
        const res = await fetchT(`${baseUrl}/catalog/services`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(Object.keys(data || {}), null, 2), data };
      }

      case 'service': {
        if (!opts.name) return { error: 'Service name required' };
        const res = await fetchT(`${baseUrl}/catalog/service/${opts.name}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'register': {
        if (!opts.name || !opts.address || !opts.port) return { error: 'Name, address, and port required' };
        const body = {
          Name: opts.name,
          Address: opts.address,
          Port: opts.port,
          Tags: opts.tags || [],
          Check: opts.check || { HTTP: `http://${opts.address}:${opts.port}/health`, Interval: '10s' }
        };
        const res = await fetchT(`${baseUrl}/agent/service/register`, { method: 'PUT', headers, body: JSON.stringify(body) });
        return { content: `Service registered: ${res.status}`, status: res.status };
      }

      case 'deregister': {
        if (!opts.id) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/agent/service/deregister/${opts.id}`, { method: 'PUT', headers });
        return { content: `Service deregistered: ${res.status}`, status: res.status };
      }

      case 'nodes': {
        const res = await fetchT(`${baseUrl}/catalog/nodes`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(n => ({ id: n.Node, address: n.Address, datacenter: n.Datacenter })), null, 2), data };
      }

      case 'datacenters': {
        const res = await fetchT(`${baseUrl}/catalog/datacenters`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'kv-get': {
        if (!opts.key) return { error: 'Key required' };
        const res = await fetchT(`${baseUrl}/kv/${opts.key}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.[0]?.Value ? Buffer.from(data[0].Value, 'base64').toString() : null, null, 2), data };
      }

      case 'kv-put': {
        if (!opts.key || !opts.value) return { error: 'Key and value required' };
        const res = await fetchT(`${baseUrl}/kv/${opts.key}`, { method: 'PUT', headers, body: opts.value });
        return { content: `KV set: ${res.status}`, status: res.status };
      }

      case 'kv-delete': {
        if (!opts.key) return { error: 'Key required' };
        const res = await fetchT(`${baseUrl}/kv/${opts.key}`, { method: 'DELETE', headers });
        return { content: `KV deleted: ${res.status}`, status: res.status };
      }

      case 'health-checks': {
        const res = await fetchT(`${baseUrl}/health/checks`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(c => ({ id: c.CheckID, name: c.Name, status: c.Status, service: c.ServiceID })), null, 2), data };
      }

      case 'agent-self': {
        const res = await fetchT(`${baseUrl}/agent/self`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      default:
        return { error: `Unknown Consul action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}