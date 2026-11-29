/**
 * MongoDB wrapper.
 */

export async function mongodb({ action = 'find', connectionString, database, collection, query, document, filter, update, id, ...opts }, workdir) {
  try {
    if (!connectionString) return { error: 'MongoDB connection string required' };

    const { MongoClient } = await import('mongodb');
    const client = new MongoClient(connectionString);

    try {
      await client.connect();
      const db = client.db(database);

      switch (action) {
        case 'find': {
          if (!collection) return { error: 'Collection required' };
          const coll = db.collection(collection);
          const docs = await coll.find(filter || {}).limit(opts.limit || 100).toArray();
          return { content: JSON.stringify(docs, null, 2), data: docs };
        }

        case 'insert': {
          if (!collection || !document) return { error: 'Collection and document required' };
          const coll = db.collection(collection);
          const result = await coll.insertOne(document);
          return { content: `Document inserted: ${result.insertedId}`, data: result };
        }

        case 'update': {
          if (!collection || !filter || !update) return { error: 'Collection, filter, and update required' };
          const coll = db.collection(collection);
          const result = await coll.updateOne(filter, { $set: update });
          return { content: `Modified ${result.modifiedCount} document(s)`, data: result };
        }

        case 'delete': {
          if (!collection || !filter) return { error: 'Collection and filter required' };
          const coll = db.collection(collection);
          const result = await coll.deleteOne(filter);
          return { content: `Deleted ${result.deletedCount} document(s)`, data: result };
        }

        case 'collections': {
          const collections = await db.listCollections().toArray();
          return { content: JSON.stringify(collections.map(c => c.name), null, 2), data: collections };
        }

        case 'databases': {
          const dbs = await client.db().admin().listDatabases();
          return { content: JSON.stringify(dbs.databases, null, 2), data: dbs.databases };
        }

        default:
          return { error: `Unknown MongoDB action: ${action}` };
      }
    } finally {
      await client.close();
    }
  } catch (err) {
    return { error: err.message };
  }
}