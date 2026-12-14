const mongoose = require('mongoose');
const BookingHistory = require('../models/BookingHistory');
const Requirement = require('../models/Requirement');

async function getByRequirementId(requirementId) {
  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    {
      $lookup: {
        from: BookingHistory.collection.name,
        let: { requirementId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ['$requirementId', '$$requirementId'] },
            },
          },
          { $sort: { createdAt: 1, _id: 1 } },
          {
            $project: {
              _id: 1,
              professionalName: 1,
              quoteAmount: { $ifNull: ['$quoteAmount', null] },
              proposalId: 1,
              action: 1,
              reason: { $ifNull: ['$reason', null] },
              performedBy: { $ifNull: ['$performedBy', null] },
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
