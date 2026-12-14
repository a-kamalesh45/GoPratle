const mongoose = require('mongoose');

const requirementSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    required: true,
    trim: true,
  },
  city: {
    type: String,
    required: true,
    trim: true,
  },
  eventStartTime: {
    type: Date,
    required: true,
  },
  status: {
    type: String,
    enum: ['OPEN', 'BOOKED', 'COMPLETED'],
    default: 'OPEN',
    required: true,
  },
  reassignmentCount: {
    type: Number,
    default: 0,
    min: 0,
    max: 2,
  },
  proposals: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Proposal',
    },
  ],
});

requirementSchema.index({ status: 1, eventStartTime: 1 });
requirementSchema.index({ city: 1, category: 1 });

module.exports = mongoose.model('Requirement', requirementSchema);