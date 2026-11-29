/**
 * Railway CLI wrapper.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function railway({ action = 'projects', token, project, environment, service, ...opts }, workdir) {
  try {
    if (!token) return { error: 'Railway token required (set RAILWAY_TOKEN env var)' };

    const baseUrl = 'https://backboard.railway.app/graphql/v2';
    const headers = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

    const graphqlQuery = (query, variables) => fetch(baseUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    }).then(r => r.json());

    switch (action) {
      case 'projects': {
        const query = `query { projects { edges { node { id name description createdAt } } } }`;
        const data = await graphqlQuery(query);
        return { content: JSON.stringify(data.data?.projects?.edges?.map(e => e.node), null, 2), data: data.data?.projects?.edges?.map(e => e.node) };
      }

      case 'environments': {
        if (!project) return { error: 'Project ID required' };
        const query = `query { project(id: "${project}") { environments { edges { node { id name createdAt } } } } }`;
        const data = await graphqlQuery(query, { project });
        return { content: JSON.stringify(data.data?.project?.environments?.edges?.map(e => e.node), null, 2), data: data.data?.project?.environments?.edges?.map(e => e.node) };
      }

      case 'services': {
        if (!project || !environment) return { error: 'Project ID and Environment ID required' };
        const query = `query { environment(id: "${environment}") { services { edges { node { id name createdAt status } } } } }`;
        const data = await graphqlQuery(query, { environment });
        return { content: JSON.stringify(data.data?.environment?.services?.edges?.map(e => e.node), null, 2), data: data.data?.environment?.services?.edges?.map(e => e.node) };
      }

      case 'deployments': {
        if (!project || !environment || !service) return { error: 'Project, environment, and service required' };
        const query = `query { service(id: "${service}") { deployments(first: 10) { edges { node { id status createdAt createdBy { username } } } } } }`;
        const data = await graphqlQuery(query, { service });
        return { content: JSON.stringify(data.data?.service?.deployments?.edges?.map(e => e.node), null, 2), data: data.data?.service?.deployments?.edges?.map(e => e.node) };
      }

      case 'logs': {
        if (!project || !environment || !service) return { error: 'Project, environment, and service required' };
        const query = `query { service(id: "${service}") { logs(first: 100) { edges { node { timestamp message severity } } } } }`;
        const data = await graphqlQuery(query, { service });
        return { content: JSON.stringify(data.data?.service?.logs?.edges?.map(e => e.node), null, 2), data: data.data?.service?.logs?.edges?.map(e => e.node) };
      }

      case 'variables': {
        if (!project) return { error: 'Project ID required' };
        const query = `query { project(id: "${project}") { variables { edges { node { name value } } } } }`;
        const data = await graphqlQuery(query, { project });
        return { content: JSON.stringify(data.data?.project?.variables?.edges?.map(e => e.node), null, 2), data: data.data?.project?.variables?.edges?.map(e => e.node) };
      }

      case 'set-variable': {
        if (!project || !opts.name || !opts.value) return { error: 'Project ID, name, and value required' };
        const mutation = `mutation { variableUpsert(input: { projectId: "${project}", name: "${opts.name}", value: "${opts.value}" }) { variable { name value } } }`;
        const data = await graphqlQuery(mutation);
        return { content: `Variable set: ${JSON.stringify(data.data?.variableUpsert?.variable)}`, data: data.data?.variableUpsert?.variable };
      }

      case 'deploy': {
        if (!project || !environment || !service) return { error: 'Project, environment, and service required' };
        const mutation = `mutation { deploymentCreate(input: { environmentId: "${environment}", serviceId: "${service}" }) { deployment { id status } } }`;
        const data = await graphqlQuery(mutation);
        return { content: `Deploy triggered: ${JSON.stringify(data.data?.deploymentCreate?.deployment)}`, data: data.data?.deploymentCreate?.deployment };
      }

      default:
        return { error: `Unknown Railway action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}