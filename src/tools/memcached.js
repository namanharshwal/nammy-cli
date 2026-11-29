/**
 * Memcached wrapper.
 */

export async function memcached({ action = 'get', servers = ['localhost:11211'], key, value, ttl, ...opts }, workdir) {
  try {
    const { Memcached } = await import('memcached');
    const memcached = new Memcached(servers);

    try {
      switch (action) {
        case 'get': {
          if (!key) return { error: 'Key required' };
          const value = await memcached.get(key);
          return { content: value || '(null)', value };
        }

        case 'set': {
          if (!key || !value) return { error: 'Key and value required' };
          await memcached.set(key, value, ttl || 0);
          return { content: `Set ${key} = ${value}` };
        }

        case 'delete': {
          if (!key) return { error: 'Key required' };
          await memcached.del(key);
          return { content: `Deleted ${key}` };
        }

        case 'touch': {
          if (!key || !ttl) return { error: 'Key and TTL required' };
          await memcached.touch(key, ttl);
          return { content: `Touched ${key} with TTL ${ttl}s` };
        }

        case 'stats': {
          const stats = await memcached.stats();
          return { content: JSON.stringify(stats, null, 2), data: stats };
        }

        case 'flush': {
          await memcached.flush();
          return { content: 'Cache flushed' };
        }

        default:
          return { error: `Unknown Memcached action: ${action}` };
      }
    } finally {
      memcached.end();
    }
  } catch (err) {
    return { error: err.message };
  }
}