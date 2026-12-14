const mongoose = require('mongoose');
const applyAppendOnlyProtection = require('./appendOnlyPlugin');
const { AUDIT_ACTIONS, ROLES } = require('../constants/bookingRules');

const adminAuditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: String,
      trim: true,
      default: function defaultActorId() {
        return this.adminId;
      },
    },
    actorRole: {
      type: String,
      enum: [...Object.values(ROLES), 'SYSTEM'],
      default: ROLES.ADMIN,
    },
    actorName: {
      type: String,
      trim: true,
      default: function defaultActorName() {
        return this.adminName;
      },
    },
    adminId: {
      type: String,
      required: true,
      trim: true,
    },
    adminName: {
      type: String,
      required: true,
      trim: true,
    },
    action: {
      type: String,
      enum: AUDIT_ACTIONS,
      required: true,
    },
    entityType: {
      type: String,
      trim: true,
      default: 'Requirement',
    },
    entityId: {
      type: String,
      trim: true,
      default: null,
    },
    previousState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Requirement',
      default: null,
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
    cancellationRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CancellationRequest',
      default: null,
    },
    disputeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Dispute',
      default: null,
    },
    bookingHistoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BookingHistory',
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

adminAuditLogSchema.index({ createdAt: -1 });
adminAuditLogSchema.index({ requirementId: 1, createdAt: -1 });
adminAuditLogSchema.index({ action: 1, createdAt: -1 });
adminAuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

applyAppendOnlyProtection(adminAuditLogSchema, 'Admin audit log records are append-only');

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
