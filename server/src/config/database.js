const mongoose = require('mongoose');
const { mongoUri } = require('./env');

let connectionPromise = null;

async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI environment variable is required to connect to MongoDB.',
    );
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
      })
      .then((conn) => {
        if (process.env.NODE_ENV !== 'test') {
          console.log('Connected to MongoDB');
        }
        return conn;
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

module.exports = connectDatabase;
