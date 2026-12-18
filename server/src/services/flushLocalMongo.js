const { MongoClient } = require('mongoose').mongo;

async function flushLocalMongo(uri) {
  const client = new MongoClient(uri);
  try {
    await client.connect();
    await client.db('admin').command({ fsync: 1 });
  } finally {
    await client.close();
  }
}

module.exports = flushLocalMongo;
