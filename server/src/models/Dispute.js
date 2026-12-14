const mongoose = require('mongoose');
const { DISPUTE_CATEGORIES, DISPUTE_STATUSES, ROLES } = require('../constants/bookingRules');

const disputeSchema = new mongoose.Schema(
  {
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
    },
    proposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
      default: null,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    bookingHistoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookingHistory',
      default: null,
    },
    raisedBy: {
      type: String,
      required: true,
      trim: true,
    },
    raisedByName: {
      type: String,
      required: true,
      trim: true,
    },
    raisedByRole: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    category: {
      type: String,
      enum: DISPUTE_CATEGORIES,
      default: 'OTHER',
      required: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: DISPUTE_STATUSES,
      default: 'OPEN',
      required: true,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionAction: {
      type: String,
      trim: true,
      default: '',
    },
    handledBy: {
      type: String,
      trim: true,
      default: null,
    },
    handledByName: {
      type: String,
      trim: true,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

disputeSchema.index({ status: 1, createdAt: -1 });
disputeSchema.index({ requirementId: 1, createdAt: -1 });
disputeSchema.index({ raisedBy: 1, createdAt: -1 });

module.exports = mongoose.model('Dispute', disputeSchema);
