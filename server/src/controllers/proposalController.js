const proposalService = require('../services/proposalService');

async function getProposal(req, res) {
  const data = await proposalService.getProposalById(req.params.id);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Proposal not found.',
    });
  }

  res.json({ success: true, data });
}

module.exports = { getProposal };
