import { fetchT } from '../http.js';
/**
 * Render CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function render({ action = 'services', token, service, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Render token required (set RENDER_API_KEY env var)' };

    const baseUrl = 'https://api.render.com/v1';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'services': {
        const res = await fetchT(`${baseUrl}/services`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, name: s.name, type: s.type, status: s.status, createdAt: s.createdAt })), null, 2), data };
      }

      case 'service': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'deploys': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/deploys`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, status: d.status, commit: d.commit, createdAt: d.createdAt, finishedAt: d.finishedAt })), null, 2), data };
      }

      case 'deploy': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/deploys`, { method: 'POST', headers, body: JSON.stringify({ clearCache: opts.clearCache || false }) });
        const data = await res.json();
        return { content: `Deploy triggered: ${data.id}`, data };
      }

      case 'builds': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/builds`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(b => ({ id: b.id, status: b.status, commit: b.commit, createdAt: b.createdAt, finishedAt: b.finishedAt })), null, 2), data };
      }

      case 'jobs': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/jobs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(j => ({ id: j.id, name: j.name, status: j.status, createdAt: j.createdAt, finishedAt: j.finishedAt })), null, 2), data };
      }

      case 'env-vars': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/env-vars`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(e => ({ key: e.key, value: e.value })), null, 2), data };
      }

      case 'set-env-var': {
        if (!service || !opts.key || !opts.value) return { error: 'Service ID, key, and value required' };
        const body = { key: opts.key, value: opts.value };
        const res = await fetchT(`${baseUrl}/services/${service}/env-vars`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Env var set: ${res.status}`, status: res.status };
      }

      case 'custom-domains': {
        if (!service) return { error: 'Service ID required' };
        const res = await fetchT(`${baseUrl}/services/${service}/custom-domains`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, name: d.name, status: d.status, cname: d.cname })), null, 2), data };
      }

      case 'add-custom-domain': {
        if (!service || !opts.name) return { error: 'Service ID and domain name required' };
        const body = { name: opts.name };
        const res = await fetchT(`${baseUrl}/services/${service}/custom-domains`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Custom domain added: ${res.status}`, status: res.status };
      }

      default:
        return { error: `Unknown Render action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}