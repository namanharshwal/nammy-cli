/**
 * NATS wrapper.
 */

export async function nats({ action = 'publish', servers = ['nats://localhost:4222'], subject, message, queue, ...opts }, workdir) {
  try {
    // Lazy import: third-party dep only required when this tool is actually called
    const { connect } = await import('nats');
    const nc = await connect({ servers });

    switch (action) {
      case 'publish': {
        if (!subject || !message) return { error: 'Subject and message required' };
        await nc.publish(subject, message);
        await nc.close();
        return { content: `Published to ${subject}: ${message}` };
      }

      case 'subscribe': {
        if (!subject) return { error: 'Subject required' };
        return new Promise((resolve) => {
          const sub = nc.subscribe(subject, (msg) => {
            resolve({ content: `Received on ${subject}: ${msg.data}`, data: msg.data, subject: msg.subject });
            sub.unsubscribe();
            nc.close();
          });
          // Auto-resolve after timeout
          setTimeout(() => {
            sub.unsubscribe();
            nc.close();
            resolve({ content: 'No messages received', timeout: true });
          }, 5000);
        });
      }

      case 'queue-subscribe': {
        if (!subject || !queue) return { error: 'Subject and queue required' };
        return new Promise((resolve) => {
          const sub = nc.subscribe(subject, { queue }, (msg) => {
            resolve({ content: `Received in queue ${queue} on ${subject}: ${msg.data}`, data: msg.data });
            sub.unsubscribe();
            nc.close();
          });
          setTimeout(() => {
            sub.unsubscribe();
            nc.close();
            resolve({ content: 'No messages received', timeout: true });
          }, 5000);
        });
      }

      case 'request': {
        if (!subject || !message) return { error: 'Subject and message required' };
        const msg = await nc.request(subject, message, { timeout: 5000 });
        await nc.close();
        return { content: `Response: ${msg.data}`, data: msg.data };
      }

      case 'jetstream-publish': {
        if (!subject || !message) return { error: 'Subject and message required' };
        const js = nc.jetstream();
        const ack = await js.publish(subject, message);
        await nc.close();
        return { content: `Published to JetStream ${subject}: ${ack.seq}`, data: ack };
      }

      default:
        await nc.close();
        return { error: `Unknown NATS action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}