import { fetchT } from '../http.js';
/**
 * Cloudflare R2 wrapper.
 */

export async function r2({ action = 'buckets', accountId, bucketName, key, ...opts }, workdir) {
  try {
    if (!accountId) return { error: 'Account ID required' };
    if (!opts.apiKey) return { error: 'API token required' };

    const baseUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}`;
    const headers = { 'Authorization': `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'buckets': {
        const res = await fetchT(`${baseUrl}/r2/buckets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(b => ({ bucketId: b.bucketId, bucketName: b.bucketName, createdAt: b.createdAt, updatedAt: b.updatedAt })), null, 2), data: data.result };
      }

      case 'bucket': {
        if (!bucketName) return { error: 'Bucket name required' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      case 'create-bucket': {
        if (!bucketName) return { error: 'Bucket name required' };
        const body = { bucketName };
        const res = await fetchT(`${baseUrl}/r2/buckets`, { method: 'POST', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Bucket created: ${data.result.bucketId}`, data: data.result };
      }

      case 'delete-bucket': {
        if (!bucketName) return { error: 'Bucket name required' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}`, { method: 'DELETE', headers });
        return { content: `Bucket deleted: ${bucketName}`, status: res.status };
      }

      case 'objects': {
        if (!bucketName) return { error: 'Bucket name required' };
        const url = new URL(`${baseUrl}/r2/buckets/${bucketName}/objects`);
        if (opts.prefix) url.searchParams.append('prefix', opts.prefix);
        if (opts.start_after) url.searchParams.append('start_after', opts.start_after);
        if (opts.limit) url.searchParams.append('limit', String(opts.limit || 1000));
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.objects?.map(o => ({ key: o.key, version: o.version, size: o.size, uploaded: o.uploaded, httpEtag: o.httpEtag, contentType: o.contentType, customMetadata: o.customMetadata })), null, 2), data: data.result?.objects };
      }

      case 'get-object': {
        if (!bucketName || !key) return { error: 'Bucket name and key required' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}/objects/${key}`, { headers });
        const data = await res.text();
        return { content: data };
      }

      case 'put-object': {
        if (!bucketName || !key || !opts.body) return { error: 'Bucket name, key, and body required' };
        const headersWithType = { ...headers, 'Content-Type': opts.contentType || 'application/octet-stream' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}/objects/${key}`, {
          method: 'PUT',
          headers: headersWithType,
          body: typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body)
        });
        const resultData = await res.json();
        return { content: `Object uploaded: ${key}`, data: resultData.result };
      }

      case 'delete-object': {
        if (!bucketName || !key) return { error: 'Bucket name and key required' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}/objects/${key}`, { method: 'DELETE', headers });
        return { content: `Object deleted: ${key}`, status: res.status };
      }

      case 'delete-multiple-objects': {
        if (!bucketName || !opts.keys || !Array.isArray(opts.keys)) return { error: 'Bucket name and keys array required' };
        const body = { objects: opts.keys.map(k => ({ key: k })) };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}/objects`, { method: 'DELETE', headers, body: JSON.stringify(body) });
        const data = await res.json();
        return { content: `Objects deleted: ${data.result?.objects?.length || 0}`, data: data.result };
      }

      case 'r2-auth': {
        const res = await fetchT(`${baseUrl}/r2/buckets`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result?.map(b => ({ bucketId: b.bucketId, bucketName: b.bucketName })), null, 2), data: data.result };
      }

      case 'r2-object-metadata': {
        if (!bucketName || !key) return { error: 'Bucket name and key required' };
        const res = await fetchT(`${baseUrl}/r2/buckets/${bucketName}/objects/${key}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.result, null, 2), data: data.result };
      }

      default:
        return { error: `Unknown R2 action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}