import { fetchT } from '../http.js';
/**
 * Grafana wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function grafana({ action = 'dashboards', url = 'http://localhost:3000', apiKey, ...opts }, workdir) {
  try {
    if (!apiKey) return { error: 'Grafana API key required (set GRAFANA_API_KEY env var)' };

    const baseUrl = `${url.replace(/\/$/, '')}/api`;
    const headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'dashboards': {
        const res = await fetchT(`${baseUrl}/search?type=dash-db`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ uid: d.uid, title: d.title, tags: d.tags, folderTitle: d.folderTitle })), null, 2), data };
      }

      case 'dashboard': {
        if (!opts.uid) return { error: 'Dashboard UID required' };
        const res = await fetchT(`${baseUrl}/dashboards/uid/${opts.uid}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.dashboard, null, 2), data: data.dashboard };
      }

      case 'create-dashboard': {
        if (!opts.dashboard) return { error: 'Dashboard JSON required' };
        const res = await fetchT(`${baseUrl}/dashboards/db`, { method: 'POST', headers, body: JSON.stringify({ dashboard: opts.dashboard, overwrite: opts.overwrite || false, message: opts.message || 'Updated via nammy-cli' }) });
        const data = await res.json();
        return { content: `Dashboard created: ${data.uid}`, data };
      }

      case 'delete-dashboard': {
        if (!opts.uid) return { error: 'Dashboard UID required' };
        const res = await fetchT(`${baseUrl}/dashboards/uid/${opts.uid}`, { method: 'DELETE', headers });
        return { content: `Dashboard deleted: ${res.status}`, status: res.status };
      }

      case 'datasources': {
        const res = await fetchT(`${baseUrl}/datasources`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, name: d.name, type: d.type, url: d.url, access: d.access })), null, 2), data };
      }

      case 'create-datasource': {
        if (!opts.name || !opts.type || !opts.url) return { error: 'Name, type, and URL required' };
        const body = { name: opts.name, type: opts.type, url: opts.url, access: opts.access || 'proxy', basicAuth: opts.basicAuth || false, jsonData: opts.jsonData || {}, secureJsonData: opts.secureJsonData || {} };
        const res = await fetchT(`${baseUrl}/datasources`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Datasource created: ${data.id}`, data };
      }

      case 'delete-datasource': {
        if (!opts.id) return { error: 'Datasource ID required' };
        const res = await fetchT(`${baseUrl}/datasources/${opts.id}`, { method: 'DELETE', headers });
        return { content: `Datasource deleted: ${res.status}`, status: res.status };
      }

      case 'alert-rules': {
        const res = await fetchT(`${baseUrl}/alerts/rules`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(a => ({ uid: a.uid, title: a.title, condition: a.condition, state: a.state, folderUID: a.folderUID })), null, 2), data };
      }

      case 'create-alert-rule': {
        if (!opts.title || !opts.condition) return { error: 'Title and condition required' };
        const body = { title: opts.title, condition: opts.condition, data: opts.data || [], folderUID: opts.folderUID, labels: opts.labels || {}, annotations: opts.annotations || {}, for: opts.for || '1m' };
        const res = await fetchT(`${baseUrl}/alerts/rules`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Alert rule created: ${data.uid}`, data };
      }

      case 'alert-instances': {
        const res = await fetchT(`${baseUrl}/alerts/instances`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(a => ({ labels: a.labels, state: a.state, value: a.value, startsAt: a.startsAt })), null, 2), data };
      }

      case 'folders': {
        const res = await fetchT(`${baseUrl}/folders`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(f => ({ uid: f.uid, title: f.title, id: f.id })), null, 2), data };
      }

      case 'create-folder': {
        if (!opts.title) return { error: 'Folder title required' };
        const res = await fetchT(`${baseUrl}/folders`, { method: 'POST', headers, body: JSON.stringify({ title: opts.title }) });
        const data = await res.json();
        return { content: `Folder created: ${data.uid}`, data };
      }

      case 'users': {
        const res = await fetchT(`${baseUrl}/users`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(u => ({ id: u.id, name: u.name, email: u.email, login: u.login, role: u.role })), null, 2), data };
      }

      case 'teams': {
        const res = await fetchT(`${baseUrl}/teams`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(t => ({ id: t.id, name: t.name, email: t.email })), null, 2), data };
      }

      case 'create-team': {
        if (!opts.name) return { error: 'Team name required' };
        const res = await fetchT(`${baseUrl}/teams`, { method: 'POST', headers, body: JSON.stringify({ name: opts.name, email: opts.email }) });
        const data = await res.json();
        return { content: `Team created: ${data.id}`, data };
      }

      case 'snapshot': {
        if (!opts.dashboardUid) return { error: 'Dashboard UID required' };
        const res = await fetchT(`${baseUrl}/dashboards/uid/${opts.dashboardUid}/snapshots`, { method: 'POST', headers, body: JSON.stringify({ name: opts.name || 'Snapshot', expires: opts.expires || 3600, key: opts.key, external: opts.external || false }) });
        const data = await res.json();
        return { content: `Snapshot created: ${data.key}`, data };
      }

      case 'playlists': {
        const res = await fetchT(`${baseUrl}/playlists`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ id: p.id, name: p.name, interval: p.interval })), null, 2), data };
      }

      case 'library-elements': {
        const res = await fetchT(`${baseUrl}/library-elements`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(e => ({ uid: e.uid, name: e.name, type: e.type, category: e.category })), null, 2), data };
      }

      case 'create-library-element': {
        if (!opts.name || !opts.model) return { error: 'Name and model required' };
        const res = await fetchT(`${baseUrl}/library-elements`, { method: 'POST', headers, body: JSON.stringify({ name: opts.name, model: opts.model, description: opts.description }) });
        const data = await res.json();
        return { content: `Library element created: ${data.uid}`, data };
      }

      case 'snapshot-list': {
        const res = await fetchT(`${baseUrl}/snapshots`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ key: s.key, name: s.name, expires: s.expires, created: s.created })), null, 2), data };
      }

      case 'delete-snapshot': {
        if (!opts.key) return { error: 'Snapshot key required' };
        const res = await fetchT(`${baseUrl}/snapshots/${opts.key}`, { method: 'DELETE', headers });
        return { content: `Snapshot deleted: ${res.status}`, status: res.status };
      }

      default:
        return { error: `Unknown Grafana action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}