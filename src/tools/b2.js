import { fetchT } from '../http.js';
/**
 * Backblaze B2 wrapper.
 */

export async function b2({ action = 'list-buckets', accountId, applicationKey, bucketName, fileName, ...opts }, workdir) {
  try {
    if (!accountId) return { error: 'Account ID required' };
    if (!applicationKey) return { error: 'Application key required' };

    const baseUrl = 'https://api.backblazeb2.com';
    const headers = { 'Authorization': `Basic ${Buffer.from(`${accountId}:${applicationKey}`).toString('base64')}`, 'Content-Type': 'application/json' };

    switch (action) {
      case 'authorize': {
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_authorize_account`, {
          method: 'POST',
          headers
        });
        const data = await res.json();
        return { content: `Account authorized: ${data.apiUrl}`, data };
      }

      case 'list-buckets': {
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_list_buckets`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ accountId })
        });
        const data = await res.json();
        return { content: JSON.stringify(data.buckets?.map(b => ({ bucketId: b.bucketId, bucketName: b.bucketName, accountId: b.accountId, bucketType: b.bucketType, bucketInfo: b.bucketInfo, revision: b.revision, retention: b.retention, informationLifecycle: b.informationLifecycle })), null, 2), data: data.buckets };
      }

      case 'create-bucket': {
        if (!bucketName) return { error: 'Bucket name required' };
        const body = { accountId, bucketName, bucketType: opts.bucketType || 'allPublic' };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_create_bucket`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Bucket created: ${data.bucketId}`, data };
      }

      case 'delete-bucket': {
        if (!bucketName) return { error: 'Bucket name required' };
        const body = { accountId, bucketName };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_delete_bucket`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        return { content: `Bucket deleted: ${bucketName}`, status: res.status };
      }

      case 'list-files': {
        if (!bucketName) return { error: 'Bucket name required' };
        const body = { accountId, bucketId: opts.bucketId, bucketName, startFileName: opts.startFileName, maxFileCount: opts.maxFileCount || 100, delimiter: opts.delimiter };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_list_file_names`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: JSON.stringify(data.files?.map(f => ({ fileId: f.fileId, fileName: f.fileName, size: f.size, contentType: f.contentType, uploadTimestamp: f.uploadTimestamp, folderInfo: f.folderInfo, lastUpdate: f.lastUpdate, retention: f.retention })), null, 2), data: data.files };
      }

      case 'upload-file': {
        if (!bucketName || !opts.fileName || !opts.data) return { error: 'Bucket name, file name, and data required' };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_upload_file/${bucketName}`, {
          method: 'POST',
          headers: { 'Authorization': `Basic ${Buffer.from(`${accountId}:${applicationKey}`).toString('base64')}`, 'X-Bz-File-Name': opts.fileName, 'Content-Type': opts.contentType || 'application/octet-stream', 'X-Bz-Info-Author': opts.author, 'Content-Length': Buffer.byteLength(opts.data) },
          body: typeof opts.data === 'string' ? opts.data : JSON.stringify(opts.data)
        });
        const data = await res.json();
        return { content: `File uploaded: ${data.fileId}`, data };
      }

      case 'delete-file': {
        if (!bucketName || !fileName) return { error: 'Bucket name and file name required' };
        const body = { accountId, bucketId: opts.bucketId, fileName };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_delete_file_version`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        return { content: `File deleted: ${fileName}`, status: res.status };
      }

      case 'hide-file': {
        if (!bucketName || !fileName) return { error: 'Bucket name and file name required' };
        const body = { accountId, bucketId: opts.bucketId, fileName };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_hide_file`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        return { content: `File hidden: ${fileName}`, status: res.status };
      }

      case 'download-file': {
        if (!bucketName || !fileName) return { error: 'Bucket name and file name required' };
        const res = await fetchT(`${baseUrl}/file/${bucketName}/${fileName}`);
        const data = await res.text();
        return { content: data, fileContent: data };
      }

      case 'get-file-info': {
        if (!bucketName || !fileName) return { error: 'Bucket name and file name required' };
        const body = { accountId, bucketId: opts.bucketId, fileName };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_get_file_info`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'start-large-file': {
        if (!bucketName || !opts.fileName) return { error: 'Bucket name and file name required' };
        const body = { accountId, bucketId: opts.bucketId, fileName: opts.fileName, contentType: opts.contentType };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_start_large_file`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Large file started: ${data.fileId}`, data };
      }

      case 'list-unfinished-large-files': {
        if (!bucketName) return { error: 'Bucket name required' };
        const body = { accountId, bucketId: opts.bucketId, bucketName, startFileId: opts.startFileId, maxFileCount: opts.maxFileCount || 100 };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_list_unfinished_large_files`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: JSON.stringify(data.files?.map(f => ({ fileId: f.fileId, fileName: f.fileName, contentType: f.contentType, uploadTimestamp: f.uploadTimestamp, partCount: f.partCount, fileSize: f.fileSize })), null, 2), data: data.files };
      }

      case 'cancel-large-file': {
        if (!bucketName || !opts.fileId) return { error: 'Bucket name and file ID required' };
        const body = { accountId, bucketId: opts.bucketId, fileId: opts.fileId };
        const res = await fetchT(`${baseUrl}/b2api/v2/b2_cancel_large_file`, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
        return { content: `Large file cancelled: ${opts.fileId}`, status: res.status };
      }

      default:
        return { error: `Unknown B2 action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}