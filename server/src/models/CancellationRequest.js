const mongoose = require('mongoose');
const { CANCELLATION_REQUEST_STATUSES, ROLES } = require('../constants/bookingRules');

const cancellationRequestSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
    },
    proposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
      required: true,
    },
    requestedBy: {
      type: String,
      required: true,
      trim: true,
    },
    requestedByName: {
      type: String,
      required: true,
      trim: true,
    },
    requestedByRole: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    respondedBy: {
      type: String,
      trim: true,
      default: null,
    },
    respondedByName: {
      type: String,
      trim: true,
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    explanation: {
      type: String,
      trim: true,
      default: '',
    },
    responseReason: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: CANCELLATION_REQUEST_STATUSES,
      default: 'PENDING',
      required: true,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    resolvedByAdmin: {
      type: String,
      trim: true,
      default: null,
    },
    resolvedByAdminName: {
      type: String,
      trim: true,
      default: null,
    },
    adminReason: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { timestamps: true },
);

cancellationRequestSchema.index({ requirementId: 1, createdAt: -1 });
cancellationRequestSchema.index({ status: 1, createdAt: -1 });
cancellationRequestSchema.index({ requestedBy: 1, createdAt: -1 });
cancellationRequestSchema.index(
  { bookingId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'PENDING' },
    name: 'one_pending_cancellation_per_booking',
  },
);

module.exports = mongoose.model('CancellationRequest', cancellationRequestSchema);
