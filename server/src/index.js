require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const mongoose = require('mongoose');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
  process.exit(1);
}

connectDB(process.env.MONGODB_URI)
  .then(() => {
    const server = app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
    let stopping = false;
    const shutdown = () => {
      if (stopping) return;
      stopping = true;
      server.close((error) => {
        if (error) {
          console.error('Failed to close API server:', error.message);
          process.exitCode = 1;
        }
        mongoose.disconnect().catch((disconnectError) => {
          console.error('Failed to disconnect from MongoDB:', disconnectError.message);
          process.exitCode = 1;
        });
      });
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  })
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
