import { fetchT } from '../http.js';
/**
 * PagerDuty wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function pagerduty({ action = 'incidents', token, ...opts }, workdir) {
  try {
    if (!token) return { error: 'PagerDuty token required (set PAGERDUTY_TOKEN env var)' };

    const baseUrl = 'https://api.pagerduty.com';
    const headers = { 'Authorization': `Token token=${token}`, 'Accept': 'application/vnd.pagerduty+json;version=2', 'Content-Type': 'application/json' };

    switch (action) {
      case 'incidents': {
        const url = new URL('https://api.pagerduty.com/incidents');
        if (opts.statuses) url.searchParams.append('statuses[]', opts.statuses);
        if (opts.service_ids) url.searchParams.append('service_ids[]', opts.service_ids);
        if (opts.team_ids) url.searchParams.append('team_ids[]', opts.team_ids);
        if (opts.urgencies) url.searchParams.append('urgencies[]', opts.urgencies);
        if (opts.limit) url.searchParams.append('limit', String(opts.limit || 100));
        const res = await fetchT(`https://api.pagerduty.com/incidents?${url.searchParams}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.incidents?.map(i => ({ id: i.id, title: i.title, status: i.status, urgency: i.urgency, service: i.service?.summary, created_at: i.created_at, acknowledged_at: i.acknowledged_at, resolved_at: i.resolved_at })), null, 2), data: data.incidents };
      }

      case 'incident': {
        if (!opts.id) return { error: 'Incident ID required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.incident, null, 2), data: data.incident };
      }

      case 'acknowledge': {
        if (!opts.id) return { error: 'Incident ID required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}`, { method: 'PUT', headers, body: JSON.stringify({ incident: { type: 'incident_reference', status: 'acknowledged' } }) });
        return { content: `Incident acknowledged: ${res.status}`, status: res.status };
      }

      case 'resolve': {
        if (!opts.id) return { error: 'Incident ID required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}`, { method: 'PUT', headers, body: JSON.stringify({ incident: { type: 'incident_reference', status: 'resolved' } }) });
        return { content: `Incident resolved: ${res.status}`, status: res.status };
      }

      case 'escalate': {
        if (!opts.id) return { error: 'Incident ID required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}/escalate`, { method: 'POST', headers });
        return { content: `Incident escalated: ${res.status}`, status: res.status };
      }

      case 'reassign': {
        if (!opts.id || !opts.user_id) return { error: 'Incident ID and user ID required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}`, { method: 'PUT', headers, body: JSON.stringify({ incident: { type: 'incident_reference', assignments: [{ assignee: { type: 'user_reference', id: opts.user_id } }] } }) });
        return { content: `Incident reassigned: ${res.status}`, status: res.status };
      }

      case 'add-note': {
        if (!opts.id || !opts.content) return { error: 'Incident ID and note content required' };
        const res = await fetchT(`https://api.pagerduty.com/incidents/${opts.id}/notes`, { method: 'POST', headers, body: JSON.stringify({ note: { content: opts.content } }) });
        const data = await res.json();
        return { content: `Note added: ${data.note.id}`, data: data.note };
      }

      case 'services': {
        const res = await fetchT('https://api.pagerduty.com/services?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.services?.map(s => ({ id: s.id, name: s.name, description: s.description, status: s.status, escalation_policy: s.escalation_policy?.summary })), null, 2), data: data.services };
      }

      case 'service': {
        if (!opts.id) return { error: 'Service ID required' };
        const res = await fetchT(`https://api.pagerduty.com/services/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.service, null, 2), data: data.service };
      }

      case 'create-service': {
        if (!opts.name || !opts.escalation_policy_id) return { error: 'Service name and escalation policy ID required' };
        const body = { service: { name: opts.name, escalation_policy: { id: opts.escalation_policy_id, type: 'escalation_policy_reference' }, type: opts.type || 'service', description: opts.description, auto_resolve_timeout: opts.auto_resolve_timeout || 14400, acknowledgement_timeout: opts.acknowledgement_timeout || 1800 } };
        const res = await fetchT('https://api.pagerduty.com/services', { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Service created: ${data.service.id}`, data: data.service };
      }

      case 'escalation-policies': {
        const res = await fetchT('https://api.pagerduty.com/escalation_policies?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.escalation_policies?.map(e => ({ id: e.id, name: e.name, num_loops: e.num_loops, teams: e.teams?.map(t => t.summary) })), null, 2), data: data.escalation_policies };
      }

      case 'escalation-policy': {
        if (!opts.id) return { error: 'Escalation policy ID required' };
        const res = await fetchT(`https://api.pagerduty.com/escalation_policies/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.escalation_policy, null, 2), data: data.escalation_policy };
      }

      case 'users': {
        const res = await fetchT('https://api.pagerduty.com/users?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.users?.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role, type: u.type })), null, 2), data: data.users };
      }

      case 'user': {
        if (!opts.id) return { error: 'User ID required' };
        const res = await fetchT(`https://api.pagerduty.com/users/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.user, null, 2), data: data.user };
      }

      case 'teams': {
        const res = await fetchT('https://api.pagerduty.com/teams?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.teams?.map(t => ({ id: t.id, name: t.name, description: t.description, summary: t.summary })), null, 2), data: data.teams };
      }

      case 'team': {
        if (!opts.id) return { error: 'Team ID required' };
        const res = await fetchT(`https://api.pagerduty.com/teams/${opts.id}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.team, null, 2), data: data.team };
      }

      case 'schedules': {
        const res = await fetchT('https://api.pagerduty.com/schedules?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.schedules?.map(s => ({ id: s.id, name: s.name, time_zone: s.time_zone, schedule_layers: s.schedule_layers?.length })), null, 2), data: data.schedules };
      }

      case 'on-calls': {
        if (!opts.schedule_id) return { error: 'Schedule ID required' };
        const res = await fetchT(`https://api.pagerduty.com/schedules/${opts.schedule_id}/users?since=${opts.since || new Date().toISOString()}&until=${opts.until || new Date(Date.now() + 86400000).toISOString()}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.oncalls?.map(o => ({ user: o.user?.summary, start: o.start, end: o.end, level: o.level })), null, 2), data: data.oncalls };
      }

      case 'notification-rules': {
        if (!opts.user_id) return { error: 'User ID required' };
        const res = await fetchT(`https://api.pagerduty.com/users/${opts.user_id}/notification_rules`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.notification_rules?.map(n => ({ id: n.id, type: n.type, urgency: n.urgency, start_delay_in_minutes: n.start_delay_in_minutes })), null, 2), data: data.notification_rules };
      }

      case 'extensions': {
        const res = await fetchT('https://api.pagerduty.com/extensions?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.extensions?.map(e => ({ id: e.id, name: e.name, type: e.type, config: e.config })), null, 2), data: data.extensions };
      }

      case 'webhooks': {
        const res = await fetchT('https://api.pagerduty.com/webhooks?limit=100', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.webhooks?.map(w => ({ id: w.id, name: w.name, url: w.url, events: w.events })), null, 2), data: data.webhooks };
      }

      case 'analytics': {
        const res = await fetchT('https://api.pagerduty.com/analytics/metrics/incidents?since=2024-01-01T00:00:00Z', { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      default:
        return { error: `Unknown PagerDuty action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}