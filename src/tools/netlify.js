import { fetchT } from '../http.js';
/**
 * Netlify CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function netlify({ action = 'sites', token, site, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Netlify token required (set NETLIFY_AUTH_TOKEN env var)' };

    const baseUrl = 'https://api.netlify.com/api/v1';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'sites': {
        const res = await fetchT(`${baseUrl}/sites`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, name: s.name, url: s.url, admin_url: s.admin_url, state: s.state })), null, 2), data };
      }

      case 'site': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'deploys': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/deploys`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, state: d.state, url: d.url, commit_ref: d.commit_ref, created_at: d.created_at })), null, 2), data };
      }

      case 'deploy': {
        if (!opts.deploy_id) return { error: 'Deploy ID required' };
        const res = await fetchT(`${baseUrl}/deploys/${opts.deploy_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-deploy': {
        if (!site) return { error: 'Site ID required' };
        // For file-based deploys, would need multipart upload
        return { content: 'File-based deploy requires multipart upload (use netlify CLI)' };
      }

      case 'functions': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/functions`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(f => ({ name: f.name, path: f.path, runtime: f.runtime, schedule: f.schedule })), null, 2), data };
      }

      case 'dns': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/dns_records`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(r => ({ id: r.id, type: r.type, hostname: r.hostname, value: r.value, ttl: r.ttl })), null, 2), data };
      }

      case 'env': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/env`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(e => ({ key: e.key, values: e.values, context: e.context })), null, 2), data };
      }

      case 'set-env': {
        if (!site || !opts.key || !opts.value) return { error: 'Site ID, key, and value required' };
        const body = { key: opts.key, values: [opts.value], context: opts.context || 'all' };
        const res = await fetchT(`${baseUrl}/sites/${site}/env`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Env var set: ${res.status}`, status: res.status };
      }

      case 'snippets': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/snippets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, name: s.name, type: s.type })), null, 2), data };
      }

      case 'hooks': {
        if (!site) return { error: 'Site ID required' };
        const res = await fetchT(`${baseUrl}/sites/${site}/build_hooks`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(h => ({ id: h.id, title: h.title, branch: h.branch, url: h.url })), null, 2), data };
      }

      default:
        return { error: `Unknown Netlify action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}