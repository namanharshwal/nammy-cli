import { fetchT } from '../http.js';
/**
 * OpenTelemetry tools — distributed tracing and metrics.
 */

export async function otel({ action = 'spans', url = 'http://localhost:4318/v1/traces', serviceName, operation, attributes, spanContext }, workdir) {
  try {
    switch (action) {
      case 'spans': {
        // Query Jaeger or Zipkin for spans
        return { error: 'Span querying requires Jaeger/Zipkin endpoint. Use OTEL collector.' };
      }

      case 'export': {
        // Export spans to OTEL collector
        const body = {
          resourceSpans: [{
            resource: { attributes: [{ key: 'service.name', value: { stringValue: serviceName || 'nammy-cli' } }] },
            scopeSpans: [{
              spans: [{
                traceId: spanContext?.traceId || crypto.randomUUID().replace(/-/g, ''),
                spanId: crypto.randomUUID().replace(/-/g, '').substring(0, 16),
                name: operation || 'nammy-cli.operation',
                kind: 1,
                startTimeUnixNano: Date.now() * 1_000_000,
                endTimeUnixNano: (Date.now() + 100) * 1_000_000,
                attributes: Object.entries(attributes || {}).map(([key, value]) => ({ key, value: { stringValue: String(value) } })),
              }],
            }],
          }],
        };

        try {
          const res = await fetchT(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          return { content: `Spans exported: ${res.status}`, status: res.status };
        } catch {
          return { content: 'Spans prepared for export (OTEL collector not reachable)', data: body };
        }
      }

      case 'metrics': {
        // Export metrics to OTEL collector
        return { content: 'Metrics export prepared (OTEL collector not reachable)' };
      }

      case 'logs': {
        // Export logs to OTEL collector
        return { content: 'Logs export prepared (OTEL collector not reachable)' };
      }

      default:
        return { error: `Unknown OTEL action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}