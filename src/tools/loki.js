import { fetchT } from '../http.js';
/**
 * Loki tools — log aggregation querying.
 */

export async function loki({ action = 'query', url = 'http://localhost:3100', query, start, end, limit = 100, direction = 'BACKWARD' }, workdir) {
  try {
    const baseUrl = url.replace(/\/$/, '');

    switch (action) {
      case 'query': {
        if (!query) return { error: 'LogQL query required' };
        const url = new URL(`${baseUrl}/loki/api/v1/query_range`);
        url.searchParams.append('query', query);
        if (start) url.searchParams.append('start', start);
        if (end) url.searchParams.append('end', end);
        url.searchParams.append('limit', String(limit));
        url.searchParams.append('direction', direction);

        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.result || [], null, 2), data: data.data?.result };
      }

      case 'instant': {
        if (!query) return { error: 'LogQL query required' };
        const url = new URL(`${baseUrl}/loki/api/v1/query`);
        url.searchParams.append('query', query);
        if (start) url.searchParams.append('time', start);

        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.result || [], null, 2), data: data.data?.result };
      }

      case 'labels': {
        const res = await fetchT(`${baseUrl}/loki/api/v1/labels`);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'label-values': {
        if (!query) return { error: 'Label name required' };
        const res = await fetchT(`${baseUrl}/loki/api/v1/label/${query}/values`);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'series': {
        if (!query) return { error: 'Match query required' };
        const url = new URL(`${baseUrl}/loki/api/v1/series`);
        url.searchParams.append('match[]', query);
        if (start) url.searchParams.append('start', start);
        if (end) url.searchParams.append('end', end);
        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'push': {
        return { error: 'Log pushing requires Loki push API endpoint' };
      }

      default:
        return { error: `Unknown Loki action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}