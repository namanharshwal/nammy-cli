/**
 * etcd wrapper.
 */

export async function etcd({ action = 'get', endpoints = ['http://localhost:2379'], key, value, prefix, ...opts }, workdir) {
  try {
    // Lazy import: third-party dep only required when this tool is actually called
    const { Client } = await import('etcd3');
    const client = new Client({ endpoints });

    switch (action) {
      case 'get': {
        if (!key) return { error: 'Key required' };
        const val = await client.get(key).string();
        return { content: val || '(null)', value: val };
      }

      case 'put': {
        if (!key || !value) return { error: 'Key and value required' };
        await client.put(key).value(value);
        return { content: `Set ${key} = ${value}` };
      }

      case 'delete': {
        if (!key) return { error: 'Key required' };
        await client.delete(key);
        return { content: `Deleted ${key}` };
      }

      case 'watch': {
        if (!key) return { error: 'Key required' };
        return new Promise((resolve) => {
          const watcher = client.watch(key);
          watcher.on('put', (event) => {
            resolve({ content: `Watched put: ${event.key()} = ${event.value()}`, data: event.value() });
            watcher.cancel();
            client.close();
          });
          setTimeout(() => {
            watcher.cancel();
            client.close();
            resolve({ content: 'No watch events', timeout: true });
          }, 5000);
        });
      }

      case 'prefix-get': {
        if (!prefix) return { error: 'Prefix required' };
        const kvs = await client.get().prefix(prefix).strings();
        return { content: JSON.stringify(kvs, null, 2), data: kvs };
      }

      case 'lease-grant': {
        if (!opts.ttl) return { error: 'TTL required' };
        const lease = await client.lease(opts.ttl).grant();
        return { content: `Lease granted: ${lease.id}`, data: lease };
      }

      case 'lease-revoke': {
        if (!opts.leaseId) return { error: 'Lease ID required' };
        await client.lease(opts.leaseId).revoke();
        return { content: `Lease revoked: ${opts.leaseId}` };
      }

      default:
        return { error: `Unknown etcd action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}