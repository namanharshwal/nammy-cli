import { fetchT } from '../http.js';
/**
 * Splunk wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function splunk({ action = 'search', host = 'localhost:8089', token, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Splunk token required (set SPLUNK_TOKEN env var)' };

    const baseUrl = `https://${host}/services`;
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'search': {
        if (!opts.query) return { error: 'Search query required' };
        const body = { search: opts.query, output_mode: 'json', earliest_time: opts.earliest || '-24h', latest_time: opts.latest || 'now', count: opts.count || 100 };
        const res = await fetchT(`https://${host}:8089/services/search/jobs`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ search: opts.query, output_mode: 'json', earliest_time: opts.earliest || '-24h', latest_time: opts.latest || 'now', count: String(opts.count || 100) }),
        });
        const job = await res.json();
        const sid = job.sid;
        if (!sid) return { error: 'Failed to create search job' };

        // Wait for job to complete
        let done = false;
        while (!done) {
          await new Promise(r => setTimeout(r, 1000));
          const jobRes = await fetchT(`${baseUrl}/search/jobs/${sid}`, { headers: { 'Authorization': `Bearer ${token}` } });
          const jobData = await jobRes.json();
          done = jobData.entry[0].content.dispatchState === 'DONE';
        }

        // Get results
        const resultsRes = await fetchT(`${baseUrl}/search/jobs/${sid}/results?output_mode=json`, { headers: { 'Authorization': `Bearer ${token}` } });
        const results = await resultsRes.json();
        return { content: JSON.stringify(results.results, null, 2), results: results.results };
      }

      case 'saved-searches': {
        const res = await fetchT('https://${host}:8089/services/saved/searches?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, search: e.content.search, description: e.content.description, schedule: e.content.schedule })), null, 2), data: data.entry };
      }

      case 'saved-search': {
        if (!opts.name) return { error: 'Saved search name required' };
        const res = await fetchT(`https://${host}:8089/services/saved/searches/${opts.name}?output_mode=json`, { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.[0]?.content, null, 2), data: data.entry?.[0]?.content };
      }

      case 'run-saved': {
        if (!opts.name) return { error: 'Saved search name required' };
        const res = await fetchT(`https://${host}:8089/services/saved/searches/${opts.name}/dispatch?output_mode=json`, { method: 'POST', headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded' } });
        const job = await res.json();
        const sid = job.sid;
        if (!sid) return { error: 'Failed to dispatch saved search' };

        // Wait for completion
        let done = false;
        while (!done) {
          await new Promise(r => setTimeout(r, 1000));
          const jobRes = await fetchT(`https://${host}:8089/services/search/jobs/${sid}?output_mode=json`, { headers: { 'Authorization': `Bearer ${token}` } });
          const jobData = await jobRes.json();
          done = jobData.entry[0].content.dispatchState === 'DONE';
        }

        const resultsRes = await fetchT(`https://${host}:8089/services/search/jobs/${sid}/results?output_mode=json`, { headers: { 'Authorization': `Bearer ${token}` } });
        const results = await resultsRes.json();
        return { content: JSON.stringify(results.results, null, 2), results: results.results };
      }

      case 'alerts': {
        const res = await fetchT('https://${host}:8089/services/saved/searches?output_mode=json&search=alert_condition=*', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, search: e.content.search, alert_condition: e.content['alert_condition'], severity: e.content['alert.severity'], actions: e.content['alert.actions'] })), null, 2), data: data.entry };
      }

      case 'apps': {
        const res = await fetchT('https://${host}:8089/services/apps/local?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, label: e.content.label, version: e.content.version, author: e.content.author, description: e.content.description })), null, 2), data: data.entry };
      }

      case 'indexes': {
        const res = await fetchT('https://${host}:8089/services/data/indexes?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, currentDBSizeMB: e.content.currentDBSizeMB, maxDataSizeMB: e.content.maxDataSizeMB, frozenTimePeriodInSecs: e.content.frozenTimePeriodInSecs })), null, 2), data: data.entry };
      }

      case 'inputs': {
        const res = await fetchT('https://${host}:8089/services/data/inputs?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, type: e.content.type, index: e.content.index, sourcetype: e.content.sourcetype, disabled: e.content.disabled })), null, 2), data: data.entry };
      }

      case 'forwarders': {
        const res = await fetchT('https://${host}:8089/services/deployment/server/clients?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.map(e => ({ name: e.name, ip: e.content.ip, hostname: e.content.hostname, status: e.content.status, lastPhoneHomeTime: e.content.lastPhoneHomeTime })), null, 2), data: data.entry };
      }

      case 'health': {
        const res = await fetchT('https://${host}:8089/services/server/info?output_mode=json', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();
        return { content: JSON.stringify(data.entry?.[0]?.content, null, 2), data: data.entry?.[0]?.content };
      }

      default:
        return { error: `Unknown Splunk action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}