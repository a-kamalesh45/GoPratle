const bookingService = require('../services/bookingService');
const proposalService = require('../services/proposalService');
const createHttpError = require('../utils/httpError');

async function getAllProposals(req, res) {
  const filters = {};
  for (const key of ['status', 'requirementId', 'professionalId']) {
    if (typeof req.query[key] === 'string' && req.query[key].trim() !== '') {
      filters[key] = req.query[key].trim();
    }
  }
  const data = await proposalService.getAllProposals(filters, req.user);
  res.json({ success: true, data });
}

async function getMyProposals(req, res) {
  const data = await proposalService.getMyProposals(req.user);
  res.json({ success: true, data });
}

async function getProposal(req, res) {
  const data = await proposalService.getProposalById(req.params.id, req.user);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Proposal not found.',
    });
  }

  res.json({ success: true, data });
}

async function updateProposal(req, res) {
  const data = await proposalService.updateProposal(
    req.params.id,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'Proposal updated successfully.',
    data,
  });
}

async function withdrawProposal(req, res) {
  const reason = req.body && req.body.reason;
  const data = await proposalService.withdrawProposal(req.params.id, reason, req.user);
  res.json({
    success: true,
    message: 'Proposal withdrawn.',
    data,
  });
}

async function cancelBookedProposal(req, res) {
  const reason = req.body && req.body.reason;
  const explanation = (req.body && req.body.explanation) || '';
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A non-empty cancellation reason is required.');
  }

  const data = await bookingService.requestCancellationForProposal(
    req.params.id,
    { reason, explanation },
    req.user,
  );
  res.status(200).json({
    success: true,
    message:
      req.user.role === 'ADMIN'
        ? 'Administrative booking cancellation completed.'
        : 'Cancellation request submitted for client confirmation.',
    data,
  });
}

module.exports = {
  cancelBookedProposal,
  getAllProposals,
  getMyProposals,
  getProposal,
  updateProposal,
  withdrawProposal,
};
