import { fetchT } from '../http.js';
/**
 * CircleCI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function circleci({ action = 'projects', token, org, project, ...opts }, workdir) {
  try {
    if (!token) return { error: 'CircleCI token required (set CIRCLECI_TOKEN env var)' };

    const baseUrl = 'https://circleci.com/api/v2';
    const headers = { 'Circle-Token': token, 'Content-Type': 'application/json' };

    switch (action) {
      case 'projects': {
        const res = await fetchT(`${baseUrl}/projects`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(p => ({ name: p.name, slug: p.slug, vcs_url: p.vcs_url })), null, 2), data: data.items };
      }

      case 'pipelines': {
        if (!project) return { error: 'Project slug required' };
        const res = await fetchT(`${baseUrl}/project/${project}/pipelines`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(p => ({ id: p.id, number: p.number, state: p.state, created_at: p.created_at })), null, 2), data: data.items };
      }

      case 'pipeline': {
        if (!opts.pipeline_id) return { error: 'Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/pipeline/${opts.pipeline_id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'workflows': {
        if (!opts.pipeline_id) return { error: 'Pipeline ID required' };
        const res = await fetchT(`${baseUrl}/pipeline/${opts.pipeline_id}/workflow`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(w => ({ id: w.id, name: w.name, status: w.status, created_at: w.created_at })), null, 2), data: data.items };
      }

      case 'jobs': {
        if (!opts.workflow_id) return { error: 'Workflow ID required' };
        const res = await fetchT(`${baseUrl}/workflow/${opts.workflow_id}/job`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(j => ({ job_number: j.job_number, name: j.name, status: j.status, started_at: j.started_at, stopped_at: j.stopped_at })), null, 2), data: data.items };
      }

      case 'job': {
        if (!opts.job_number) return { error: 'Job number required' };
        const res = await fetchT(`${baseUrl}/job/${opts.job_number}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'job-logs': {
        if (!opts.job_number) return { error: 'Job number required' };
        const res = await fetchT(`${baseUrl}/job/${opts.job_number}/output`, { headers });
        const text = await res.text();
        return { content: text.slice(0, 50_000) };
      }

      case 'rerun-job': {
        if (!opts.job_number) return { error: 'Job number required' };
        const res = await fetchT(`${baseUrl}/job/${opts.job_number}/rerun`, { method: 'POST', headers });
        return { content: `Job rerun triggered: ${res.status}`, status: res.status };
      }

      case 'cancel-workflow': {
        if (!opts.workflow_id) return { error: 'Workflow ID required' };
        const res = await fetchT(`${baseUrl}/workflow/${opts.workflow_id}/cancel`, { method: 'POST', headers });
        return { content: `Workflow cancelled: ${res.status}`, status: res.status };
      }

      case 'env-vars': {
        if (!project) return { error: 'Project slug required' };
        const res = await fetchT(`${baseUrl}/project/${project}/envvar`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(v => ({ name: v.name, value: v.value })), null, 2), data: data.items };
      }

      case 'create-env-var': {
        if (!project || !opts.name || !opts.value) return { error: 'Project slug, name, and value required' };
        const body = { name: opts.name, value: opts.value };
        const res = await fetchT(`${baseUrl}/project/${project}/envvar`, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Env var created: ${res.status}`, status: res.status };
      }

      case 'contexts': {
        const res = await fetchT(`${baseUrl}/context`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.items?.map(c => ({ id: c.id, name: c.name })), null, 2), data: data.items };
      }

      default:
        return { error: `Unknown CircleCI action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}