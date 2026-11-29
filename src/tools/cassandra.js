/**
 * Cassandra wrapper.
 */

export async function cassandra({ action = 'query', connectionString, keyspace, query, ...opts }, workdir) {
  try {
    if (!connectionString) return { error: 'Cassandra connection string required' };

    const { Client } = await import('cassandra-driver');
    const client = new Client({ contactPoints: [connectionString], localDataCenter: opts.localDataCenter || 'datacenter1' });

    try {
      await client.connect();

      switch (action) {
        case 'query': {
          if (!query) return { error: 'CQL query required' };
          const result = await client.execute(query, opts.params || [], { prepare: true });
          return { content: JSON.stringify(result.rows, null, 2), data: result.rows };
        }

        case 'keyspaces': {
          const result = await client.execute('SELECT keyspace_name FROM system_schema.keyspaces', [], { prepare: true });
          return { content: JSON.stringify(result.rows.map(r => r.keyspace_name), null, 2), data: result.rows };
        }

        case 'tables': {
          if (!keyspace) return { error: 'Keyspace required' };
          const result = await client.execute("SELECT table_name FROM system_schema.tables WHERE keyspace_name = ?", [keyspace], { prepare: true });
          return { content: JSON.stringify(result.rows.map(r => r.table_name), null, 2), data: result.rows };
        }

        default:
          return { error: `Unknown Cassandra action: ${action}` };
      }
    } finally {
      await client.shutdown();
    }
  } catch (err) {
    return { error: err.message };
  }
}