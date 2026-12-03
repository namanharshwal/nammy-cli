import { fetchT } from '../http.js';
/**
 * AWS Lambda wrapper.
 */

export async function lambda({ action = 'list-functions', functionName, payload, qualifier, ...opts }, workdir) {
  try {
    const baseUrl = `https://lambda.${opts.region || 'us-east-1'}.amazonaws.com/2021-10-31`;
    const headers = { 'Content-Type': 'application/json', 'X-Amz-Invocation-Type': opts.invocationType || 'RequestResponse' };

    switch (action) {
      case 'list-functions': {
        const res = await fetchT(`${baseUrl}/functions?MaxItems=${opts.maxItems || 50}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.Functions?.map(f => ({ name: f.FunctionName, arn: f.FunctionArn, runtime: f.Runtime, state: f.State, lastModified: f.LastModified })), null, 2), data: data.Functions };
      }

      case 'get-function': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`${baseUrl}/functions/${functionName}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.Configuration, null, 2), data: data.Configuration };
      }

      case 'invoke': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`${baseUrl}/functions/${functionName}/invocations`, {
          method: 'POST',
          headers,
          body: typeof payload === 'string' ? payload : JSON.stringify(payload || {})
        });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-function': {
        if (!functionName || !opts.role || !opts.handler || !opts.runtime) return { error: 'Function name, role, handler, and runtime required' };
        const body = {
          FunctionName: functionName,
          Role: opts.role,
          Handler: opts.handler,
          Runtime: opts.runtime,
          Code: { S3Bucket: opts.s3Bucket, S3Key: opts.s3Key, S3ObjectVersion: opts.s3ObjectVersion },
          Description: opts.description,
          Timeout: opts.timeout || 3,
          MemorySize: opts.memorySize || 128
        };
        const res = await fetchT(`${baseUrl}/functions`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Function created: ${data.FunctionArn}`, data };
      }

      case 'update-function-code': {
        if (!functionName) return { error: 'Function name required' };
        const body = { FunctionName: functionName, ...(opts.s3Bucket ? { S3Bucket: opts.s3Bucket, S3Key: opts.s3Key } : { ZipFile: opts.zipFile }) };
        const res = await fetchT(`${baseUrl}/functions/${functionName}/code`, { method: 'PUT', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Function code updated: ${data.FunctionArn}`, data };
      }

      case 'delete-function': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`${baseUrl}/functions/${functionName}`, { method: 'DELETE', headers });
        return { content: `Function deleted: ${res.status}`, status: res.status };
      }

      case 'list-layers': {
        const res = await fetchT(`${baseUrl}/layers?MaxItems=${opts.maxItems || 50}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.Layers?.map(l => ({ name: l.LayerName, arn: l.LayerArn, latestMatchingVersion: l.LatestMatchingVersion })), null, 2), data: data.Layers };
      }

      case 'list-event-source-mappings': {
        if (!functionName) return { error: 'Function name required' };
        const res = await fetchT(`${baseUrl}/functions/${functionName}/event-source-mappings`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.EventSourceMappings?.map(m => ({ uuid: m.UUID, state: m.State, eventSourceArn: m.EventSourceArn })), null, 2), data: data.EventSourceMappings };
      }

      default:
        return { error: `Unknown Lambda action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}