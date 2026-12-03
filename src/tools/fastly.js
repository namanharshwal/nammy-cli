import { fetchT } from '../http.js';
/**
 * Fastly CDN wrapper.
 */

export async function fastly({ action = 'services', serviceId, ...opts }, workdir) {
  try {
    const baseUrl = 'https://api.fastly.com';
    const headers = { 'Content-Type': 'application/json', 'Fastly-Key': opts.apiKey || process.env.FASTLY_API_KEY };

    if (!opts.apiKey && !process.env.FASTLY_API_KEY) return { error: 'Fastly API key required (set FASTLY_API_KEY env var)' };

    switch (action) {
      case 'services': {
        const res = await fetchT(`${baseUrl}/service`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, name: s.name, comment: s.comment, created_at: s.created_at, updated_at: s.updated_at })), null, 2), data };
      }

      case 'service': {
        if (!serviceId) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'versions': {
        if (!serviceId) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(v => ({ number: v.number, service_id: v.service_id, comment: v.comment, active: v.active, staging: v.staging, tested: v.testing, created_at: v.created_at, updated_at: v.updated_at })), null, 2), data };
      }

      case 'activate-version': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/activate`, { method: 'PUT', headers });
        return { content: `Version activated: ${opts.version}`, status: res.status };
      }

      case 'deactivate-version': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/deactivate`, { method: 'PUT', headers });
        return { content: `Version deactivated: ${opts.version}`, status: res.status };
      }

      case 'clone-version': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/clone`, { method: 'PUT', headers });
        const data = await res.json();
        return { content: `Version cloned: ${data.number}`, data };
      }

      case 'validate-version': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/validate`, { headers });
        const data = await res.json();
        return { content: `Version validated: ${opts.version}`, data };
      }

      case 'backends': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/backend`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(b => ({ name: b.name, address: b.address, port: b.port, ssl: b.ssl, condition: b.condition })), null, 2), data };
      }

      case 'create-backend': {
        if (!serviceId || !opts.version || !opts.name || !opts.address) return { error: 'Service ID, version, backend name, and address required' };
        const body = { name: opts.name, address: opts.address, port: opts.port || 80, ssl: opts.ssl || false, connect_timeout: opts.connect_timeout || 1000, first_byte_timeout: opts.first_byte_timeout || 15000, between_bytes_timeout: opts.between_bytes_timeout || 10000, condition: opts.condition };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/backend`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Backend created: ${data.name}`, data };
      }

      case 'update-backend': {
        if (!serviceId || !opts.version || !opts.name) return { error: 'Service ID, version, and backend name required' };
        const body = {};
        if (opts.address) body.address = opts.address;
        if (opts.port) body.port = opts.port;
        if (opts.ssl !== undefined) body.ssl = opts.ssl;
        if (opts.condition) body.condition = opts.condition;
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/backend/${opts.name}`, { method: 'PUT', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Backend updated: ${data.name}`, data };
      }

      case 'delete-backend': {
        if (!serviceId || !opts.version || !opts.name) return { error: 'Service ID, version, and backend name required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/backend/${opts.name}`, { method: 'DELETE', headers });
        return { content: `Backend deleted: ${opts.name}`, status: res.status };
      }

      case 'domains': {
        if (!serviceId || !opts.version) return { error: 'Service ID and version required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/domain`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ name: d.name, comment: d.comment })), null, 2), data };
      }

      case 'create-domain': {
        if (!serviceId || !opts.version || !opts.name) return { error: 'Service ID, version, and domain name required' };
        const body = { name: opts.name, comment: opts.comment };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/domain`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Domain created: ${data.name}`, data };
      }

      case 'delete-domain': {
        if (!serviceId || !opts.version || !opts.name) return { error: 'Service ID, version, and domain name required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/version/${opts.version}/domain/${opts.name}`, { method: 'DELETE', headers });
        return { content: `Domain deleted: ${opts.name}`, status: res.status };
      }

      case 'purge-all': {
        if (!serviceId) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/purge_all`, { method: 'POST', headers });
        return { content: `Purge all triggered: ${res.status}`, status: res.status };
      }

      case 'purge-url': {
        if (!serviceId || !opts.url) return { error: 'Service ID and URL required' };
        const res = await fetchT(`${baseUrl}/service/${serviceId}/purge/${opts.url}`, { method: 'DELETE', headers });
        return { content: `URL purged: ${opts.url}`, status: res.status };
      }

      case 'stats': {
        if (!serviceId || !opts.start || !opts.end) return { error: 'Service ID, start, and end required' };
        const res = await fetchT(`${baseUrl}/stats/service/${serviceId}?from=${opts.start}&to=${opts.end}&by=${opts.by || 'minute'}&region=${opts.region || 'all'}&format=${opts.format || 'json'}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      default:
        return { error: `Unknown Fastly action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}