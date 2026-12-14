const mongoose = require('mongoose');

function getHealth() {
  const databaseConnected = mongoose.connection.readyState === 1;

  return {
    httpStatus: databaseConnected ? 200 : 503,
    body: {
      apiStatus: databaseConnected ? 'ok' : 'error',
      serverStatus: 'running',
      mongoStatus: databaseConnected ? 'connected' : 'disconnected',
    },
  };
}

module.exports = { getHealth };
