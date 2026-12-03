import { fetchT } from '../http.js';
/**
 * Statuspage wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function statuspage({ action = 'pages', apiKey, pageId, ...opts }, workdir) {
  try {
    if (!apiKey) return { error: 'Statuspage API key required (set STATUSPAGE_API_KEY env var)' };

    const baseUrl = 'https://api.statuspage.io/v1';
    const headers = { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' };

    const baseUrlWithPage = pageId ? `https://api.statuspage.io/v1/pages/${pageId}` : 'https://api.statuspage.io/v1/pages';

    switch (action) {
      case 'pages': {
        const res = await fetchT('https://api.statuspage.io/v1/pages', { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ id: p.id, name: p.name, subdomain: p.subdomain, url: p.url, subdomain: p.subdomain })), null, 2), data };
      }

      case 'page': {
        if (!pageId) return { error: 'Page ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'components': {
        if (!pageId) return { error: 'Page ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/components`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(c => ({ id: c.id, name: c.name, status: c.status, description: c.description, group_id: c.group_id, position: c.position, created_at: c.created_at, updated_at: c.updated_at })), null, 2), data };
      }

      case 'component': {
        if (!pageId || !opts.id) return { error: 'Page ID and component ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/components/${opts.id}`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-component': {
        if (!pageId || !opts.name) return { error: 'Page ID and component name required' };
        const body = { component: { name: opts.name, description: opts.description, status: opts.status || 'operational', group_id: opts.group_id, position: opts.position, only_show_if_degraded: opts.only_show_if_degraded } };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/components`, { method: 'POST', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Component created: ${data.id}`, data };
      }

      case 'update-component': {
        if (!pageId || !opts.id) return { error: 'Page ID and component ID required' };
        const body = { component: {} };
        if (opts.name) body.component.name = opts.name;
        if (opts.description !== undefined) body.component.description = opts.description;
        if (opts.status) body.component.status = opts.status;
        if (opts.group_id) body.component.group_id = opts.group_id;
        if (opts.position) body.component.position = opts.position;
        if (opts.only_show_if_degraded !== undefined) body.component.only_show_if_degraded = opts.only_show_if_degraded;
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/components/${opts.id}`, { method: 'PATCH', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Component updated: ${data.id}`, data };
      }

      case 'delete-component': {
        if (!pageId || !opts.id) return { error: 'Page ID and component ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/components/${opts.id}`, { method: 'DELETE', headers: { 'Authorization': `OAuth ${apiKey}` } });
        return { content: `Component deleted`, status: res.status };
      }

      case 'incidents': {
        if (!pageId) return { error: 'Page ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(i => ({ id: i.id, name: i.name, status: i.status, impact: i.impact, components: i.components, scheduled_for: i.scheduled_for, scheduled_until: i.scheduled_until, created_at: i.created_at, updated_at: i.updated_at })), null, 2), data };
      }

      case 'incident': {
        if (!pageId || !opts.id) return { error: 'Page ID and incident ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents/${opts.id}`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-incident': {
        if (!pageId || !opts.name || !opts.status) return { error: 'Page ID, incident name, and status required' };
        const body = { incident: { name: opts.name, status: opts.status, impact: opts.impact || 'minor', body: opts.body, components: opts.components, started_at: opts.started_at || new Date().toISOString() } };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents`, { method: 'POST', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Incident created: ${data.id}`, data: data };
      }

      case 'update-incident': {
        if (!pageId || !opts.id) return { error: 'Page ID and incident ID required' };
        const body = { incident: {} };
        if (opts.name) body.incident.name = opts.name;
        if (opts.status) body.incident.status = opts.status;
        if (opts.impact) body.incident.impact = opts.impact;
        if (opts.body) body.incident.body = opts.body;
        if (opts.components) body.incident.components = opts.components;
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents/${opts.id}`, { method: 'PATCH', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Incident updated: ${data.id}`, data };
      }

      case 'delete-incident': {
        if (!pageId || !opts.id) return { error: 'Page ID and incident ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents/${opts.id}`, { method: 'DELETE', headers: { 'Authorization': `OAuth ${apiKey}` } });
        return { content: `Incident deleted`, status: res.status };
      }

      case 'incident-updates': {
        if (!pageId || !opts.id) return { error: 'Page ID and incident ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents/${opts.id}/incident_updates`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(u => ({ id: u.id, status: u.status, body: u.body, created_at: u.created_at })), null, 2), data };
      }

      case 'create-incident-update': {
        if (!pageId || !opts.id || !opts.status || !opts.body) return { error: 'Page ID, incident ID, status, and body required' };
        const body = { incident_update: { status: opts.status, body: opts.body, wants_twitter_update: opts.wants_twitter_update } };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/incidents/${opts.id}/incident_updates`, { method: 'POST', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Incident update created: ${data.id}`, data };
      }

      case 'subscribers': {
        if (!pageId) return { error: 'Page ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/subscribers`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, email: s.email, subscribed: s.subscribed, created_at: s.created_at })), null, 2), data };
      }

      case 'subscriber': {
        if (!pageId || !opts.id) return { error: 'Page ID and subscriber ID required' };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/subscribers/${opts.id}`, { headers: { 'Authorization': `OAuth ${apiKey}` } });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-subscriber': {
        if (!pageId || !opts.email) return { error: 'Page ID and email required' };
        const body = { subscriber: { email: opts.email, incident_notifications_subscribed: opts.incident_notifications_subscribed, component_notifications_subscribed: opts.component_notifications_subscribed } };
        const res = await fetchT(`https://api.statuspage.io/v1/pages/${pageId}/subscribers`, { method: 'POST', headers: { 'Authorization': `OAuth ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Subscriber created: ${data.id}`, data };
      }

      default:
        return { error: `Unknown Statuspage action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}