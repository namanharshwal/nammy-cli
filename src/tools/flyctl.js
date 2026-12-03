import { fetchT } from '../http.js';
/**
 * Fly.io CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function flyctl({ action = 'apps', token, app, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Fly.io token required (set FLY_API_TOKEN env var)' };

    const baseUrl = 'https://api.machines.dev/v1';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Fly-Version': '2023-08-01' };

    switch (action) {
      case 'apps': {
        const res = await fetchT(`https://api.fly.io/api/v1/apps`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(a => ({ name: a.name, organization: a.organization?.name, status: a.status, hostname: a.hostname })), null, 2), data };
      }

      case 'machines': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(m => ({ id: m.id, name: m.name, state: m.state, region: m.region, config: m.config })), null, 2), data };
      }

      case 'machine': {
        if (!opts.app || !opts.id) return { error: 'App name and machine ID required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'start': {
        if (!opts.app || !opts.id) return { error: 'App name and machine ID required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines/${opts.id}/start`, { method: 'POST', headers });
        return { content: `Machine started: ${res.status}`, status: res.status };
      }

      case 'stop': {
        if (!opts.app || !opts.id) return { error: 'App name and machine ID required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines/${opts.id}/stop`, { method: 'POST', headers });
        return { content: `Machine stopped: ${res.status}`, status: res.status };
      }

      case 'restart': {
        if (!opts.app || !opts.id) return { error: 'App name and machine ID required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines/${opts.id}/restart`, { method: 'POST', headers });
        return { content: `Machine restarted: ${res.status}`, status: res.status };
      }

      case 'destroy': {
        if (!opts.app || !opts.id) return { error: 'App name and machine ID required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines/${opts.id}`, { method: 'DELETE', headers });
        return { content: `Machine destroyed: ${res.status}`, status: res.status };
      }

      case 'create-machine': {
        if (!opts.app) return { error: 'App name required' };
        const body = { config: opts.config || {}, region: opts.region || 'ord', name: opts.name };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/machines`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Machine created: ${res.status}`, status: res.status };
      }

      case 'volumes': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/volumes`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(v => ({ id: v.id, name: v.name, size_gb: v.size_gb, region: v.region, state: v.state })), null, 2), data };
      }

      case 'secrets': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`https://api.fly.io/api/v1/apps/${opts.app}/secrets`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ name: s.name, digest: s.digest })), null, 2), data };
      }

      case 'set-secret': {
        if (!opts.app || !opts.name || !opts.value) return { error: 'App name, name, and value required' };
        const res = await fetchT(`https://api.fly.io/api/v1/apps/${opts.app}/secrets`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ [opts.name]: opts.value }) });
        return { content: `Secret set: ${res.status}`, status: res.status };
      }

      case 'certificates': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`https://api.fly.io/api/v1/apps/${opts.app}/certificates`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(c => ({ hostname: c.hostname, status: c.status, expires_at: c.expires_at })), null, 2), data };
      }

      case 'ips': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`https://api.fly.io/api/v1/apps/${opts.app}/ips`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(ip => ({ ip: ip.ip, type: ip.type, region: ip.region })), null, 2), data };
      }

      case 'allocations': {
        if (!opts.app) return { error: 'App name required' };
        const res = await fetchT(`${baseUrl}/apps/${opts.app}/allocations`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(a => ({ id: a.id, status: a.status, task: a.task, node_id: a.node_id })), null, 2), data };
      }

      default:
        return { error: `Unknown Fly.io action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}