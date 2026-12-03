import { fetchT } from '../http.js';
/**
 * Cloudflare Workers wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function cloudflareWorkers({ action = 'list', accountId, scriptName, ...opts }, workdir) {
  try {
    if (!accountId) return { error: 'Account ID required' };
    const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;
    const headers = { 'Content-Type': 'application/json' };

    switch (action) {
      case 'list': {
        const res = await fetchT(`${baseUrl}/workers/scripts`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(s => ({ name: s.name, created: s.created_on, modified: s.modified_on })), null, 2), data: data.result };
      }

      case 'get': {
        if (!scriptName) return { error: 'Script name required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'create': {
        if (!scriptName || !opts.script) return { error: 'Script name and script content required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}`, {
          method: 'PUT',
          headers,
          body: opts.script
        });
        const data = await res.json();
        return { content: `Worker created: ${data.result.name}`, data: data.result };
      }

      case 'delete': {
        if (!scriptName) return { error: 'Script name required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}`, { method: 'DELETE', headers });
        return { content: `Worker deleted: ${res.status}`, status: res.status };
      }

      case 'deploy': {
        if (!scriptName || !opts.script) return { error: 'Script name and script content required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}`, {
          method: 'PUT',
          headers,
          body: opts.script
        });
        const data = await res.json();
        return { content: `Worker deployed: ${data.result.name}`, data: data.result };
      }

      case 'logs': {
        if (!scriptName) return { error: 'Script name required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}/logs`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.logs, null, 2), data: data.result?.logs };
      }

      case 'bindings': {
        if (!scriptName) return { error: 'Script name required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}/bindings`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'update-binding': {
        if (!scriptName || !opts.name || !opts.type || !opts.value) return { error: 'Script name, binding name, type, and value required' };
        const body = { name: opts.name, type: opts.type, value: opts.value };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}/bindings/${opts.name}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Binding updated: ${data.result.name}`, data: data.result };
      }

      case 'routes': {
        if (!scriptName) return { error: 'Script name required' };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}/routes`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'deploy-route': {
        if (!scriptName || !opts.pattern) return { error: 'Script name and route pattern required' };
        const body = { pattern: opts.pattern };
        const res = await fetchT(`${baseUrl}/workers/scripts/${scriptName}/routes/${opts.pattern}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Route deployed: ${data.result.pattern}`, data: data.result };
      }

      default:
        return { error: `Unknown Cloudflare Workers action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}