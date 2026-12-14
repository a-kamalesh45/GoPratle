const mongoose = require('mongoose');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const { MAX_REASSIGNMENTS } = require('../constants/bookingRules');

function proposalLookup(status) {
  const proposalPipeline = [
    {
      $match: {
        $expr: { $eq: ['$requirementId', '$$requirementId'] },
      },
    },
  ];

  if (status) {
    proposalPipeline.push({ $match: { status } });
  }

  proposalPipeline.push({
    $project: {
      _id: 1,
      requirementId: 1,
      professionalName: 1,
      quoteAmount: 1,
      status: 1,
      createdAt: 1,
      updatedAt: 1,
    },
  });

  return {
    $lookup: {
      from: Proposal.collection.name,
      let: { requirementId: '$_id' },
      pipeline: proposalPipeline,
      as: '_proposalData',
    },
  };
}

function requirementSummaryStages(includeProposalDetails) {
  const stages = [
    {
      $addFields: {
        _currentlyBookedProposal: {
          $arrayElemAt: [
            {
              $filter: {
                input: '$_proposalData',
                as: 'proposal',
                cond: { $eq: ['$$proposal.status', 'BOOKED'] },
              },
            },
            0,
          ],
        },
        _remainingActiveProposals: {
          $filter: {
            input: '$_proposalData',
            as: 'proposal',
            cond: { $eq: ['$$proposal.status', 'ACTIVE'] },
          },
        },
      },
    },
    {
      $project: {
        _id: 1,
        title: 1,
        category: 1,
        city: 1,
        eventStartTime: 1,
        status: 1,
        reassignmentCount: {
          $ifNull: ['$reassignmentCount', 0],
        },
        maxReassignmentCount: { $literal: MAX_REASSIGNMENTS },
        totalProposalCount: { $size: '$_proposalData' },
        currentlyBookedProfessional: {
          $ifNull: ['$_currentlyBookedProposal.professionalName', null],
        },
        currentlyBookedQuoteAmount: {
          $ifNull: ['$_currentlyBookedProposal.quoteAmount', null],
        },
        remainingActiveProposalCount: {
          $size: '$_remainingActiveProposals',
        },
      },
    },
  ];

  if (includeProposalDetails) {
    stages[1].$project.proposals = '$_proposalData';
    stages[1].$project.remainingActiveProposals = '$_remainingActiveProposals';
  }

  return stages;
}

async function getRequirements(filters = {}) {
  const match = {};
  for (const name of ['city', 'category', 'status']) {
    if (filters[name] !== undefined) {
      match[name] = filters[name];
    }
  }

  return Requirement.aggregate([
    { $match: match },
    { $sort: { eventStartTime: 1, _id: 1 } },
    proposalLookup(),
    ...requirementSummaryStages(false),
  ]);
}

async function getRequirementById(requirementId) {
  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    proposalLookup(),
    ...requirementSummaryStages(true),
  ]);

  return requirement || null;
}

async function getProposalsByRequirementId(requirementId, status) {
  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    proposalLookup(status),
    { $project: { _id: 1, proposals: '$_proposalData' } },
  ]);

  return requirement ? requirement.proposals : null;
}

module.exports = {
  getProposalsByRequirementId,
  getRequirementById,
  getRequirements,
};
