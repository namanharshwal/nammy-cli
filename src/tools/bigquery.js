import { fetchT } from '../http.js';
/**
 * BigQuery wrapper.
 */

export async function bigquery({ action = 'datasets', project, dataset, query, ...opts }, workdir) {
  try {
    if (!project) return { error: 'Project ID required' };

    const baseUrl = 'https://bigquery.googleapis.com/bigquery/v2';
    const headers = { 'Content-Type': 'application/json' };

    switch (action) {
      case 'datasets': {
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.datasets?.map(d => ({ id: d.datasetReference.datasetId, kind: d.kind, etag: d.etag })), null, 2), data: data.datasets };
      }

      case 'dataset': {
        if (!dataset) return { error: 'Dataset ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets/${dataset}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-dataset': {
        if (!dataset) return { error: 'Dataset ID required' };
        const body = { datasetReference: { datasetId: dataset, projectId: project }, friendlyName: opts.friendlyName, description: opts.description, location: opts.location || 'US' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Dataset created: ${dataset}`, data };
      }

      case 'delete-dataset': {
        if (!dataset) return { error: 'Dataset ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets/${dataset}?deleteContents=true`, { method: 'DELETE', headers });
        return { content: `Dataset deleted: ${dataset}`, status: res.status };
      }

      case 'tables': {
        if (!dataset) return { error: 'Dataset ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets/${dataset}/tables`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.tables?.map(t => ({ tableReference: t.tableReference, creationTime: t.creationTime, expirationTime: t.expirationTime, numRows: t.numRows })), null, 2), data: data.tables };
      }

      case 'table': {
        if (!dataset || !opts.tableId) return { error: 'Dataset ID and table ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets/${dataset}/tables/${opts.tableId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'query': {
        if (!query) return { error: 'SQL query required' };
        const body = { query, useLegacySql: opts.useLegacySql !== false, maxResults: opts.maxResults || 1000, timeoutMs: opts.timeoutMs || 10000, dryRun: opts.dryRun || false, location: opts.location };
        const res = await fetchT(`${baseUrl}/projects/${project}/queries`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'query-job': {
        if (!query) return { error: 'SQL query required' };
        const body = { configuration: { query: { query, useLegacySql: opts.useLegacySql !== false, destinationTable: opts.destinationTable ? { projectId: project, datasetId: opts.datasetId, tableId: opts.tableId } : undefined, writeDisposition: opts.writeDisposition || 'WRITE_TRUNCATE', createDisposition: opts.createDisposition || 'CREATE_IF_NEEDED', priority: opts.priority || 'INTERACTIVE' } } };
        const res = await fetchT(`${baseUrl}/jobs`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Query job created: ${data.jobReference?.jobId}`, data };
      }

      case 'job': {
        if (!opts.jobId) return { error: 'Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.jobId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'job-results': {
        if (!opts.jobId) return { error: 'Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.jobId}/queryResults?maxResults=${opts.maxResults || 1000}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'cancel-job': {
        if (!opts.jobId) return { error: 'Job ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs/${opts.jobId}/cancel`, { method: 'POST', headers });
        return { content: `Job cancelled: ${opts.jobId}`, status: res.status };
      }

      case 'jobs': {
        const res = await fetchT(`${baseUrl}/projects/${project}/jobs?maxResults=${opts.maxResults || 100}&projection=${opts.projection || 'full'}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.jobs?.map(j => ({ id: j.jobReference.jobId, state: j.state, creationTime: j.creationTime, startTime: j.startTime, endTime: j.endTime, userEmail: j.userEmail })), null, 2), data: data.jobs };
      }

      case 'routines': {
        if (!dataset) return { error: 'Dataset ID required' };
        const res = await fetchT(`${baseUrl}/projects/${project}/datasets/${dataset}/routines`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.routines?.map(r => ({ routineReference: r.routineReference, routineType: r.routineType, language: r.language, created: r.creationTime, modified: r.modified })), null, 2), data: data.routines };
      }

      case 'jobs-list-all': {
        const res = await fetchT(`${baseUrl}/projects?maxResults=${opts.maxResults || 100}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.projects?.map(p => ({ id: p.projectReference.projectId, friendlyName: p.friendlyName, numericId: p.numericId })), null, 2), data: data.projects };
      }

      default:
        return { error: `Unknown BigQuery action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}