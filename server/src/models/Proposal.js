const mongoose = require('mongoose');

const proposalSchema = new mongoose.Schema(
  {
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
    },
    professionalName: {
      type: String,
      required: true,
      trim: true,
    },
    quoteAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'BOOKED', 'CANCELLED', 'REPLACED'],
      default: 'ACTIVE',
      required: true,
    },
  },
  { timestamps: true },
);

proposalSchema.index({ requirementId: 1, status: 1 });
proposalSchema.index(
  { requirementId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'BOOKED' },
    name: 'one_booked_proposal_per_requirement',
  },
);

module.exports = mongoose.model('Proposal', proposalSchema);