import { fetchT } from '../http.js';
/**
 * GitHub Actions workflow management.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function gha({ action = 'workflows', repo, token, ...opts }, workdir) {
  try {
    if (!repo) return { error: 'Repository required (owner/repo)' };
    if (!token) return { error: 'GitHub token required (set GITHUB_TOKEN env var)' };

    const baseUrl = `https://api.github.com/repos/${repo}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };

    switch (action) {
      case 'workflows': {
        const res = await fetchT(`${baseUrl}/actions/workflows`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.workflows?.map(w => ({ id: w.id, name: w.name, state: w.state, path: w.path })), null, 2), data: data.workflows };
      }

      case 'runs': {
        const workflowId = opts.workflow_id;
        if (!workflowId) return { error: 'Workflow ID required for runs' };
        const res = await fetchT(`${baseUrl}/actions/workflows/${workflowId}/runs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.workflow_runs?.map(r => ({ id: r.id, name: r.name, status: r.status, conclusion: r.conclusion, created_at: r.created_at })), null, 2), data: data.workflow_runs };
      }

      case 'run': {
        if (!opts.run_id) return { error: 'Run ID required' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'cancel': {
        if (!opts.run_id) return { error: 'Run ID required' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/cancel`, { method: 'POST', headers });
        return { content: `Run cancelled: ${res.status}`, status: res.status };
      }

      case 'rerun': {
        if (!opts.run_id) return { error: 'Run ID required' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/rerun`, { method: 'POST', headers });
        return { content: `Run rerun triggered: ${res.status}`, status: res.status };
      }

      case 'rerun-failed': {
        if (!opts.run_id) return { error: 'Run ID required' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/rerun-failed-jobs`, { method: 'POST', headers });
        return { content: `Failed jobs rerun triggered: ${res.status}`, status: res.status };
      }

      case 'jobs': {
        if (!opts.run_id) return { error: 'Run ID required for jobs' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/jobs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.jobs?.map(j => ({ id: j.id, name: j.name, status: j.status, conclusion: j.conclusion, started_at: j.started_at, completed_at: j.completed_at })), null, 2), data: data.jobs };
      }

      case 'logs': {
        if (!opts.run_id) return { error: 'Run ID required for logs' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/logs`, { headers });
        const data = await res.text();
        return { content: data.slice(0, 50_000) };
      }

      case 'dispatch': {
        if (!opts.workflow_id) return { error: 'Workflow ID required for dispatch' };
        const body = { ref: opts.ref || 'main', inputs: opts.inputs || {} };
        const res = await fetchT(`${baseUrl}/actions/workflows/${opts.workflow_id}/dispatches`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Workflow dispatched: ${res.status}`, status: res.status };
      }

      case 'artifacts': {
        if (!opts.run_id) return { error: 'Run ID required for artifacts' };
        const res = await fetchT(`${baseUrl}/actions/runs/${opts.run_id}/artifacts`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.artifacts?.map(a => ({ id: a.id, name: a.name, size: a.size_in_bytes, expires_at: a.expires_at })), null, 2), data: data.artifacts };
      }

      case 'download-artifact': {
        if (!opts.artifact_id) return { error: 'Artifact ID required' };
        const res = await fetchT(`${baseUrl}/actions/artifacts/${opts.artifact_id}/zip`, { headers });
        const buffer = await res.arrayBuffer();
        return { content: `Artifact downloaded (${buffer.byteLength} bytes)`, size: buffer.byteLength };
      }

      case 'secrets': {
        const res = await fetchT(`${baseUrl}/actions/secrets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.secrets?.map(s => ({ name: s.name, created_at: s.created_at, updated_at: s.updated_at })), null, 2), data: data.secrets };
      }

      case 'create-secret': {
        if (!opts.name || !opts.value) return { error: 'Secret name and value required' };
        // Note: Requires public key encryption - simplified
        return { content: 'Secret creation requires public key encryption (use GitHub web UI or gh CLI)' };
      }

      case 'variables': {
        const res = await fetchT(`${baseUrl}/actions/variables`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.variables?.map(v => ({ name: v.name, value: v.value, created_at: v.created_at, updated_at: v.updated_at })), null, 2), data: data.variables };
      }

      case 'create-variable': {
        if (!opts.name || !opts.value) return { error: 'Variable name and value required' };
        const body = { name: opts.name, value: opts.value };
        const res = await fetchT(`${baseUrl}/actions/variables`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Variable created: ${res.status}`, status: res.status };
      }

      case 'caches': {
        const res = await fetchT(`${baseUrl}/actions/caches`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.actions_caches?.map(c => ({ id: c.id, key: c.key, version: c.version, size: c.size_in_bytes, created_at: c.created_at })), null, 2), data: data.actions_caches };
      }

      default:
        return { error: `Unknown GHA action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}