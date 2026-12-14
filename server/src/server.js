const app = require('./app');
const connectDatabase = require('./config/database');
const { port } = require('./config/env');

function startServer() {
  const databaseConnection = connectDatabase();

  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });

  databaseConnection.catch((error) => {
    console.error('Failed to connect to MongoDB:', error);
  });
}

startServer();