const mongoose = require('mongoose');

const cancellationReviewSchema = new mongoose.Schema(
  {
    bookingHistoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookingHistory',
      required: true,
      unique: true,
    },
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      required: true,
    },
    reviewStatus: {
      type: String,
      enum: ['REVIEWED', 'FLAGGED', 'DISPUTED'],
      default: 'REVIEWED',
      required: true,
    },
    reviewNotes: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: String,
      required: true,
      trim: true,
    },
    reviewedByName: {
      type: String,
      required: true,
      trim: true,
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

cancellationReviewSchema.index({ requirementId: 1, reviewedAt: -1 });

module.exports = mongoose.model('CancellationReview', cancellationReviewSchema);
