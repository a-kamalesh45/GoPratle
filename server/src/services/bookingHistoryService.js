const mongoose = require('mongoose');
const BookingHistory = require('../models/BookingHistory');
const Requirement = require('../models/Requirement');
const { ROLES } = require('../constants/bookingRules');
const { assertCanViewRequirement } = require('./requirementService');

async function getByRequirementId(requirementId, user) {
  const rawRequirement = await Requirement.findById(requirementId).lean();
  if (!rawRequirement) {
    return null;
  }

  await assertCanViewRequirement(rawRequirement, user);

  const historyMatch = {
    $expr: { $eq: ['$requirementId', '$$requirementId'] },
  };
  if (user && user.role === ROLES.PROFESSIONAL) {
    historyMatch.professionalId = user.id;
  }

  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    {
      $lookup: {
        from: BookingHistory.collection.name,
        let: { requirementId: '$_id' },
        pipeline: [
          { $match: historyMatch },
          { $sort: { createdAt: 1, _id: 1 } },
          {
            $project: {
              _id: 1,
              professionalId: { $ifNull: ['$professionalId', null] },
              professionalName: 1,
              quoteAmount: { $ifNull: ['$quoteAmount', null] },
              proposalId: 1,
              action: 1,
              bookingType: { $ifNull: ['$bookingType', null] },
              reason: { $ifNull: ['$reason', null] },
              performedBy: { $ifNull: ['$performedBy', null] },
              performedByRole: { $ifNull: ['$performedByRole', null] },
              performedByName: { $ifNull: ['$performedByName', null] },
              isOverride: { $ifNull: ['$isOverride', false] },
              lateCancellation: { $ifNull: ['$lateCancellation', false] },
              createdAt: 1,
            },
          },
        ],
        as: 'history',
      },
    },
    { $project: { _id: 0, history: 1 } },
  ]);

  return requirement ? requirement.history : null;
}

module.exports = { getByRequirementId };
