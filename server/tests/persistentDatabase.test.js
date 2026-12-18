const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const flushLocalMongo = require('../src/services/flushLocalMongo');

describe('persistent local database', () => {
  let directory;
  let mongod;

  afterEach(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
    if (directory) fs.rmSync(directory, { recursive: true, force: true });
  });

  test('keeps records after MongoDB restarts with the same dbPath', async () => {
    directory = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'interntrack-persist-'));
    const dbPath = path.join(directory, 'database');
    await fs.promises.mkdir(dbPath);

    mongod = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
    await mongoose.connect(`${mongod.getUri()}interntrack_persistence_test`);
    await mongoose.connection.collection('persistence_check').insertOne({ saved: true });
    await mongoose.disconnect();
    await flushLocalMongo(mongod.getUri());
    await mongod.stop();
    mongod = null;

    mongod = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
    await mongoose.connect(`${mongod.getUri()}interntrack_persistence_test`);
    const record = await mongoose.connection.collection('persistence_check').findOne({ saved: true });
    expect(record).not.toBeNull();
  }, 60000);
});
