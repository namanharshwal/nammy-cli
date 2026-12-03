import { fetchT } from '../http.js';
/**
 * Prometheus tools — query, manage, and monitor Prometheus.
 */

export async function prometheus({ action = 'query', url = 'http://localhost:9090', query, start, end, step = '15s' }, workdir) {
  try {
    const baseUrl = url.replace(/\/$/, '');

    switch (action) {
      case 'query': {
        if (!query) return { error: 'PromQL query required' };
        const url = new URL(`${baseUrl}/api/v1/query`);
        url.searchParams.append('query', query);
        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.result || [], null, 2), data: data.data?.result };
      }

      case 'query-range': {
        if (!query) return { error: 'PromQL query required' };
        if (!start || !end) return { error: 'Start and end timestamps required for range query' };
        const url = new URL(`${baseUrl}/api/v1/query_range`);
        url.searchParams.append('query', query);
        url.searchParams.append('start', start);
        url.searchParams.append('end', end);
        url.searchParams.append('step', step);
        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.result || [], null, 2), data: data.data?.result };
      }

      case 'series': {
        if (!query) return { error: 'Match query required' };
        const url = new URL(`${baseUrl}/api/v1/series`);
        url.searchParams.append('match[]', query);
        if (start) url.searchParams.append('start', start);
        if (end) url.searchParams.append('end', end);
        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'labels': {
        if (!query) return { error: 'Label name required' };
        const res = await fetchT(`${baseUrl}/api/v1/label/${query}/values`);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'label-names': {
        const res = await fetchT(`${baseUrl}/api/v1/labels`);
        const data = await res.json();
        return { content: JSON.stringify(data.data || [], null, 2), data: data.data };
      }

      case 'targets': {
        const res = await fetchT(`${baseUrl}/api/v1/targets`);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.active || [], null, 2), data: data.data?.active };
      }

      case 'alerts': {
        const res = await fetchT(`${baseUrl}/api/v1/alerts`);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.alerts || [], null, 2), data: data.data?.alerts };
      }

      case 'rules': {
        const res = await fetchT(`${baseUrl}/api/v1/rules`);
        const data = await res.json();
        return { content: JSON.stringify(data.data?.groups || [], null, 2), data: data.data?.groups };
      }

      case 'metadata': {
        if (!query) return { error: 'Metric name required' };
        const url = new URL(`${baseUrl}/api/v1/metadata`);
        url.searchParams.append('metric', query);
        const res = await fetchT(url);
        const data = await res.json();
        return { content: JSON.stringify(data.data || {}, null, 2), data: data.data };
      }

      case 'series-cardinality': {
        const res = await fetchT(`${baseUrl}/api/v1/series/cardinality`);
        const data = await res.json();
        return { content: JSON.stringify(data.data, null, 2), data: data.data };
      }

      default:
        return { error: `Unknown Prometheus action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}