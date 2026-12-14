const { getHealth } = require('../services/healthService');

function getHealthStatus(req, res) {
  const health = getHealth();
  res.status(health.httpStatus).json(health.body);
}

module.exports = { getHealthStatus };
