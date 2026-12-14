const cors = require('cors');
const express = require('express');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');
const healthRoutes = require('./routes/healthRoutes');
const proposalRoutes = require('./routes/proposalRoutes');
const requirementRoutes = require('./routes/requirementRoutes');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/api/health', healthRoutes);
app.use('/api/requirements', requirementRoutes);
app.use('/api/proposals', proposalRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;