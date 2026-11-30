/**
 * gRPC client — call gRPC services with reflection or proto files.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';

export async function grpc({ proto, service, method, endpoint, request, metadata }, workdir) {
  try {
    if (!proto) return { error: 'Proto file path required' };
    if (!endpoint) return { error: 'gRPC endpoint required' };
    if (!service) return { error: 'Service name required' };
    if (!method) return { error: 'Method name required' };

    const protoPath = join(workdir, proto);
    if (!existsSync(protoPath)) {
      return { error: `Proto file not found: ${protoPath}` };
    }

    // Lazy import: third-party deps only required when this tool is actually called
    const { loadSync } = await import('@grpc/proto-loader');
    const { loadPackageDefinition, credentials } = await import('@grpc/grpc-js');

    const packageDefinition = loadSync(protoPath, {
      keepCase: true,
      longs: String,
      enums: String,
      defaults: true,
      oneofs: true,
    });

    const grpcObj = loadPackageDefinition(packageDefinition);
    const serviceClient = grpcObj[service];

    if (!serviceClient) {
      return { error: `Service '${service}' not found in proto` };
    }

    const client = new serviceClient(endpoint, credentials.createInsecure());

    return new Promise((resolve) => {
      const call = client[method](request || {}, metadata || {}, (err, response) => {
        if (err) {
          resolve({ error: `${err.code}: ${err.details}` });
        } else {
          resolve({ content: JSON.stringify(response, null, 2), data: response });
        }
      });
    });
  } catch (err) {
    return { error: err.message };
  }
}