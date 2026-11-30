/**
 * Kafka tools — produce, consume, and manage Kafka topics.
 */

let kafkaInstance = null;
let producer = null;
let consumers = new Map();

export async function kafka({ action = 'produce', brokers = ['localhost:9092'], topic, messages, groupId, fromBeginning = false }, workdir) {
  try {
    // Lazy import: third-party dep only required when this tool is actually called
    const { Kafka, Partitioners } = await import('kafkajs');
    if (!kafkaInstance) {
      kafkaInstance = new Kafka({ clientId: 'nammy-cli', brokers, retry: { initialRetryTime: 100, retries: 3 } });
    }

    switch (action) {
      case 'produce': {
        if (!topic) return { error: 'Topic required for produce' };
        if (!producer) {
          producer = kafkaInstance.producer({ createPartitioner: Partitioners.LegacyPartitioner });
          await producer.connect();
        }
        const msgs = Array.isArray(messages) ? messages : [{ value: typeof messages === 'object' ? JSON.stringify(messages) : String(messages) }];
        await producer.send({ topic, messages: msgs.map(m => ({ value: m.value || m })) });
        return { content: `Produced ${msgs.length} message(s) to ${topic}` };
      }

      case 'consume': {
        if (!topic) return { error: 'Topic required for consume' };
        if (!groupId) return { error: 'Group ID required for consume' };

        const consumer = kafkaInstance.consumer({ groupId });
        await consumer.connect();
        await consumer.subscribe({ topic, fromBeginning });

        const results = [];
        await consumer.run({
          eachMessage: async ({ topic, partition, message }) => {
            results.push({ topic, partition, offset: message.offset, value: message.value?.toString() });
          },
        });

        // Wait a bit for messages
        await new Promise(r => setTimeout(r, 5000));
        await consumer.disconnect();

        return { content: `Consumed ${results.length} message(s) from ${topic}`, messages: results };
      }

      case 'topics': {
        const admin = kafkaInstance.admin();
        await admin.connect();
        const topics = await admin.listTopics();
        await admin.disconnect();
        return { content: topics.join('\n'), topics };
      }

      case 'create-topic': {
        if (!topic) return { error: 'Topic name required' };
        const admin = kafkaInstance.admin();
        await admin.connect();
        await admin.createTopics({ topics: [{ topic, numPartitions: 1, replicationFactor: 1 }] });
        await admin.disconnect();
        return { content: `Topic '${topic}' created` };
      }

      case 'delete-topic': {
        if (!topic) return { error: 'Topic name required' };
        const admin = kafkaInstance.admin();
        await admin.connect();
        await admin.deleteTopics({ topics: [topic] });
        await admin.disconnect();
        return { content: `Topic '${topic}' deleted` };
      }

      default:
        return { error: `Unknown Kafka action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}