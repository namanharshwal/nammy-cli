import { fetchT } from '../http.js';
/**
 * Elasticsearch tools — search, index, and manage Elasticsearch.
 */

export async function elasticsearch({ action = 'search', url = 'http://localhost:9200', index, query, body, size = 10 }, workdir) {
  try {
    const fetchHeaders = { 'Content-Type': 'application/json' };
    const baseUrl = url.replace(/\/$/, '');

    switch (action) {
      case 'search': {
        if (!index) return { error: 'Index required for search' };
        const searchBody = query ? { query: { query_string: { query } } } : (body || { query: { match_all: {} } });
        const res = await fetchT(`${baseUrl}/${index}/_search?size=${size}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(searchBody),
        });
        const data = await res.json();
        return { content: JSON.stringify(data.hits.hits.map(h => h._source), null, 2), hits: data.hits.total.value, data };
      }

      case 'index': {
        if (!index) return { error: 'Index required' };
        const res = await fetchT(`${baseUrl}/${index}/_doc`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body || {}),
        });
        const data = await res.json();
        return { content: `Indexed document: ${data._id}`, data };
      }

      case 'get': {
        if (!index || !body?.id) return { error: 'Index and ID required' };
        const res = await fetchT(`${baseUrl}/${index}/_doc/${body.id}`);
        const data = await res.json();
        return { content: JSON.stringify(data._source, null, 2), data };
      }

      case 'delete': {
        if (!index || !body?.id) return { error: 'Index and ID required' };
        const res = await fetchT(`${baseUrl}/${index}/_doc/${body.id}`, { method: 'DELETE' });
        const data = await res.json();
        return { content: `Deleted: ${data.result}`, data };
      }

      case 'bulk': {
        if (!body?.operations) return { error: 'Operations array required' };
        const bulkBody = body.operations.flatMap(op => [
          JSON.stringify({ index: { _index: op.index || index } }),
          JSON.stringify(op.doc),
        ]).join('\n') + '\n';

        const res = await fetchT(`${baseUrl}/_bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-ndjson' },
          body: bulkBody,
        });
        const data = await res.json();
        return { content: `Bulk operation: ${data.errors ? 'errors' : 'success'}`, data };
      }

      case 'indices': {
        const res = await fetchT(`${baseUrl}/_cat/indices?format=json`);
        const data = await res.json();
        return { content: data.map(i => `${i.index} ${i.docs.count} docs ${i.store.size}`).join('\n'), data };
      }

      case 'create-index': {
        if (!index) return { error: 'Index name required' };
        const res = await fetchT(`${baseUrl}/${index}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body || {}),
        });
        const data = await res.json();
        return { content: `Index created: ${data.acknowledged}`, data };
      }

      case 'delete-index': {
        if (!index) return { error: 'Index name required' };
        const res = await fetchT(`${baseUrl}/${index}`, { method: 'DELETE' });
        const data = await res.json();
        return { content: `Index deleted: ${data.acknowledged}`, data };
      }

      default:
        return { error: `Unknown Elasticsearch action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}