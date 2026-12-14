const mongoose = require('mongoose');
const { PROPOSAL_STATUSES } = require('../constants/bookingRules');

const proposalSchema = new mongoose.Schema(
  {
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
    },
    professionalId: {
      type: String,
      trim: true,
      default: '',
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
    description: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    services: {
      type: [String],
      default: [],
    },
    availability: {
      type: String,
      trim: true,
      default: 'Available for scheduled dates',
    },
    status: {
      type: String,
      enum: PROPOSAL_STATUSES,
      default: 'ACTIVE',
      required: true,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: null,
    },
    cancelledBy: {
      type: String,
      trim: true,
      default: null,
    },
    cancelledByRole: {
      type: String,
      trim: true,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

proposalSchema.index({ requirementId: 1, status: 1 });
proposalSchema.index({ professionalId: 1, status: 1 });
proposalSchema.index(
  { requirementId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'BOOKED' },
    name: 'one_booked_proposal_per_requirement',
  },
);

module.exports = mongoose.model('Proposal', proposalSchema);
