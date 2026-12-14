const mongoose = require('mongoose');
const AdminAuditLog = require('../models/AdminAuditLog');
const BookingHistory = require('../models/BookingHistory');
const Dispute = require('../models/Dispute');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const {
  DISPUTE_CATEGORIES,
  DISPUTE_STATUSES,
  ROLES,
} = require('../constants/bookingRules');
const { runTransaction } = require('./bookingService');
const createHttpError = require('../utils/httpError');

async function createDispute(payload, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const { requirementId, proposalId, bookingHistoryId, category, subject, description } = payload;

  if (!requirementId || !mongoose.isObjectIdOrHexString(requirementId)) {
    throw createHttpError(400, 'A valid requirementId is required.');
  }
  if (typeof subject !== 'string' || subject.trim() === '') {
    throw createHttpError(400, 'Dispute subject is required.');
  }
  if (typeof description !== 'string' || description.trim() === '') {
    throw createHttpError(400, 'Dispute description is required.');
  }

  const normalizedCategory = category || 'OTHER';
  if (!DISPUTE_CATEGORIES.includes(normalizedCategory)) {
    throw createHttpError(
      400,
      `Invalid dispute category. Must be one of: ${DISPUTE_CATEGORIES.join(', ')}.`,
    );
  }

  const requirement = await Requirement.findById(requirementId).lean();
  if (!requirement) {
    throw createHttpError(404, 'Requirement not found.');
  }

  if (user.role === ROLES.CLIENT && requirement.clientId !== user.id) {
    throw createHttpError(403, 'You can only raise disputes for your own event requirements.');
  }
  if (user.role === ROLES.PROFESSIONAL) {
    const hasProposal = await Proposal.exists({
      requirementId: requirement._id,
      professionalId: user.id,
    });
    if (!hasProposal) {
      throw createHttpError(
        403,
        'Professionals can only raise disputes on requirements where they submitted a proposal.',
      );
    }
  }

  let validProposalId = null;
  if (proposalId) {
    if (!mongoose.isObjectIdOrHexString(proposalId)) {
      throw createHttpError(400, 'Invalid proposalId.');
    }
    const proposal = await Proposal.findById(proposalId).lean();
    if (!proposal || !proposal.requirementId.equals(requirement._id)) {
      throw createHttpError(409, 'Proposal does not belong to this requirement.');
    }
    validProposalId = proposal._id;
  }

  let validHistoryId = null;
  if (bookingHistoryId) {
    if (!mongoose.isObjectIdOrHexString(bookingHistoryId)) {
      throw createHttpError(400, 'Invalid bookingHistoryId.');
    }
    const historyEntry = await BookingHistory.findById(bookingHistoryId).lean();
    if (!historyEntry || !historyEntry.requirementId.equals(requirement._id)) {
      throw createHttpError(409, 'Booking history entry does not belong to this requirement.');
    }
    validHistoryId = historyEntry._id;
  }

  const dispute = await Dispute.create({
    requirementId: requirement._id,
    proposalId: validProposalId,
    bookingHistoryId: validHistoryId,
    raisedBy: user.id,
    raisedByName: user.name || user.id,
    raisedByRole: user.role,
    category: normalizedCategory,
    subject: subject.trim(),
    description: description.trim(),
    status: 'OPEN',
  });

  return getDisputeById(dispute._id, user);
}

async function getDisputes(filters = {}, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const query = {};
  if (filters.status && DISPUTE_STATUSES.includes(filters.status)) {
    query.status = filters.status;
  }
  if (filters.requirementId && mongoose.isObjectIdOrHexString(filters.requirementId)) {
    query.requirementId = filters.requirementId;
  }

  if (user.role === ROLES.CLIENT) {
    const ownedReqIds = await Requirement.find({ clientId: user.id }).distinct('_id');
    query.$or = [
      { raisedBy: user.id },
      ...(ownedReqIds.length ? [{ requirementId: { $in: ownedReqIds } }] : []),
    ];
  } else if (user.role === ROLES.PROFESSIONAL) {
    const myProposalIds = await Proposal.find({ professionalId: user.id }).distinct('_id');
    query.$or = [
      { raisedBy: user.id },
      ...(myProposalIds.length ? [{ proposalId: { $in: myProposalIds } }] : []),
    ];
  }

  return Dispute.find(query)
    .populate({
      path: 'requirementId',
      select: 'title category city eventStartTime status clientId clientName',
    })
    .populate({
      path: 'proposalId',
      select: 'professionalId professionalName quoteAmount status',
    })
    .sort({ createdAt: -1 })
    .lean();
}

