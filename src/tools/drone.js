import { fetchT } from '../http.js';
/**
 * Drone CI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function drone({ action = 'repos', token, server = 'https://cloud.drone.io', ...opts }, workdir) {
  try {
    if (!token) return { error: 'Drone token required (set DRONE_TOKEN env var)' };

    const baseUrl = `${server}/api`;
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'repos': {
        const res = await fetchT(`${baseUrl}/user/repos`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(r => ({ name: r.name, full_name: r.full_name, private: r.private })), null, 2), data };
      }

      case 'builds': {
        if (!opts.repo) return { error: 'Repo required (namespace/name)' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/builds`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(b => ({ number: b.number, status: b.status, event: b.event, branch: b.branch, created: b.created })), null, 2), data };
      }

      case 'build': {
        if (!opts.repo || !opts.number) return { error: 'Repo and build number required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/builds/${opts.number}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'logs': {
        if (!opts.repo || !opts.number) return { error: 'Repo and build number required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/builds/${opts.number}/logs`, { headers });
        const text = await res.text();
        return { content: text.slice(0, 50_000) };
      }

      case 'restart': {
        if (!opts.repo || !opts.number) return { error: 'Repo and build number required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/builds/${opts.number}`, { method: 'POST', headers });
        return { content: `Build restarted: ${res.status}`, status: res.status };
      }

      case 'promote': {
        if (!opts.repo || !opts.number || !opts.target) return { error: 'Repo, build number, and target environment required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/builds/${opts.number}/promote`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ target: opts.target }),
        });
        return { content: `Build promoted to ${opts.target}: ${res.status}`, status: res.status };
      }

      case 'secrets': {
        if (!opts.repo) return { error: 'Repo required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/secrets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ name: s.name, images: s.images, events: s.events, skip_verification: s.skip_verification })), null, 2), data };
      }

      case 'create-secret': {
        if (!opts.repo || !opts.name || !opts.value) return { error: 'Repo, name, and value required' };
        const body = { name: opts.name, data: opts.value, images: opts.images || [], events: opts.events || ['push', 'tag', 'deployment'], skip_verification: opts.skip_verification || false };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/secrets`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Secret created: ${res.status}`, status: res.status };
      }

      case 'cron': {
        if (!opts.repo) return { error: 'Repo required' };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/cron`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(c => ({ name: c.name, branch: c.branch, cron: c.cron, disabled: c.disabled })), null, 2), data };
      }

      case 'create-cron': {
        if (!opts.repo || !opts.name || !opts.branch || !opts.cron) return { error: 'Repo, name, branch, and cron required' };
        const body = { name: opts.name, branch: opts.branch, cron: opts.cron };
        const res = await fetchT(`${baseUrl}/repos/${opts.repo}/cron`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Cron created: ${res.status}`, status: res.status };
      }

      default:
        return { error: `Unknown Drone action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}