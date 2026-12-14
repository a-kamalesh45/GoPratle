const mongoose = require('mongoose');
const app = require('./app');
const connectDatabase = require('./config/database');
const { port } = require('./config/env');

let httpServer = null;

async function startServer() {
  try {
    await connectDatabase();
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  }

  httpServer = app.listen(port, () => {
    console.log(`Gather API listening on port ${port}`);
  });
}

function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (httpServer) {
    httpServer.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
  } else {
    mongoose
      .disconnect()
      .catch(() => {})
      .finally(() => process.exit(0));
  }
}

if (require.main === module && !process.env.VERCEL) {
  startServer();
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;
