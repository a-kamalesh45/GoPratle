const mongoose = require('mongoose');
const AdminAuditLog = require('../models/AdminAuditLog');
const Booking = require('../models/Booking');
const BookingHistory = require('../models/BookingHistory');
const CancellationRequest = require('../models/CancellationRequest');
const CancellationReview = require('../models/CancellationReview');
const Dispute = require('../models/Dispute');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const User = require('../models/User');
const {
  ACCOUNT_STATUSES,
  MAX_REASSIGNMENTS,
  REQUIREMENT_STATUSES,
  ROLES,
} = require('../constants/bookingRules');
const {
  adminOverrideCancelBookingByBookingId,
  adminResolveCancellationRequest,
  assertProfessionalEligibleForSelection,
  recordAudit,
  recordHistory,
  runTransaction,
} = require('./bookingService');
const createHttpError = require('../utils/httpError');

function assertAdmin(user) {
  if (!user || user.role !== ROLES.ADMIN) {
    throw createHttpError(403, 'Administrator privileges are required.');
  }
}

function assertAuditReason(reason) {
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A mandatory reason is required for administrative actions.');
  }
  return reason.trim();
}

async function getPlatformAnalytics() {
  const [
    totalClients,
    totalProfessionals,
    totalRequirements,
    openRequirements,
    bookedRequirements,
    completedRequirements,
    totalProposals,
    activeProposals,
    totalBookings,
    confirmedBookings,
    cancelledBookings,
    totalReassignments,
    pendingCancellationRequests,
    pendingDisputes,
    eventsByMonth,
    reassignmentsByMonth,
    popularCategories,
    activeCities,
    proAggregates,
    proProfiles,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.CLIENT }),
    User.countDocuments({ role: ROLES.PROFESSIONAL }),
    Requirement.countDocuments({}),
    Requirement.countDocuments({ status: 'OPEN' }),
    Requirement.countDocuments({ status: 'BOOKED' }),
    Requirement.countDocuments({ status: 'COMPLETED' }),
    Proposal.countDocuments({}),
    Proposal.countDocuments({ status: 'ACTIVE' }),
    Booking.countDocuments({}),
    Booking.countDocuments({ status: 'BOOKED' }),
    Booking.countDocuments({ status: 'CANCELLED' }),
    Booking.countDocuments({ reassignmentNumber: { $gt: 0 } }),
    CancellationRequest.countDocuments({ status: 'PENDING' }),
    Dispute.countDocuments({ status: { $in: ['OPEN', 'UNDER_REVIEW'] } }),
    Requirement.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
          booked: { $sum: { $cond: [{ $eq: ['$status', 'BOOKED'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: { reassignmentNumber: { $gt: 0 } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Requirement.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          booked: { $sum: { $cond: [{ $eq: ['$status', 'BOOKED'] }, 1, 0] } },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Requirement.aggregate([
      {
        $group: {
          _id: '$city',
          count: { $sum: 1 },
          booked: { $sum: { $cond: [{ $eq: ['$status', 'BOOKED'] }, 1, 0] } },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Proposal.aggregate([
      {
        $group: {
          _id: '$professionalId',
          professionalName: { $first: '$professionalName' },
          proposalsSubmitted: { $sum: 1 },
          bookedCount: { $sum: { $cond: [{ $eq: ['$status', 'BOOKED'] }, 1, 0] } },
          cancelledCount: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          totalQuotedValue: { $sum: '$quoteAmount' },
        },
      },
      { $sort: { bookedCount: -1, proposalsSubmitted: -1 } },
      { $limit: 10 },
    ]),
    ProfessionalProfile.find({}).lean(),
  ]);

  const profileMap = new Map(proProfiles.map((p) => [p.userId, p]));
  const professionalActivity = proAggregates
    .filter((item) => item._id)
    .map((item) => {
      const profile = profileMap.get(item._id);
      return {
        professionalId: item._id,
        professionalName: item.professionalName,
        proposalsSubmitted: item.proposalsSubmitted,
        bookedCount: item.bookedCount,
        cancelledCount: item.cancelledCount,
        totalQuotedValue: item.totalQuotedValue,
        rating: profile ? profile.rating : 4.8,
        availability: profile ? profile.availability : 'AVAILABLE',
      };
    });

  const bookedProposalsCount = await Proposal.countDocuments({ status: 'BOOKED' });
  const proposalConversionRate =
    totalProposals > 0 ? Math.round((totalBookings / totalProposals) * 100) : 0;
  const cancellationRate =
    totalBookings > 0 ? Math.round((cancelledBookings / totalBookings) * 100) : 0;

  return {
    summary: {
      totalClients,
      totalProfessionals,
      totalRequirements,
      openRequirements,
      bookedRequirements,
      completedRequirements,
      totalProposals,
      activeProposals,
      bookedProposals: bookedProposalsCount,
      totalBookings,
      confirmedBookings,
      cancelledBookings,
      totalReassignments,
      pendingCancellationRequests,
      pendingDisputes,
      proposalConversionRate,
      cancellationRate,
    },
    charts: {
      eventsOverTime: eventsByMonth.map((row) => ({
        period: row._id || 'Unknown',
        events: row.count,
        booked: row.booked,
      })),
      reassignmentTrends: reassignmentsByMonth.map((row) => ({
        period: row._id || 'Unknown',
        reassignments: row.count,
      })),
      popularCategories: popularCategories.map((row) => ({
        category: row._id || 'Uncategorized',
        count: row.count,
        booked: row.booked,
      })),
      activeCities: activeCities.map((row) => ({
        city: row._id || 'Unspecified',
        count: row.count,
        booked: row.booked,
      })),
      professionalActivity,
    },
  };
}

async function getUsers(filters = {}) {
  const query = {};
  if (filters.role && Object.values(ROLES).includes(filters.role)) {
    query.role = filters.role;
  }
  if (filters.accountStatus && ACCOUNT_STATUSES.includes(filters.accountStatus)) {
    query.accountStatus = filters.accountStatus;
  }

  const [users, profiles, reqCounts, proposalCounts, bookingCounts] = await Promise.all([
    User.find(query).sort({ createdAt: -1 }).lean(),
    ProfessionalProfile.find({}).lean(),
    Requirement.aggregate([{ $group: { _id: '$clientId', count: { $sum: 1 } } }]),
    Proposal.aggregate([{ $group: { _id: '$professionalId', count: { $sum: 1 } } }]),
    Booking.aggregate([
      { $match: { status: 'BOOKED' } },
      {
        $group: {
          _id: null,
          byClient: { $push: '$clientId' },
          byPro: { $push: '$professionalId' },
        },
      },
    ]),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.userId, p]));
  const reqCountMap = new Map(reqCounts.map((r) => [r._id, r.count]));
  const propCountMap = new Map(proposalCounts.map((p) => [p._id, p.count]));

  const activeClientBookings = new Map();
  const activeProBookings = new Map();
  if (bookingCounts[0]) {
    for (const cid of bookingCounts[0].byClient) {
      activeClientBookings.set(cid, (activeClientBookings.get(cid) || 0) + 1);
    }
    for (const pid of bookingCounts[0].byPro) {
      activeProBookings.set(pid, (activeProBookings.get(pid) || 0) + 1);
    }
  }

  return users.map((u) => ({
    userId: u.userId,
    name: u.name,
    email: u.email,
    role: u.role,
    accountStatus: u.accountStatus || 'ACTIVE',
    city: u.city || '',
    phone: u.phone || '',
    createdAt: u.createdAt,
    professionalProfile: profileMap.get(u.userId) || null,
    metrics: {
      requirementsCreated: reqCountMap.get(u.userId) || 0,
      proposalsSubmitted: propCountMap.get(u.userId) || 0,
      activeBookings:
        u.role === ROLES.CLIENT
          ? activeClientBookings.get(u.userId) || 0
          : activeProBookings.get(u.userId) || 0,
    },
  }));
}

async function updateUserStatus(targetUserId, payload, adminUser) {
  assertAdmin(adminUser);
  const { accountStatus, reason } = payload;
  if (!ACCOUNT_STATUSES.includes(accountStatus)) {
    throw createHttpError(
      400,
      `Invalid accountStatus. Must be one of: ${ACCOUNT_STATUSES.join(', ')}.`,
    );
  }
  const trimmedReason = assertAuditReason(reason);

  if (targetUserId === adminUser.id && accountStatus === 'SUSPENDED') {
    throw createHttpError(409, 'Administrators cannot suspend their own account.');
  }

  return runTransaction(async (session) => {
    const userDoc = await User.findOne({ userId: targetUserId }).session(session);
    if (!userDoc) {
      throw createHttpError(404, 'User not found.');
    }
    const previousStatus = userDoc.accountStatus || 'ACTIVE';
    userDoc.accountStatus = accountStatus;
    await userDoc.save({ session });

    const auditLog = await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action: 'USER_STATUS_UPDATED',
      entityType: 'User',
      entityId: userDoc.userId,
      previousState: { accountStatus: previousStatus },
      newState: { accountStatus },
      reason: trimmedReason,
      details: { targetUserId: userDoc.userId, targetEmail: userDoc.email },
    });

    return {
      user: {
        userId: userDoc.userId,
        name: userDoc.name,
        email: userDoc.email,
        role: userDoc.role,
        accountStatus: userDoc.accountStatus,
      },
      auditLog,
    };
  });
}

async function getCancellationReasons(filters = {}) {
  const match = {
    action: { $in: ['CANCELLED', 'REPLACED'] },
  };
  if (filters.requirementId && mongoose.isObjectIdOrHexString(filters.requirementId)) {
    match.requirementId = new mongoose.Types.ObjectId(filters.requirementId);
  }

  return BookingHistory.aggregate([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: Requirement.collection.name,
        localField: 'requirementId',
        foreignField: '_id',
        as: '_req',
      },
    },
    {
      $lookup: {
        from: CancellationReview.collection.name,
        localField: '_id',
        foreignField: 'bookingHistoryId',
        as: '_review',
      },
    },
    {
      $project: {
        _id: 1,
        requirementId: 1,
        proposalId: 1,
        professionalId: { $ifNull: ['$professionalId', null] },
        professionalName: 1,
        quoteAmount: 1,
        action: 1,
        bookingType: { $ifNull: ['$bookingType', null] },
        reason: 1,
        performedBy: { $ifNull: ['$performedBy', null] },
        performedByRole: { $ifNull: ['$performedByRole', null] },
        performedByName: { $ifNull: ['$performedByName', null] },
        isOverride: { $ifNull: ['$isOverride', false] },
        lateCancellation: { $ifNull: ['$lateCancellation', false] },
        createdAt: 1,
        requirement: {
          $let: {
            vars: { req: { $arrayElemAt: ['$_req', 0] } },
            in: {
              _id: '$$req._id',
              title: '$$req.title',
              category: '$$req.category',
              city: '$$req.city',
              eventStartTime: '$$req.eventStartTime',
              status: '$$req.status',
              clientName: '$$req.clientName',
            },
          },
        },
        review: { $arrayElemAt: ['$_review', 0] },
      },
    },
  ]);
}

async function reviewCancellation(historyId, payload, adminUser) {
  assertAdmin(adminUser);

  const reviewStatus = payload.reviewStatus || 'REVIEWED';
  if (!['REVIEWED', 'FLAGGED', 'DISPUTED'].includes(reviewStatus)) {
    throw createHttpError(400, 'reviewStatus must be REVIEWED, FLAGGED, or DISPUTED.');
  }
  const reviewNotes = assertAuditReason(payload.reviewNotes);

  return runTransaction(async (session) => {
    const historyEntry = await BookingHistory.findById(historyId).session(session).lean();
    if (!historyEntry) {
      throw createHttpError(404, 'Booking history record not found.');
    }
    if (!['CANCELLED', 'REPLACED'].includes(historyEntry.action)) {
      throw createHttpError(409, 'Only CANCELLED or REPLACED entries can be reviewed.');
    }

    const review = await CancellationReview.findOneAndUpdate(
      { bookingHistoryId: historyEntry._id },
      {
        $set: {
          bookingHistoryId: historyEntry._id,
          requirementId: historyEntry.requirementId,
          reviewStatus,
          reviewNotes,
          reviewedBy: adminUser.id,
          reviewedByName: adminUser.name || adminUser.id,
          reviewedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after', runValidators: true, session },
    ).lean();

    const auditLog = await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action: 'REVIEW_CANCELLATION',
      entityType: 'BookingHistory',
      entityId: historyEntry._id,
      requirementId: historyEntry.requirementId,
      proposalId: historyEntry.proposalId,
      bookingHistoryId: historyEntry._id,
      reason: reviewNotes,
      details: {
        reviewStatus,
        cancellationReason: historyEntry.reason,
        cancelledBy: historyEntry.performedBy,
      },
    });

    return { review, auditLog };
  });
}

async function overrideCancelBooking(requirementId, reason, adminUser) {
  assertAdmin(adminUser);
  const trimmedReason = assertAuditReason(reason);
  const activeBooking = await Booking.findOne({ requirementId, status: 'BOOKED' }).lean();
  if (!activeBooking) {
    throw createHttpError(409, 'Requirement does not have an active BOOKED engagement to cancel.');
  }
  return adminOverrideCancelBookingByBookingId(activeBooking._id, trimmedReason, adminUser);
}

async function overrideReassignBooking(requirementId, proposalId, reason, adminUser) {
  assertAdmin(adminUser);
  const trimmedReason = assertAuditReason(reason);
  if (!proposalId) {
    throw createHttpError(400, 'A proposalId is required.');
  }

  return runTransaction(async (session) => {
    const requirement = await Requirement.findById(requirementId).session(session).lean();
    if (!requirement) {
      throw createHttpError(404, 'Requirement not found.');
    }
    if (requirement.status === 'COMPLETED' || requirement.status === 'CANCELLED') {
      throw createHttpError(409, `Cannot reassign a ${requirement.status} requirement.`);
    }

    const selectedProposal = await Proposal.findById(proposalId).session(session).lean();
    if (!selectedProposal) {
      throw createHttpError(404, 'Proposal not found.');
    }
    if (!selectedProposal.requirementId.equals(requirement._id)) {
      throw createHttpError(409, 'Selected proposal does not belong to this requirement.');
    }
    if (selectedProposal.status !== 'ACTIVE') {
      throw createHttpError(409, 'Only ACTIVE proposals can be force-booked via override.');
    }

    await assertProfessionalEligibleForSelection(requirement._id, selectedProposal, session);

    const currentBooked = await Proposal.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();

    const currentBookingDoc = await Booking.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();

    let replacedProposal = null;
    let previousBookingId = null;

    if (currentBooked) {
      replacedProposal = await Proposal.findOneAndUpdate(
        { _id: currentBooked._id, requirementId, status: 'BOOKED' },
        {
          $set: {
            status: 'REPLACED',
            cancellationReason: trimmedReason,
            cancelledBy: adminUser.id,
            cancelledByRole: ROLES.ADMIN,
            cancelledAt: new Date(),
          },
        },
        { returnDocument: 'after', runValidators: true, session },
      ).lean();

      if (currentBookingDoc) {
        await Booking.updateOne(
          { _id: currentBookingDoc._id },
          {
            $set: {
              status: 'REPLACED',
              cancellationReason: trimmedReason,
              cancelledBy: adminUser.id,
              cancelledByRole: ROLES.ADMIN,
              cancelledAt: new Date(),
            },
          },
          { session },
        );
        previousBookingId = currentBookingDoc._id;
      }

      await recordHistory(session, {
        requirementId,
        proposalId: replacedProposal._id,
        professionalId: replacedProposal.professionalId || undefined,
        professionalName: replacedProposal.professionalName,
        quoteAmount: replacedProposal.quoteAmount,
        action: 'REPLACED',
        bookingType: 'REPLACEMENT',
        reason: trimmedReason,
        performedBy: adminUser.id,
        performedByRole: ROLES.ADMIN,
        performedByName: adminUser.name || adminUser.id,
        isOverride: true,
      });
    } else {
      const lastClosedBooking = await Booking.findOne({
        requirementId,
        status: { $in: ['CANCELLED', 'REPLACED'] },
      })
        .sort({ createdAt: -1, _id: -1 })
        .session(session)
        .lean();
      if (lastClosedBooking) {
        previousBookingId = lastClosedBooking._id;
      }
    }

    const priorBookedCount = await BookingHistory.countDocuments({
      requirementId,
      action: 'BOOKED',
    }).session(session);
    const shouldIncrementReassignment = Boolean(currentBooked) || priorBookedCount > 0;

    const updatedRequirement = await Requirement.findOneAndUpdate(
      { _id: requirementId },
      {
        $set: { status: 'BOOKED' },
        $inc: {
          bookingCount: 1,
          reassignmentCount: shouldIncrementReassignment ? 1 : 0,
        },
      },
      { returnDocument: 'after', runValidators: true, session },
    );

    const booked = await Proposal.findOneAndUpdate(
      { _id: proposalId, requirementId, status: 'ACTIVE' },
      { $set: { status: 'BOOKED' } },
      { returnDocument: 'after', runValidators: true, session },
    ).lean();

    if (!booked) {
      throw createHttpError(409, 'Selected proposal is no longer available.');
    }

    const [newBooking] = await Booking.create(
      [
        {
          requirementId: requirement._id,
          proposalId: booked._id,
          clientId: requirement.clientId,
          clientName: requirement.clientName,
          professionalId: booked.professionalId || booked.professionalName,
          professionalName: booked.professionalName,
          quoteAmount: booked.quoteAmount,
          status: 'BOOKED',
          previousBookingId,
          reassignmentNumber: updatedRequirement.reassignmentCount,
        },
      ],
      { session },
    );

    const history = await recordHistory(session, {
      requirementId,
      proposalId: booked._id,
      professionalId: booked.professionalId || undefined,
      professionalName: booked.professionalName,
      quoteAmount: booked.quoteAmount,
      action: 'BOOKED',
      bookingType: 'ADMIN_OVERRIDE',
      reason: trimmedReason,
      performedBy: adminUser.id,
      performedByRole: ROLES.ADMIN,
      performedByName: adminUser.name || adminUser.id,
      isOverride: true,
    });

    const auditLog = await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action: 'OVERRIDE_REASSIGN_BOOKING',
      entityType: 'Booking',
      entityId: newBooking._id,
      requirementId,
      proposalId: booked._id,
      bookingId: newBooking._id,
      bookingHistoryId: history._id,
      previousState: {
        replacedProfessional: replacedProposal ? replacedProposal.professionalName : null,
        reassignmentCount: requirement.reassignmentCount || 0,
      },
      newState: {
        bookedProfessional: booked.professionalName,
        reassignmentCount: updatedRequirement.reassignmentCount,
      },
      reason: trimmedReason,
      details: {
        replacedProfessional: replacedProposal ? replacedProposal.professionalName : null,
        bookedProfessional: booked.professionalName,
        previousReassignmentCount: requirement.reassignmentCount || 0,
        newReassignmentCount: updatedRequirement.reassignmentCount,
      },
    });

    return {
      requirementId,
      requirementStatus: updatedRequirement.status,
      reassignmentCount: updatedRequirement.reassignmentCount,
      maxReassignmentCount: MAX_REASSIGNMENTS,
      replacedProposal,
      booking: newBooking.toObject(),
      proposal: booked,
      history,
      auditLog,
    };
  });
}