async function getDisputeById(disputeId, user) {
  const dispute = await Dispute.findById(disputeId)
    .populate({
      path: 'requirementId',
      select: 'title category city eventStartTime status clientId clientName',
    })
    .populate({
      path: 'proposalId',
      select: 'professionalId professionalName quoteAmount status',
    })
    .lean();

  if (!dispute) {
    return null;
  }

  if (user && user.role !== ROLES.ADMIN) {
    const ownsRequirement =
      user.role === ROLES.CLIENT &&
      dispute.requirementId &&
      dispute.requirementId.clientId === user.id;
    const ownsProposal =
      user.role === ROLES.PROFESSIONAL &&
      dispute.proposalId &&
      dispute.proposalId.professionalId === user.id;

    if (dispute.raisedBy !== user.id && !ownsRequirement && !ownsProposal) {
      throw createHttpError(403, 'You do not have permission to view this dispute.');
    }
  }

  return dispute;
}

async function handleDispute(disputeId, payload, adminUser) {
  if (!adminUser || adminUser.role !== ROLES.ADMIN) {
    throw createHttpError(403, 'Only administrators can handle or resolve disputes.');
  }

  const { status, resolutionNotes, resolutionAction } = payload;
  if (!['UNDER_REVIEW', 'RESOLVED', 'DISMISSED'].includes(status)) {
    throw createHttpError(
      400,
      'Invalid status. Must be UNDER_REVIEW, RESOLVED, or DISMISSED.',
    );
  }

  const trimmedNotes = typeof resolutionNotes === 'string' ? resolutionNotes.trim() : '';
  if ((status === 'RESOLVED' || status === 'DISMISSED') && !trimmedNotes) {
    throw createHttpError(400, 'Resolution notes are required when resolving or dismissing a dispute.');
  }

  return runTransaction(async (session) => {
    const dispute = await Dispute.findById(disputeId).session(session);
    if (!dispute) {
      throw createHttpError(404, 'Dispute not found.');
    }

    const previousStatus = dispute.status;
    dispute.status = status;
    if (trimmedNotes) {
      dispute.resolutionNotes = trimmedNotes;
    }
    if (typeof resolutionAction === 'string' && resolutionAction.trim()) {
      dispute.resolutionAction = resolutionAction.trim();
    }
    dispute.handledBy = adminUser.id;
    dispute.handledByName = adminUser.name || adminUser.id;
    if (status === 'RESOLVED' || status === 'DISMISSED') {
      dispute.resolvedAt = new Date();
    }

    await dispute.save({ session });

    const auditLog = new AdminAuditLog({
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action: 'HANDLE_DISPUTE',
      entityType: 'Dispute',
      entityId: dispute._id.toString(),
      previousState: { status: previousStatus },
      newState: { status },
      requirementId: dispute.requirementId,
      proposalId: dispute.proposalId,
      disputeId: dispute._id,
      reason: trimmedNotes || `Updated dispute status to ${status}`,
      details: {
        previousStatus,
        newStatus: status,
        resolutionAction: dispute.resolutionAction || null,
      },
    });
    await auditLog.save({ session });

    return Dispute.findById(dispute._id)
      .populate({
        path: 'requirementId',
        select: 'title category city eventStartTime status clientId clientName',
      })
      .populate({
        path: 'proposalId',
        select: 'professionalId professionalName quoteAmount status',
      })
      .session(session)
      .lean();
  });
}

module.exports = {
  createDispute,
  getDisputeById,
  getDisputes,
  handleDispute,
};
