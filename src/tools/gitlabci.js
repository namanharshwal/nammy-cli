import { fetchT } from '../http.js';
/**
 * GitLab CI/CD wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function gitlabci({ action = 'projects', token, project, ...opts }, workdir) {
  try {
    if (!token) return { error: 'GitLab token required (set GITLAB_TOKEN env var)' };

    const baseUrl = 'https://gitlab.com/api/v4';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'projects': {
        const res = await fetchT(`${baseUrl}/projects?membership=true`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ id: p.id, name: p.name, path: p.path_with_namespace, visibility: p.visibility })), null, 2), data };
      }

      case 'pipelines': {
        if (!project) return { error: 'Project ID required for pipelines' };
        const res = await fetchT(`${baseUrl}/projects/${project}/pipelines`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ id: p.id, status: p.status, ref: p.ref, sha: p.sha, created_at: p.created_at })), null, 2), data };
      }

      case 'pipeline': {
        if (!project || !opts.pipeline_id) return { error: 'Project ID and Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/pipelines/${opts.pipeline_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'jobs': {
        if (!project || !opts.pipeline_id) return { error: 'Project ID and Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/pipelines/${opts.pipeline_id}/jobs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(j => ({ id: j.id, name: j.name, stage: j.stage, status: j.status, started_at: j.started_at, finished_at: j.finished_at })), null, 2), data };
      }

      case 'job': {
        if (!project || !opts.job_id) return { error: 'Project ID and Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.job_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'job-logs': {
        if (!project || !opts.job_id) return { error: 'Project ID and Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.job_id}/trace`, { headers });
        const text = await res.text();
        return { content: text.slice(0, 50_000) };
      }

      case 'retry-job': {
        if (!project || !opts.job_id) return { error: 'Project ID and Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.job_id}/retry`, { method: 'POST', headers });
        return { content: `Job retried: ${res.status}`, status: res.status };
      }

      case 'cancel-pipeline': {
        if (!project || !opts.pipeline_id) return { error: 'Project ID and Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/pipelines/${opts.pipeline_id}/cancel`, { method: 'POST', headers });
        return { content: `Pipeline cancelled: ${res.status}`, status: res.status };
      }

      case 'retry-pipeline': {
        if (!project || !opts.pipeline_id) return { error: 'Project ID and Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/pipelines/${opts.pipeline_id}/retry`, { method: 'POST', headers });
        return { content: `Pipeline retried: ${res.status}`, status: res.status };
      }

      case 'variables': {
        if (!project) return { error: 'Project ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/variables`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(v => ({ key: v.key, value: v.value, protected: v.protected, masked: v.masked, environment_scope: v.environment_scope })), null, 2), data };
      }

      case 'create-variable': {
        if (!project || !opts.key || !opts.value) return { error: 'Project ID, key, and value required' };
        const body = { key: opts.key, value: opts.value, protected: opts.protected || false, masked: opts.masked || false, environment_scope: opts.environment_scope || '*' };
        const res = await fetchT(`${baseUrl}/projects/${project}/variables`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Variable created: ${res.status}`, status: res.status };
      }

      case 'triggers': {
        if (!project) return { error: 'Project ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/triggers`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(t => ({ id: t.id, description: t.description, token: t.token, created_at: t.created_at })), null, 2), data };
      }

      case 'trigger-pipeline': {
        if (!project || !opts.token) return { error: 'Project ID and trigger token required' };
        const body = { token: opts.token, ref: opts.ref || 'main', variables: opts.variables || {} };
        const res = await fetchT(`${baseUrl}/projects/${project}/trigger/pipeline`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Pipeline triggered: ${res.status}`, status: res.status };
      }

      default:
        return { error: `Unknown GitLab CI action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}