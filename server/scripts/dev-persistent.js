const { MongoMemoryServer } = require('mongodb-memory-server');
const flushLocalMongo = require('../src/services/flushLocalMongo');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

async function main() {
  const dbPath = path.resolve(__dirname, '..', 'data');
  await fs.promises.mkdir(dbPath, { recursive: true });

  const mongod = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
  const serverDirectory = path.resolve(__dirname, '..');
  const seed = spawn(process.execPath, ['src/seed.js'], {
    cwd: serverDirectory,
    env: { ...process.env, MONGODB_URI: mongod.getUri() },
    stdio: 'inherit',
  });
  try {
    await new Promise((resolve, reject) => {
      seed.on('error', reject);
      seed.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`Seed exited with code ${code}`)));
    });
  } catch (error) {
    await mongod.stop();
    throw error;
  }

  const child = spawn(process.execPath, ['src/index.js'], {
    cwd: serverDirectory,
    env: { ...process.env, MONGODB_URI: mongod.getUri() },
    stdio: 'inherit',
  });

  let stopping;
  const stopDatabase = () => {
    if (!stopping) stopping = mongod.stop();
    return stopping;
  };

  child.on('error', async (error) => {
    console.error('Failed to start API:', error.message);
    await stopDatabase();
    process.exitCode = 1;
  });
  child.on('exit', async (code) => {
    try {
      await flushLocalMongo(mongod.getUri());
    } catch (error) {
      console.error('Failed to flush local MongoDB data:', error.message);
      process.exitCode = 1;
    }
    await stopDatabase();
    if (process.exitCode !== 1) process.exitCode = code || 0;
  });

  const stopApi = () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  };
  process.on('SIGINT', stopApi);
  process.on('SIGTERM', stopApi);
  console.log(`Persistent local MongoDB data: ${dbPath}`);
}

main().catch((error) => {
  console.error('Failed to start persistent local MongoDB:', error.message);
  process.exit(1);
});
