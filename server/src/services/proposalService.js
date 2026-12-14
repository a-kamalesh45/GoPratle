const Proposal = require('../models/Proposal');

async function getProposalById(proposalId) {
  const proposal = await Proposal.findById(proposalId)
    .populate({
      path: 'requirementId',
      select: 'title category city eventStartTime status',
    })
    .select('-__v')
    .lean();

  if (!proposal) {
    return null;
  }

  const { requirementId, ...proposalDetails } = proposal;
  const requirement = requirementId
    ? { _id: requirementId._id, ...requirementId }
    : null;

  return {
    ...proposalDetails,
    requirementId: requirement ? requirement._id : null,
    requirement,
  };
}

module.exports = { getProposalById };
