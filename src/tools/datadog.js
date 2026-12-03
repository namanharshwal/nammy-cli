import { fetchT } from '../http.js';
/**
 * Datadog wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function datadog({ action = 'hosts', apiKey, appKey, site = 'datadoghq.com', ...opts }, workdir) {
  try {
    if (!apiKey) return { error: 'Datadog API key required (set DD_API_KEY env var)' };
    if (!appKey) return { error: 'Datadog App key required (set DD_APP_KEY env var)' };

    const baseUrl = `https://api.${site}`;
    const headers = { 'DD-API-KEY': apiKey, 'DD-APPLICATION-KEY': appKey, 'Content-Type': 'application/json' };

    switch (action) {
      case 'hosts': {
        const res = await fetchT(`https://api.${site}/api/v1/hosts`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.host_list?.map(h => ({ host_name: h.host_name, ip: h.ip, tags: h.tags_by_source, last_reported: h.last_reported })), null, 2), data: data.host_list };
      }

      case 'metrics': {
        if (!opts.query) return { error: 'Query required for metrics' };
        const url = new URL(`https://api.${site}/api/v1/query`);
        url.searchParams.append('query', opts.query);
        if (opts.from) url.searchParams.append('from', opts.from);
        if (opts.to) url.searchParams.append('to', opts.to);
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.series?.map(s => ({ metric: s.metric, points: s.pointlist })), null, 2), data: data.series };
      }

      case 'events': {
        const url = new URL(`https://api.${site}/api/v1/events`);
        if (opts.sources) url.searchParams.append('sources', opts.sources);
        if (opts.tags) url.searchParams.append('tags', opts.tags);
        if (opts.from) url.searchParams.append('from', opts.from);
        if (opts.to) url.searchParams.append('to', opts.to);
        if (opts.priority) url.searchParams.append('priority', opts.priority);
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.events?.map(e => ({ title: e.title, text: e.text, priority: e.priority, date: e.date, tags: e.tags })), null, 2), data: data.events };
      }

      case 'dashboards': {
        const res = await fetchT(`https://api.${site}/api/v1/dashboard`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.dashboards?.map(d => ({ id: d.id, title: d.title, author: d.author_name, created: d.created })), null, 2), data: data.dashboards };
      }

      case 'dashboard': {
        if (!opts.id) return { error: 'Dashboard ID required' };
        const res = await fetchT(`https://api.${site}/api/v1/dashboard/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.dashboard, null, 2), data: data.dashboard };
      }

      case 'monitors': {
        const res = await fetchT(`https://api.${site}/api/v1/monitor`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(m => ({ id: m.id, name: m.name, type: m.type, status: m.overall_state, query: m.query })), null, 2), data };
      }

      case 'monitor': {
        if (!opts.id) return { error: 'Monitor ID required' };
        const res = await fetchT(`https://api.${site}/api/v1/monitor/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-monitor': {
        if (!opts.name || !opts.query) return { error: 'Monitor name and query required' };
        const body = { name: opts.name, type: opts.type || 'metric alert', query: opts.query, message: opts.message || '', tags: opts.tags || [], options: opts.options || {} };
        const res = await fetchT(`https://api.${site}/api/v1/monitor`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Monitor created: ${data.id}`, data };
      }

      case 'downtimes': {
        const res = await fetchT(`https://api.${site}/api/v1/downtime`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, scope: d.scope, start: d.start, end: d.end, message: d.message })), null, 2), data };
      }

      case 'synthetics': {
        const res = await fetchT(`https://api.${site}/api/v1/synthetics/tests`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.tests?.map(t => ({ id: t.public_id, name: t.name, type: t.type, status: t.status, locations: t.locations })), null, 2), data: data.tests };
      }

      case 'logs': {
        const body = { filter: { query: opts.query || '', from: opts.from || 'now-1h', to: opts.to || 'now', indexes: opts.indexes }, page: { limit: opts.limit || 100, cursor: opts.cursor }, sort: opts.sort || 'desc' };
        const res = await fetchT(`https://api.${site}/api/v2/logs/events/search`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(l => ({ timestamp: l.timestamp, message: l.message, service: l.service, status: l.status, host: l.host })), null, 2), data: data.data };
      }

      default:
        return { error: `Unknown Datadog action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}