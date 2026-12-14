const mongoose = require('mongoose');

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
      enum: ['BOOKED', 'CANCELLED', 'REPLACED'],
      required: true,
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

bookingHistorySchema.pre('save', function preventHistoryEdits() {
  if (!this.isNew) {
    throw new Error('Booking history records are append-only');
  }
});

bookingHistorySchema.pre(
  'updateOne',
  { document: true, query: false },
  function preventDocumentHistoryUpdate() {
    throw new Error('Booking history records are append-only');
  },
);

bookingHistorySchema.pre(
  'deleteOne',
  { document: true, query: false },
  function preventDocumentHistoryDelete() {
    throw new Error('Booking history records are append-only');
  },
);

for (const operation of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'findOneAndReplace',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]) {
  bookingHistorySchema.pre(operation, function preventHistoryMutation() {
    throw new Error('Booking history records are append-only');
  });
}

bookingHistorySchema.pre('bulkWrite', function preventBulkHistoryMutation() {
  throw new Error('Booking history records are append-only');
});

module.exports = mongoose.model('BookingHistory', bookingHistorySchema);