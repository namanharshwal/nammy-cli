/**
 * RabbitMQ tools — publish, consume, and manage RabbitMQ queues/exchanges.
 */

let rabbitConnection = null;
let rabbitChannel = null;

export async function rabbitmq({ action = 'publish', url = 'amqp://localhost', exchange, queue, routingKey, message, durable = true }, workdir) {
  try {
    // Lazy import: third-party dep only required when this tool is actually called
    const { connect } = await import('amqplib');
    if (!rabbitConnection) {
      rabbitConnection = await connect(url);
      rabbitChannel = await rabbitConnection.createChannel();
    }

    switch (action) {
      case 'publish': {
        if (!exchange || !routingKey) return { error: 'Exchange and routing key required for publish' };
        await rabbitChannel.assertExchange(exchange, 'topic', { durable });
        const msg = typeof message === 'object' ? JSON.stringify(message) : String(message);
        rabbitChannel.publish(exchange, routingKey, Buffer.from(msg), { persistent: true });
        return { content: `Published to ${exchange}/${routingKey}` };
      }

      case 'consume': {
        if (!queue) return { error: 'Queue name required for consume' };
        await rabbitChannel.assertQueue(queue, { durable });
        if (exchange) await rabbitChannel.bindQueue(queue, exchange, '*');

        return new Promise((resolve) => {
          rabbitChannel.consume(queue, (msg) => {
            if (msg) {
              rabbitChannel.ack(msg);
              resolve({ content: `Consumed from ${queue}: ${msg.content.toString()}`, message: msg.content.toString() });
            }
          });
        });
      }

      case 'assert-queue': {
        if (!queue) return { error: 'Queue name required' };
        await rabbitChannel.assertQueue(queue, { durable });
        return { content: `Queue '${queue}' asserted` };
      }

      case 'assert-exchange': {
        if (!exchange) return { error: 'Exchange name required' };
        await rabbitChannel.assertExchange(exchange, 'topic', { durable });
        return { content: `Exchange '${exchange}' asserted` };
      }

      case 'bind-queue': {
        if (!queue || !exchange || !routingKey) return { error: 'Queue, exchange, and routing key required' };
        await rabbitChannel.bindQueue(queue, exchange, routingKey);
        return { content: `Bound ${queue} to ${exchange} with key ${routingKey}` };
      }

      default:
        return { error: `Unknown RabbitMQ action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}