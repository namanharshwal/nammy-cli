import { fetchT } from '../http.js';
/**
 * New Relic wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function newrelic({ action = 'applications', apiKey, accountId, region = 'us', ...opts }, workdir) {
  try {
    if (!apiKey) return { error: 'New Relic API key required (set NEW_RELIC_API_KEY env var)' };
    if (!accountId) return { error: 'Account ID required' };

    const baseUrl = `https://api.${region}.newrelic.com`;
    const headers = { 'Api-Key': apiKey, 'Content-Type': 'application/json' };

    const graphqlUrl = `${baseUrl}/graphql`;

    async function graphql(query, variables) {
      const res = await fetchT(graphqlUrl, { method: 'POST', headers, body: JSON.stringify({ query, variables }) });
      return res.json();
    }

    switch (action) {
      case 'applications': {
        const query = `query { actor { account(id: ${accountId}) { applications { entities { name reporting language guid } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.applications?.entities, null, 2), data: data.data?.actor?.account?.applications?.entities };
      }

      case 'application': {
        if (!opts.guid) return { error: 'Application GUID required' };
        const query = `query { actor { entity(guid: "${opts.guid}") { name entityType guid ... on ApplicationEntityOutline { healthStatus reporting language settings { applicationId } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.entity, null, 2), data: data.data?.actor?.entity };
      }

      case 'alerts': {
        const query = `query { actor { account(id: ${accountId}) { alerts { alertsSearch(filter: {}) { entities { id name condition conditionType enabled } } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.alerts?.alertsSearch?.entities, null, 2), data: data.data?.actor?.account?.alerts?.alertsSearch?.entities };
      }

      case 'nrql': {
        if (!opts.query) return { error: 'NRQL query required' };
        const query = `query { actor { account(id: ${accountId}) { nrql(query: "${opts.query}") { results } } } }`;
        const data = await graphql(query, { query: opts.query });
        return { content: JSON.stringify(data.data?.actor?.account?.nrql?.results, null, 2), data: data.data?.actor?.account?.nrql?.results };
      }

      case 'entities': {
        const query = `query { actor { account(id: ${accountId}) { entities(filter: { domain: ${opts.domain || 'APM'}, type: ${opts.type || 'APPLICATION'}}) { entities { name entityType guid reporting domainType tags { key values } } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.entities?.entities, null, 2), data: data.data?.actor?.account?.entities?.entities };
      }

      case 'alert-policies': {
        const query = `query { actor { account(id: ${accountId}) { alerts { policiesSearch { policies { id name incidentPreference createdAt updatedAt } } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.alerts?.policiesSearch?.policies, null, 2), data: data.data?.actor?.account?.alerts?.policiesSearch?.policies };
      }

      case 'notification-channels': {
        const query = `query { actor { account(id: ${accountId}) { alerts { notificationChannelsSearch { channels { id name type destinationProperties } } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.alerts?.notificationChannelsSearch?.channels, null, 2), data: data.data?.actor?.account?.alerts?.notificationChannelsSearch?.channels };
      }

      case 'dashboards': {
        const query = `query { actor { account(id: ${accountId}) { dashboards { dashboards { name permalink owner createdAt updatedAt } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.dashboards?.dashboards, null, 2), data: data.data?.actor?.account?.dashboards?.dashboards };
      }

      case 'workloads': {
        const query = `query { actor { account(id: ${accountId}) { workloads { workloads { guid name status.permalink status.status } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.workloads?.workloads, null, 2), data: data.data?.actor?.account?.workloads?.workloads };
      }

      case 'synthetics': {
        const query = `query { actor { account(id: ${accountId}) { synthetics { monitors { guid name type status frequency locations { name } } } } } }`;
        const data = await graphql(query);
        return { content: JSON.stringify(data.data?.actor?.account?.synthetics?.monitors, null, 2), data: data.data?.actor?.account?.synthetics?.monitors };
      }

      case 'logs': {
        if (!opts.query) return { error: 'Log query required' };
        const query = `query { actor { account(id: ${accountId}) { logSearch(query: "${opts.query}") { results { timestamp message attributes { level service hostname } } } } } }`;
        const data = await graphql(query, { query: opts.query });
        return { content: JSON.stringify(data.data?.actor?.account?.logSearch?.results, null, 2), data: data.data?.actor?.account?.logSearch?.results };
      }

      default:
        return { error: `Unknown New Relic action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}