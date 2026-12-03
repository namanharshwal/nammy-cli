import { fetchT } from '../http.js';
/**
 * GCP Cloud Functions wrapper.
 */

export async function gcf({ action = 'list-functions', project, functionName, region = 'us-central1', ...opts }, workdir) {
  try {
    if (!project) return { error: 'Project ID required' };

    const baseUrl = `https://${region}-${project}.cloudfunctions.net`;
    const headers = { 'Content-Type': 'application/json' };

    switch (action) {
      case 'list-functions': {
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/${region}/functions`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.functions?.map(f => ({ name: f.name, displayName: f.displayName, state: f.state, entryPoint: f.entryPoint, runtime: f.runtime, trigger: f.eventTrigger?.eventTriggerType })), null, 2), data: data.functions };
      }

      case 'get-function': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/${functionName}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-function': {
        if (!functionName || !opts.entryPoint || !opts.runtime || !opts.sourceArchiveUrl) return { error: 'Function name, entry point, runtime, and source archive URL required' };
        const body = {
          name: `projects/${project}/locations/${region}/functions/${functionName}`,
          displayName: opts.displayName,
          description: opts.description,
          entryPoint: opts.entryPoint,
          runtime: opts.runtime,
          sourceArchiveUrl: opts.sourceArchiveUrl,
          eventTrigger: opts.eventTrigger,
          serviceConfig: opts.serviceConfig || {}
        };
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/projects/${project}/locations/${region}/functions?functionId=${functionName}`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Function created: ${data.name}`, data };
      }

      case 'delete-function': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/${functionName}`, { method: 'DELETE', headers });
        return { content: `Function deleted: ${res.status}`, status: res.status };
      }

      case 'invoke': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`${baseUrl}/${functionName}`, {
          method: 'POST',
          headers,
          body: typeof opts.payload === 'string' ? opts.payload : JSON.stringify(opts.payload || {})
        });
        const text = await res.text();
        return { content: text, status: res.status };
      }

      case 'list-locations': {
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/projects/${project}/locations`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.locations?.map(l => ({ name: l.name, displayName: l.displayName, labels: l.labels })), null, 2), data: data.locations };
      }

      case 'generate-upload-url': {
        if (!functionName || !opts.sourceArchiveUrl) return { error: 'Function name and source archive URL required' };
        const res = await fetchT(`https://cloudfunctions.googleapis.com/v2/${functionName}:generateUploadUrl`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ sourceArchiveUrl: opts.sourceArchiveUrl })
        });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      default:
        return { error: `Unknown GCP Cloud Functions action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}