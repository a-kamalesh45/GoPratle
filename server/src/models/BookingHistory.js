const mongoose = require('mongoose');
const applyAppendOnlyProtection = require('./appendOnlyPlugin');
const { BOOKING_ACTIONS, ROLES } = require('../constants/bookingRules');

const bookingHistorySchema = new mongoose.Schema(
  {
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
    professionalId: {
      type: String,
      trim: true,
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
    action: {
      type: String,
      enum: BOOKING_ACTIONS,
      required: true,
    },
    bookingType: {
      type: String,
      enum: ['INITIAL', 'REASSIGNMENT', 'ADMIN_OVERRIDE', 'CANCELLATION', 'REPLACEMENT'],
      trim: true,
    },
    reason: {
      type: String,
      trim: true,
      required: function validateReasonForAction() {
        return this.action === 'CANCELLED' || this.action === 'REPLACED';
      },
    },
    performedBy: {
      type: String,
      trim: true,
    },
    performedByRole: {
      type: String,
      enum: [...Object.values(ROLES), 'SYSTEM'],
      trim: true,
    },
    performedByName: {
      type: String,
      trim: true,
    },
    isOverride: {
      type: Boolean,
      default: false,
    },
    lateCancellation: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
    timestamps: { createdAt: false, updatedAt: false },
  },
);

bookingHistorySchema.index({ requirementId: 1, createdAt: -1 });
bookingHistorySchema.index({ proposalId: 1, createdAt: -1 });
bookingHistorySchema.index({ action: 1, createdAt: -1 });

applyAppendOnlyProtection(bookingHistorySchema, 'Booking history records are append-only');

module.exports = mongoose.model('BookingHistory', bookingHistorySchema);