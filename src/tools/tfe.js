import { fetchT } from '../http.js';
/**
 * Terraform Cloud / HCP Terraform wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function tfe({ action = 'workspaces', token, organization, ...opts }, workdir) {
  try {
    if (!token) return { error: 'TFE token required (set TFE_TOKEN env var)' };
    if (!organization) return { error: 'Organization required' };

    const baseUrl = 'https://app.terraform.io/api/v2';
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/vnd.api+json',
    };

    switch (action) {
      case 'workspaces': {
        const url = `${baseUrl}/organizations/${organization}/workspaces`;
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(w => ({ id: w.id, name: w.attributes.name, status: w.attributes['current-run']?.attributes?.status })), null, 2), data: data.data };
      }

      case 'runs': {
        if (!opts.workspace) return { error: 'Workspace required for runs' };
        const url = `${baseUrl}/workspaces/${opts.workspace}/runs`;
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(r => ({ id: r.id, status: r.attributes.status, message: r.attributes.message })), null, 2), data: data.data };
      }

      case 'run': {
        if (!opts.run) return { error: 'Run ID required' };
        const url = `${baseUrl}/runs/${opts.run}`;
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'apply': {
        if (!opts.run) return { error: 'Run ID required for apply' };
        const url = `${baseUrl}/runs/${opts.run}/actions/apply`;
        const res = await fetchT(url, { method: 'POST', headers, body: JSON.stringify({ comment: opts.comment || 'Applied via nammy-cli' }) });
        return { content: `Apply triggered: ${res.status}`, status: res.status };
      }

      case 'discard': {
        if (!opts.run) return { error: 'Run ID required for discard' };
        const url = `${baseUrl}/runs/${opts.run}/actions/discard`;
        const res = await fetchT(url, { method: 'POST', headers, body: JSON.stringify({ comment: opts.comment || 'Discarded via nammy-cli' }) });
        return { content: `Run discarded: ${res.status}`, status: res.status };
      }

      case 'variables': {
        if (!opts.workspace) return { error: 'Workspace required for variables' };
        const url = `${baseUrl}/workspaces/${opts.workspace}/vars`;
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(v => ({ id: v.id, key: v.attributes.key, category: v.attributes.category, sensitive: v.attributes.sensitive })), null, 2), data: data.data };
      }

      case 'create-variable': {
        if (!opts.workspace || !opts.key || !opts.value) return { error: 'Workspace, key, and value required' };
        const url = `${baseUrl}/workspaces/${opts.workspace}/vars`;
        const body = { data: { type: 'vars', attributes: { key: opts.key, value: opts.value, category: opts.category || 'terraform', sensitive: opts.sensitive || false, hcl: opts.hcl || false } } };
        const res = await fetchT(url, { method: 'POST', headers, body: JSON.stringify(body) });
        return { content: `Variable created: ${res.status}`, status: res.status };
      }

      case 'state-versions': {
        if (!opts.workspace) return { error: 'Workspace required for state versions' };
        const url = `${baseUrl}/workspaces/${opts.workspace}/state-versions`;
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(s => ({ id: s.id, created: s.attributes['created-at'], serial: s.attributes.serial })), null, 2), data: data.data };
      }

      case 'download-state': {
        if (!opts.workspace) return { error: 'Workspace required' };
        const url = `${baseUrl}/workspaces/${opts.workspace}/current-state-version/download`;
        const res = await fetchT(url, { headers });
        if (!res.ok) return { error: `Failed to download state: ${res.status}` };
        const state = await res.json();
        return { content: JSON.stringify(state, null, 2), state };
      }

      default:
        return { error: `Unknown TFE action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}