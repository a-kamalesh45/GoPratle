const mongoose = require('mongoose');
const { BOOKING_STATUSES, ROLES } = require('../constants/bookingRules');

const bookingSchema = new mongoose.Schema(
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
    clientId: {
      type: String,
      required: true,
      trim: true,
    },
    clientName: {
      type: String,
      trim: true,
      default: '',
    },
    professionalId: {
      type: String,
      required: true,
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
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'BOOKED',
      required: true,
    },
    previousBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    reassignmentNumber: {
      type: Number,
      default: 0,
      min: 0,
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
      enum: [...Object.values(ROLES), null],
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

bookingSchema.index({ requirementId: 1, createdAt: -1 });
bookingSchema.index({ clientId: 1, status: 1, createdAt: -1 });
bookingSchema.index({ professionalId: 1, status: 1, createdAt: -1 });
bookingSchema.index(
  { requirementId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'BOOKED' },
    name: 'one_active_booking_per_requirement',
  },
);

module.exports = mongoose.model('Booking', bookingSchema);
