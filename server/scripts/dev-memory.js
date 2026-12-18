const { MongoMemoryServer } = require('mongodb-memory-server');
const { spawn } = require('child_process');
const path = require('path');

async function main() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  const seed = spawn(process.execPath, ['src/seed.js'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, MONGODB_URI: uri },
    stdio: 'inherit',
  });

  await new Promise((resolve, reject) => {
    seed.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`Seed exited with code ${code}`)));
  });

  const child = spawn(process.execPath, ['src/index.js'], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, MONGODB_URI: uri },
    stdio: 'inherit',
  });

  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    child.kill();
    await mongod.stop();
  };

  child.on('exit', async (code) => {
    await mongod.stop();
    process.exitCode = code || 0;
  });

  process.on('SIGINT', () => stop().then(() => process.exit()));
  process.on('SIGTERM', () => stop().then(() => process.exit()));
}

main().catch((error) => {
  console.error('Failed to start in-memory MongoDB:', error.message);
  process.exit(1);
});