async function overrideRequirement(requirementId, payload, adminUser) {
  assertAdmin(adminUser);
  const reason = assertAuditReason(payload.reason);
  const { status, resetReassignmentCount } = payload;

  if (status !== undefined && !REQUIREMENT_STATUSES.includes(status)) {
    throw createHttpError(
      400,
      `Invalid status. Must be one of: ${REQUIREMENT_STATUSES.join(', ')}.`,
    );
  }
  if (status === undefined && !resetReassignmentCount) {
    throw createHttpError(400, 'Specify status or resetReassignmentCount to override.');
  }

  return runTransaction(async (session) => {
    const requirement = await Requirement.findById(requirementId).session(session);
    if (!requirement) {
      throw createHttpError(404, 'Requirement not found.');
    }

    const beforeState = {
      status: requirement.status,
      reassignmentCount: requirement.reassignmentCount || 0,
    };

    if (status !== undefined) {
      requirement.status = status;
    }
    if (resetReassignmentCount) {
      requirement.reassignmentCount = 0;
    }
    await requirement.save({ session });

    const action =
      resetReassignmentCount && status === undefined
        ? 'OVERRIDE_RESET_REASSIGNMENTS'
        : 'OVERRIDE_REQUIREMENT_STATUS';

    const auditLog = await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action,
      entityType: 'Requirement',
      entityId: requirement._id,
      requirementId: requirement._id,
      previousState: beforeState,
      newState: {
        status: requirement.status,
        reassignmentCount: requirement.reassignmentCount,
      },
      reason,
      details: {
        before: beforeState,
        after: {
          status: requirement.status,
          reassignmentCount: requirement.reassignmentCount,
        },
      },
    });

    return {
      requirement: requirement.toObject(),
      auditLog,
    };
  });
}

async function getAuditLogs(filters = {}) {
  const query = {};
  if (filters.action) {
    query.action = filters.action;
  }
  if (filters.entityType) {
    query.entityType = filters.entityType;
  }
  if (filters.requirementId && mongoose.isObjectIdOrHexString(filters.requirementId)) {
    query.requirementId = filters.requirementId;
  }

  return AdminAuditLog.find(query)
    .populate({
      path: 'requirementId',
      select: 'title category city status',
    })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
}

module.exports = {
  getAuditLogs,
  getCancellationReasons,
  getPlatformAnalytics,
  getUsers,
  overrideCancelBooking,
  overrideReassignBooking,
  overrideRequirement,
  resolveCancellationRequest: adminResolveCancellationRequest,
  reviewCancellation,
  updateUserStatus,
};
