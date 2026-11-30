/**
 * Redis tools — cache, pub/sub, streams, and data structures.
 */

let redisClient = null;

export async function redis({ action = 'get', url = 'redis://localhost:6379', key, value, ttl, channel, message, stream, fields, count = 10 }, workdir) {
  try {
    // Lazy import: third-party dep only required when this tool is actually called
    const { createClient } = await import('redis');
    if (!redisClient) {
      redisClient = createClient({ url });
      await redisClient.connect();
    }

    switch (action) {
      case 'get': {
        if (!key) return { error: 'Key required for get' };
        const value = await redisClient.get(key);
        return { content: value || '(null)', value };
      }

      case 'set': {
        if (!key) return { error: 'Key required for set' };
        const opts = ttl ? { EX: ttl } : {};
        await redisClient.set(key, String(value), opts);
        return { content: `Set ${key} = ${value}` };
      }

      case 'del': {
        if (!key) return { error: 'Key required for del' };
        await redisClient.del(key);
        return { content: `Deleted ${key}` };
      }

      case 'exists': {
        if (!key) return { error: 'Key required for exists' };
        const exists = await redisClient.exists(key);
        return { content: exists ? 'exists' : 'not found', exists };
      }

      case 'expire': {
        if (!key || !ttl) return { error: 'Key and TTL required for expire' };
        await redisClient.expire(key, ttl);
        return { content: `Set TTL ${ttl}s on ${key}` };
      }

      case 'keys': {
        const pattern = key || '*';
        const keys = await redisClient.keys(pattern);
        return { content: keys.join('\n'), keys, count: keys.length };
      }

      case 'publish': {
        if (!channel || !message) return { error: 'Channel and message required for publish' };
        await redisClient.publish(channel, String(message));
        return { content: `Published to ${channel}` };
      }

      case 'subscribe': {
        if (!channel) return { error: 'Channel required for subscribe' };
        const subscriber = redisClient.duplicate();
        await subscriber.connect();
        await subscriber.subscribe(channel, (msg) => {
          return { content: `Received on ${channel}: ${msg}`, message: msg };
        });
        return { content: `Subscribed to ${channel}` };
      }

      case 'stream-add': {
        if (!stream || !fields) return { error: 'Stream and fields required' };
        const id = await redisClient.xAdd(stream, '*', fields);
        return { content: `Added to stream ${stream}: ${id}`, id };
      }

      case 'stream-read': {
        if (!stream) return { error: 'Stream required' };
        const messages = await redisClient.xRange(stream, '-', '+', { COUNT: count });
        return { content: `Read ${messages.length} messages from ${stream}`, messages };
      }

      case 'incr': {
        if (!key) return { error: 'Key required for incr' };
        const value = await redisClient.incr(key);
        return { content: `Incremented ${key} to ${value}`, value };
      }

      case 'decr': {
        if (!key) return { error: 'Key required for decr' };
        const value = await redisClient.decr(key);
        return { content: `Decremented ${key} to ${value}`, value };
      }

      default:
        return { error: `Unknown Redis action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}