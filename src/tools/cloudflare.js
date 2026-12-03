import { fetchT } from '../http.js';
/**
 * Cloudflare CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function cloudflare({ action = 'zones', token, accountId, zoneId, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Cloudflare token required (set CLOUDFLARE_API_TOKEN env var)' };

    const baseUrl = 'https://api.cloudflare.com/client/v4';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'zones': {
        const res = await fetchT(`${baseUrl}/zones`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(z => ({ id: z.id, name: z.name, status: z.status, plan: z.plan?.name })), null, 2), data: data.result };
      }

      case 'zone': {
        if (!zoneId) return { error: 'Zone ID required' };
        const res = await fetchT(`${baseUrl}/zones/${zoneId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'dns': {
        if (!zoneId) return { error: 'Zone ID required' };
        const res = await fetchT(`${baseUrl}/zones/${zoneId}/dns_records`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(r => ({ id: r.id, type: r.type, name: r.name, content: r.content, ttl: r.ttl, proxied: r.proxied })), null, 2), data: data.result };
      }

      case 'create-dns': {
        if (!zoneId || !opts.type || !opts.name || !opts.content) return { error: 'Zone ID, type, name, and content required' };
        const body = { type: opts.type, name: opts.name, content: opts.content, ttl: opts.ttl || 1, proxied: opts.proxied || false };
        const res = await fetchT(`${baseUrl}/zones/${zoneId}/dns_records`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `DNS record created: ${data.success}`, data: data.result };
      }

      case 'delete-dns': {
        if (!zoneId || !opts.id) return { error: 'Zone ID and DNS record ID required' };
        const res = await fetchT(`${baseUrl}/zones/${zoneId}/dns_records/${opts.id}`, { method: 'DELETE', headers });
        const data = await res.json();
        return { content: `DNS record deleted: ${data.success}`, data: data.result };
      }

      case 'workers': {
        if (!accountId) return { error: 'Account ID required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/workers/scripts`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(w => ({ id: w.id, script_name: w.script_name, modified_on: w.modified_on })), null, 2), data: data.result };
      }

      case 'worker': {
        if (!accountId || !opts.name) return { error: 'Account ID and worker name required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/workers/scripts/${opts.name}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'deploy-worker': {
        if (!accountId || !opts.name || !opts.script) return { error: 'Account ID, worker name, and script content required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/workers/scripts/${opts.name}`, { method: 'PUT', headers, body: opts.script });
        const data = await res.json();
        return { content: `Worker deployed: ${data.success}`, data: data.result };
      }

      case 'kv-namespaces': {
        if (!accountId) return { error: 'Account ID required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/storage/kv/namespaces`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(k => ({ id: k.id, title: k.title })), null, 2), data: data.result };
      }

      case 'kv': {
        if (!accountId || !opts.namespaceId) return { error: 'Account ID and namespace ID required' };
        if (opts.action === 'list') {
          const res = await fetchT(`${baseUrl}/accounts/${accountId}/storage/kv/namespaces/${opts.namespaceId}/keys`, { headers });
          const data = await res.json();
          return { content: JSON.stringify(data.result?.map(k => ({ name: k.name, expiration: k.expiration })), null, 2), data: data.result };
        } else if (opts.action === 'get') {
          if (!opts.key) return { error: 'Key required for get' };
          const res = await fetchT(`${baseUrl}/accounts/${accountId}/storage/kv/namespaces/${opts.namespaceId}/values/${opts.key}`, { headers });
          const text = await res.text();
          return { content: text, value: text };
        } else if (opts.action === 'put') {
          if (!opts.key || !opts.value) return { error: 'Key and value required for put' };
          const res = await fetchT(`${baseUrl}/accounts/${accountId}/storage/kv/namespaces/${opts.namespaceId}/values/${opts.key}`, { method: 'PUT', headers, body: opts.value });
          return { content: `KV value set: ${res.status}`, status: res.status };
        } else if (opts.action === 'delete') {
          if (!opts.key) return { error: 'Key required for delete' };
          const res = await fetchT(`${baseUrl}/accounts/${accountId}/storage/kv/namespaces/${opts.namespaceId}/values/${opts.key}`, { method: 'DELETE', headers });
          return { content: `KV key deleted: ${res.status}`, status: res.status };
        }
        return { error: 'Invalid KV action' };
      }

      case 'pages': {
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/pages/projects`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(p => ({ name: p.name, production_branch: p.production_branch, subdomain: p.subdomain, created_on: p.created_on })), null, 2), data: data.result };
      }

      case 'd1-databases': {
        if (!accountId) return { error: 'Account ID required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/d1/database`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(d => ({ name: d.name, uuid: d.uuid, created_on: d.created_on })), null, 2), data: data.result };
      }

      case 'd1-query': {
        if (!accountId || !opts.databaseId || !opts.query) return { error: 'Account ID, database ID, and query required' };
        const body = { sql: opts.query };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/d1/database/${opts.databaseId}/query`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'r2-buckets': {
        if (!accountId) return { error: 'Account ID required' };
        const res = await fetchT(`${baseUrl}/accounts/${accountId}/r2/buckets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(b => ({ name: b.name, created_on: b.created_on })), null, 2), data: data.result };
      }

      default:
        return { error: `Unknown Cloudflare action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}