import { fetchT } from '../http.js';
/**
 * Opsgenie wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function opsgenie({ action = 'alerts', apiKey, region = 'us', ...opts }, workdir) {
  try {
    if (!apiKey) return { error: 'Opsgenie API key required (set OPSGENIE_API_KEY env var)' };

    const baseUrl = `https://api.${region}.opsgenie.com/v2`;
    const headers = { 'Authorization': `GenieKey ${apiKey}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'alerts': {
        const url = new URL('https://api.opsgenie.com/v2/alerts');
        if (opts.query) url.searchParams.append('query', opts.query);
        if (opts.limit) url.searchParams.append('limit', String(opts.limit || 100));
        if (opts.offset) url.searchParams.append('offset', String(opts.offset || 0));
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts?${new URLSearchParams(opts.query ? { query: opts.query } : {}).toString()}`, { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(a => ({ id: a.id, message: a.message, status: a.status, priority: a.priority, createdAt: a.createdAt, acknowledgedAt: a.acknowledgedAt, closedAt: a.closedAt, owner: a.owner, tags: a.tags, details: a.details })), null, 2), data: data.data };
      }

      case 'alert': {
        if (!opts.id) return { error: 'Alert ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}`, { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'create-alert': {
        if (!opts.message) return { error: 'Alert message required' };
        const body = { message: opts.message, alias: opts.alias, description: opts.description, priority: opts.priority || 'P3', details: opts.details, tags: opts.tags || [], entity: opts.entity, source: opts.source || 'nammy-cli', actions: opts.actions || [] };
        const res = await fetchT('https://api.opsgenie.com/v2/alerts', { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Alert created: ${data.data.id}`, data: data.data };
      }

      case 'acknowledge': {
        if (!opts.id) return { error: 'Alert ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/acknowledge`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: `Alert acknowledged: ${data.result}`, data: data.data };
      }

      case 'close': {
        if (!opts.id) return { error: 'Alert ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/close`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: `Alert closed: ${data.result}`, data: data.data };
      }

      case 'add-note': {
        if (!opts.id || !opts.note) return { error: 'Alert ID and note required' };
        const body = { note: opts.note };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/notes`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Note added: ${data.result}`, data: data.data };
      }

      case 'snooze': {
        if (!opts.id) return { error: 'Alert ID required' };
        const body = { endTime: opts.endTime || new Date(Date.now() + 3600000).toISOString() };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/snooze`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Alert snoozed: ${data.result}`, data: data.data };
      }

      case 'un-snooze': {
        if (!opts.id) return { error: 'Alert ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/unsnooze`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: `Alert unsnoozed: ${data.result}`, data: data.data };
      }

      case 'escalate': {
        if (!opts.id) return { error: 'Alert ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/alerts/${opts.id}/escalate`, { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: `Alert escalated: ${data.result}`, data: data.data };
      }

      case 'policies': {
        const res = await fetchT('https://api.opsgenie.com/v2/policies', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(p => ({ id: p.id, name: p.name, type: p.type, enabled: p.enabled })), null, 2), data: data.data };
      }

      case 'integrations': {
        const res = await fetchT('https://api.opsgenie.com/v2/integrations', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(i => ({ id: i.id, name: i.name, type: i.type, enabled: i.enabled })), null, 2), data: data.data };
      }

      case 'heartbeats': {
        const res = await fetchT('https://api.opsgenie.com/v2/heartbeats', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(h => ({ id: h.id, name: h.name, interval: h.interval, enabled: h.enabled, lastReceivedAt: h.lastReceivedAt, expired: h.expired })), null, 2), data: data.data };
      }

      case 'create-heartbeat': {
        if (!opts.name || !opts.interval) return { error: 'Name and interval required' };
        const body = { name: opts.name, interval: opts.interval, intervalUnit: opts.intervalUnit || 'minutes', enabled: opts.enabled !== false, description: opts.description };
        const res = await fetchT('https://api.opsgenie.com/v2/heartbeats', { method: 'POST', headers: { 'Authorization': `GenieKey ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Heartbeat created: ${data.data.id}`, data: data.data };
      }

      case 'schedules': {
        const res = await fetchT('https://api.opsgenie.com/v2/schedules', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(s => ({ id: s.id, name: s.name, enabled: s.enabled, timezone: s.timezone, owner: s.ownerTeam?.name })), null, 2), data: data.data };
      }

      case 'schedule': {
        if (!opts.id) return { error: 'Schedule ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/schedules/${opts.id}`, { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'on-calls': {
        if (!opts.id) return { error: 'Schedule ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/schedules/${opts.id}/on-calls?flat=true&date=${opts.date || new Date().toISOString()}&interval=${opts.interval || 7}`, { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.onCallParticipants?.map(p => ({ user: p.user?.username, start: p.startDate, end: p.endDate })), null, 2), data: data.data?.onCallParticipants };
      }

      case 'teams': {
        const res = await fetchT('https://api.opsgenie.com/v2/teams', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(t => ({ id: t.id, name: t.name, description: t.description })), null, 2), data: data.data };
      }

      case 'team': {
        if (!opts.id) return { error: 'Team ID required' };
        const res = await fetchT(`https://api.opsgenie.com/v2/teams/${opts.id}`, { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      case 'users': {
        const res = await fetchT('https://api.opsgenie.com/v2/users', { headers: { 'Authorization': `GenieKey ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.data?.map(u => ({ id: u.id, username: u.username, fullName: u.fullName, email: u.email, role: u.role })), null, 2), data: data.data };
      }

      default:
        return { error: `Unknown Opsgenie action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}