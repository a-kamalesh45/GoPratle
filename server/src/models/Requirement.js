const mongoose = require('mongoose');
const { REQUIREMENT_STATUSES } = require('../constants/bookingRules');

const requirementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    eventType: {
      type: String,
      trim: true,
      default: 'In-Person',
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      trim: true,
      default: '',
    },
    eventStartTime: {
      type: Date,
      required: true,
    },
    eventEndTime: {
      type: Date,
      default: null,
    },
    budget: {
      type: Number,
      min: 0,
      default: null,
    },
    requiredServices: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    clientId: {
      type: String,
      trim: true,
      default: 'client-1',
    },
    clientName: {
      type: String,
      trim: true,
      default: 'Aarav Patel',
    },
    status: {
      type: String,
      enum: REQUIREMENT_STATUSES,
      default: 'OPEN',
      required: true,
    },
    bookingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reassignmentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    proposals: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Proposal',
      },
    ],
  },
  { timestamps: true },
);

requirementSchema.index({ status: 1, eventStartTime: 1 });
requirementSchema.index({ city: 1, category: 1 });
requirementSchema.index({ clientId: 1, status: 1 });
requirementSchema.index({ tags: 1 });
requirementSchema.index({ requiredServices: 1 });

module.exports = mongoose.model('Requirement', requirementSchema);
