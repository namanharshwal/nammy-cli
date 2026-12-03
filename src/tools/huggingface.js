import { fetchT } from '../http.js';
/**
 * HuggingFace wrapper.
 */

export async function huggingFace({ action = 'models', modelId, ...opts }, workdir) {
  try {
    const baseUrl = 'https://huggingface.co/api';
    const headers = { 'Content-Type': 'application/json' };

    switch (action) {
      case 'models': {
        const url = new URL(`${baseUrl}/models`);
        if (opts.author) url.searchParams.append('author', opts.author);
        if (opts.filter) url.searchParams.append('filter', opts.filter);
        if (opts.sort) url.searchParams.append('sort', opts.sort);
        if (opts.direction) url.searchParams.append('direction', opts.direction);
        if (opts.limit) url.searchParams.append('limit', String(opts.limit || 100));
        if (opts.full) url.searchParams.append('full', 'true');
        const res = await fetchT(url, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(m => ({ id: m.id, author: m.author, sha: m.sha, lastModified: m.lastModified, tags: m.tags, pipeline_tag: m.pipeline_tag, likes: m.likes, downloads: m.downloads })), null, 2), data };
      }

      case 'model': {
        if (!modelId) return { error: 'Model ID required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'model-files': {
        if (!modelId) return { error: 'Model ID required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.siblings?.map(f => ({ rfilename: f.rfilename, size: f.size })) || [], null, 2), data: data.siblings };
      }

      case 'download-model': {
        if (!modelId || !opts.filename) return { error: 'Model ID and filename required' };
        const res = await fetchT(`https://huggingface.co/${modelId}/resolve/main/${opts.filename}`);
        const text = await res.text();
        return { content: `Downloaded: ${opts.filename} (${text.length} bytes)`, data: text };
      }

      case 'upload-file': {
        if (!modelId || !opts.filename || !opts.data) return { error: 'Model ID, filename, and data required' };
        const res = await fetchT(`https://huggingface.co/api/models/${modelId}/upload/${opts.filename}`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${opts.apiKey || process.env.HF_API_KEY}`, 'Content-Type': 'application/octet-stream' },
          body: typeof opts.data === 'string' ? opts.data : JSON.stringify(opts.data)
        });
        return { content: `File uploaded: ${opts.filename}`, status: res.status };
      }

      case 'delete-file': {
        if (!modelId || !opts.filename) return { error: 'Model ID and filename required' };
        const res = await fetchT(`https://huggingface.co/api/models/${modelId}/delete/${opts.filename}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${opts.apiKey || process.env.HF_API_KEY}` }
        });
        return { content: `File deleted: ${opts.filename}`, status: res.status };
      }

      case 'discussions': {
        if (!modelId) return { error: 'Model ID required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}/discussions`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(d => ({ id: d.id, title: d.title, author: d.author, createdAt: d.createdAt, numComments: d.numComments })), null, 2), data: data.discussions };
      }

      case 'discussion': {
        if (!modelId || !opts.discussionId) return { error: 'Model ID and discussion ID required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}/discussions/${opts.discussionId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-discussion': {
        if (!modelId || !opts.title || !opts.content) return { error: 'Model ID, title, and content required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}/discussions`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${opts.apiKey || process.env.HF_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: opts.title, content: opts.content })
        });
        const data = await res.json();
        return { content: `Discussion created: ${data.id}`, data };
      }

      case 'pull-requests': {
        if (!modelId) return { error: 'Model ID required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}/pull-requests`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(p => ({ id: p.id, title: p.title, author: p.author, state: p.state, createdAt: p.createdAt })), null, 2), data: data.pullRequests };
      }

      case 'create-pull-request': {
        if (!modelId || !opts.title || !opts.content) return { error: 'Model ID, title, and content required' };
        const res = await fetchT(`${baseUrl}/models/${modelId}/pull-requests`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${opts.apiKey || process.env.HF_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: opts.title, content: opts.content, headRef: opts.headRef || 'main', baseRef: opts.baseRef || 'main' })
        });
        const data = await res.json();
        return { content: `Pull request created: ${data.id}`, data };
      }

      case 'models-by-tag': {
        if (!opts.tag) return { error: 'Tag required' };
        const res = await fetchT(`${baseUrl}/models?filter=${opts.tag}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(m => ({ id: m.id, author: m.author, tags: m.tags, pipeline_tag: m.pipeline_tag })), null, 2), data };
      }

      case 'search-models': {
        if (!opts.query) return { error: 'Query required' };
        const res = await fetchT(`${baseUrl}/models?search=${opts.query}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(m => ({ id: m.id, author: m.author, tags: m.tags, pipeline_tag: m.pipeline_tag, likes: m.likes })), null, 2), data };
      }

      case 'spaces': {
        const res = await fetchT(`${baseUrl}/spaces`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data?.map(s => ({ id: s.id, author: s.author, runtime: s.runtime, likes: s.likes, downloads: s.downloads })), null, 2), data: data.spaces };
      }

      case 'space': {
        if (!opts.spaceId) return { error: 'Space ID required' };
        const res = await fetchT(`${baseUrl}/spaces/${opts.spaceId}`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data, null, 2), data };
      }

      case 'create-space': {
        if (!opts.name || !opts.sdk) return { error: 'Name and SDK required' };
        const body = { name: opts.name, sdk: opts.sdk, app_file: opts.appFile || 'app.py', description: opts.description, private: opts.private || false };
        const res = await fetchT(`${baseUrl}/spaces/${opts.name}`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${opts.apiKey || process.env.HF_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        return { content: `Space created: ${data.id}`, data };
      }

      case 'space-files': {
        if (!opts.spaceId) return { error: 'Space ID required' };
        const res = await fetchT(`${baseUrl}/spaces/${opts.spaceId}/tree/main`, { headers });
        const data = await res.json();
        return { content: JSON.stringify(data.tree?.map(f => ({ path: f.path, type: f.type, size: f.size })), null, 2), data: data.tree };
      }

      default:
        return { error: `Unknown HuggingFace action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}