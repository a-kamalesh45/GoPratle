const disputeService = require('../services/disputeService');

async function createDispute(req, res) {
  const data = await disputeService.createDispute(req.body || {}, req.user);
  res.status(201).json({
    success: true,
    message: 'Dispute submitted successfully.',
    data,
  });
}

async function getDisputes(req, res) {
  const filters = {};
  for (const key of ['status', 'requirementId']) {
    if (typeof req.query[key] === 'string' && req.query[key].trim() !== '') {
      filters[key] = req.query[key].trim();
    }
  }
  const data = await disputeService.getDisputes(filters, req.user);
  res.json({ success: true, data });
}

async function getDispute(req, res) {
  const data = await disputeService.getDisputeById(req.params.id, req.user);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Dispute not found.',
    });
  }
  res.json({ success: true, data });
}

async function handleDispute(req, res) {
  const data = await disputeService.handleDispute(req.params.id, req.body || {}, req.user);
  res.json({
    success: true,
    message: 'Dispute updated successfully.',
    data,
  });
}

module.exports = {
  createDispute,
  getDispute,
  getDisputes,
  handleDispute,
};
