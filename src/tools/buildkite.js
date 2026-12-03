import { fetchT } from '../http.js';
/**
 * Buildkite wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function buildkite({ action = 'orgs', token, org, pipeline, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Buildkite token required (set BUILDKITE_TOKEN env var)' };

    const baseUrl = 'https://api.buildkite.com/v2';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'orgs': {
        const res = await fetchT(`${baseUrl}/organizations`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(o => ({ slug: o.slug, name: o.name, url: o.url })), null, 2), data };
      }

      case 'pipelines': {
        if (!org) return { error: 'Organization slug required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ slug: p.slug, name: p.name, url: p.url, provider: p.provider })), null, 2), data };
      }

      case 'builds': {
        if (!org || !opts.pipeline) return { error: 'Org and pipeline required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(b => ({ number: b.number, state: b.state, branch: b.branch, commit: b.commit, created_at: b.created_at })), null, 2), data };
      }

      case 'build': {
        if (!org || !opts.pipeline || !opts.number) return { error: 'Org, pipeline, and build number required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'jobs': {
        if (!org || !opts.pipeline || !opts.number) return { error: 'Org, pipeline, and build number required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}/jobs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(j => ({ id: j.id, name: j.name, state: j.state, agent: j.agent?.name, started_at: j.started_at, finished_at: j.finished_at })), null, 2), data };
      }

      case 'job': {
        if (!org || !opts.pipeline || !opts.number || !opts.job_id) return { error: 'Org, pipeline, build number, and job ID required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}/jobs/${opts.job_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'job-logs': {
        if (!org || !opts.pipeline || !opts.number || !opts.job_id) return { error: 'Org, pipeline, build number, and job ID required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}/jobs/${opts.job_id}/log`, { headers });
        const text = await res.text();
        return { content: text.slice(0, 50_000) };
      }

      case 'rebuild': {
        if (!org || !opts.pipeline || !opts.number) return { error: 'Org, pipeline, and build number required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}/rebuild`, { method: 'PUT', headers });
        return { content: `Build rebuild triggered: ${res.status}`, status: res.status };
      }

      case 'cancel': {
        if (!org || !opts.pipeline || !opts.number) return { error: 'Org, pipeline, and build number required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/pipelines/${opts.pipeline}/builds/${opts.number}/cancel`, { method: 'PUT', headers });
        return { content: `Build cancelled: ${res.status}`, status: res.status };
      }

      case 'agents': {
        if (!org) return { error: 'Org required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/agents`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(a => ({ id: a.id, name: a.name, hostname: a.hostname, version: a.version, connected: a.connected })), null, 2), data };
      }

      case 'emails': {
        if (!org) return { error: 'Org required' };
        const res = await fetchT(`${baseUrl}/organizations/${org}/emails`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(e => ({ email: e.email, verified: e.verified, primary: e.primary })), null, 2), data };
      }

      default:
        return { error: `Unknown Buildkite action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}