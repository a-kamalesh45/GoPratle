const mongoose = require('mongoose');
const AdminAuditLog = require('../models/AdminAuditLog');
const Booking = require('../models/Booking');
const BookingHistory = require('../models/BookingHistory');
const CancellationRequest = require('../models/CancellationRequest');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const {
  BOOKING_CUTOFF_MS,
  MAX_REASSIGNMENTS,
  ROLES,
} = require('../constants/bookingRules');
const createHttpError = require('../utils/httpError');

const transactionOptions = {
  readPreference: 'primary',
  readConcern: { level: 'snapshot' },
  writeConcern: { w: 'majority' },
};

function isWithinCutoff(requirement) {
  return new Date(requirement.eventStartTime).getTime() <= Date.now() + BOOKING_CUTOFF_MS;
}

function assertEventIsOutsideCutoff(requirement) {
  if (isWithinCutoff(requirement)) {
    throw createHttpError(409, 'Booking changes are blocked within 24 hours of the event.');
  }
}

function assertReason(reason, message = 'A non-empty cancellation reason is required.') {
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, message);
  }
  return reason.trim();
}

function assertClientOwnership(requirement, user) {
  if (user && user.role === ROLES.CLIENT && requirement.clientId !== user.id) {
    throw createHttpError(403, 'You can only manage bookings for your own event requirements.');
  }
}

async function runTransaction(operation) {
  const session = await mongoose.startSession();

  try {
    let result;
    await session.withTransaction(async () => {
      result = await operation(session);
    }, transactionOptions);
    return result;
  } finally {
    await session.endSession();
  }
}

async function getRequirementOrThrow(requirementId, session, { skipCutoffCheck = false } = {}) {
  const requirement = await Requirement.findById(requirementId).session(session).lean();
  if (!requirement) {
    throw createHttpError(404, 'Requirement not found.');
  }

  if (!skipCutoffCheck) {
    assertEventIsOutsideCutoff(requirement);
  }
  return requirement;
}

async function recordHistory(session, values) {
  const history = new BookingHistory(values);
  await history.save({ session });
  return history;
}

async function recordAudit(session, values) {
  const entry = new AdminAuditLog({
    actorId: values.actorId,
    actorRole: values.actorRole || ROLES.SYSTEM,
    actorName: values.actorName || values.actorId,
    adminId: values.adminId || values.actorId,
    adminName: values.adminName || values.actorName || values.actorId,
    action: values.action,
    entityType: values.entityType || 'Booking',
    entityId: values.entityId ? String(values.entityId) : null,
    previousState: values.previousState || null,
    newState: values.newState || null,
    requirementId: values.requirementId || null,
    proposalId: values.proposalId || null,
    bookingId: values.bookingId || null,
    cancellationRequestId: values.cancellationRequestId || null,
    disputeId: values.disputeId || null,
    bookingHistoryId: values.bookingHistoryId || null,
    reason: values.reason,
    details: values.details || {},
  });
  await entry.save({ session });
  return entry;
}

async function assertProfessionalEligibleForSelection(requirementId, selectedProposal, session) {
  if (!selectedProposal.professionalId) {
    return;
  }

  const proProfile = await ProfessionalProfile.findOne({
    userId: selectedProposal.professionalId,
  })
    .session(session)
    .lean();

  if (proProfile && proProfile.availability === 'UNAVAILABLE') {
    throw createHttpError(409, 'This professional is currently unavailable for booking.');
  }

  const priorDisqualifiedProposal = await Proposal.findOne({
    requirementId,
    professionalId: selectedProposal.professionalId,
    status: { $in: ['CANCELLED', 'REPLACED'] },
  })
    .session(session)
    .lean();

  if (priorDisqualifiedProposal) {
    throw createHttpError(
      409,
      'Previously cancelled or replaced professionals cannot be re-selected for this event.',
    );
  }

  const priorCancelledBooking = await Booking.findOne({
    requirementId,
    professionalId: selectedProposal.professionalId,
    status: { $in: ['CANCELLED', 'REPLACED'] },
  })
    .session(session)
    .lean();

  if (priorCancelledBooking) {
    throw createHttpError(
      409,
      'Previously cancelled professionals cannot be re-selected for this event.',
    );
  }
}

async function selectInitialBooking(requirementId, proposalId, user) {
  if (!user || (user.role !== ROLES.CLIENT && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only clients or administrators can select an initial professional.');
  }

  return runTransaction(async (session) => {
    const requirement = await getRequirementOrThrow(requirementId, session, {
      skipCutoffCheck: user.role === ROLES.ADMIN,
    });
    assertClientOwnership(requirement, user);

    const priorBookedCount = await BookingHistory.countDocuments({
      requirementId,
      action: 'BOOKED',
    }).session(session);
    const priorBookingDocs = await Booking.countDocuments({ requirementId }).session(session);

    if ((requirement.bookingCount || 0) > 0 || priorBookedCount > 0 || priorBookingDocs > 0) {
      throw createHttpError(
        409,
        'Initial professional was already selected. Use replacement selection instead.',
      );
    }

    const bookedProposal = await Proposal.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();
    if (bookedProposal) {
      throw createHttpError(409, 'A professional is already booked for this requirement.');
    }
    if (requirement.status !== 'OPEN') {
      throw createHttpError(409, 'Requirement is not open for initial booking.');
    }

    const selectedProposal = await Proposal.findById(proposalId).session(session).lean();
    if (!selectedProposal) {
      throw createHttpError(404, 'Proposal not found.');
    }
    if (!selectedProposal.requirementId.equals(requirement._id)) {
      throw createHttpError(409, 'Selected proposal does not belong to this requirement.');
    }
    if (selectedProposal.status !== 'ACTIVE') {
      throw createHttpError(409, 'Only ACTIVE proposals can be booked.');
    }

    await assertProfessionalEligibleForSelection(requirement._id, selectedProposal, session);

    const updatedRequirement = await Requirement.findOneAndUpdate(
      { _id: requirementId, status: 'OPEN', bookingCount: { $in: [0, null] } },
      { $set: { status: 'BOOKED' }, $inc: { bookingCount: 1 } },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!updatedRequirement) {
      throw createHttpError(409, 'Requirement state changed before booking could be completed.');
    }

    const booked = await Proposal.findOneAndUpdate(
      { _id: proposalId, requirementId, status: 'ACTIVE' },
      { $set: { status: 'BOOKED' } },
      { returnDocument: 'after', runValidators: true, session },
    ).lean();
    if (!booked) {
      throw createHttpError(409, 'Selected proposal is no longer available.');
    }

    const [booking] = await Booking.create(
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
          previousBookingId: null,
          reassignmentNumber: 0,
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
      bookingType: 'INITIAL',
      reason: 'Initial professional selected',
      performedBy: user.id,
      performedByRole: user.role,
      performedByName: user.name || user.id,
    });

    await recordAudit(session, {
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name || user.id,
      action: 'BOOKING_CREATED',
      entityType: 'Booking',
      entityId: booking._id,
      requirementId: requirement._id,
      proposalId: booked._id,
      bookingId: booking._id,
      bookingHistoryId: history._id,
      previousState: { requirementStatus: 'OPEN' },
      newState: { requirementStatus: 'BOOKED', bookingStatus: 'BOOKED' },
      reason: 'Initial professional booked by client',
    });

    return {
      requirementId,
      requirementStatus: updatedRequirement.status,
      reassignmentCount: updatedRequirement.reassignmentCount || 0,
      maxReassignmentCount: MAX_REASSIGNMENTS,
      booking: booking.toObject(),
      proposal: booked,
      history,
    };
  });
}

async function cancelBookingImmediatelyInTx(session, { booking, requirement, proposal, reason, actor, isOverride, cancellationRequest }) {
  const trimmedReason = assertReason(reason);
  const now = new Date();
  const lateCancellation = isWithinCutoff(requirement);

  const updatedRequirement = await Requirement.findOneAndUpdate(
    { _id: requirement._id, status: 'BOOKED' },
    { $set: { status: 'OPEN' } },
    { returnDocument: 'after', session },
  );
  if (!updatedRequirement) {
    throw createHttpError(409, 'Booking changed before cancellation could be completed.');
  }

  const cancelledBooking = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'BOOKED' },
    {
      $set: {
        status: 'CANCELLED',
        cancellationReason: trimmedReason,
        cancelledBy: actor.id,
        cancelledByRole: actor.role,
        cancelledAt: now,
      },
    },
    { returnDocument: 'after', runValidators: true, session },
  ).lean();
  if (!cancelledBooking) {
    throw createHttpError(409, 'Booking status changed concurrently.');
  }

  const cancelledProposal = await Proposal.findOneAndUpdate(
    { _id: proposal._id, requirementId: requirement._id, status: 'BOOKED' },
    {
      $set: {
        status: 'CANCELLED',
        cancellationReason: trimmedReason,
        cancelledBy: actor.id,
        cancelledByRole: actor.role,
        cancelledAt: now,
      },
    },
    { returnDocument: 'after', runValidators: true, session },
  ).lean();
  if (!cancelledProposal) {
    throw createHttpError(409, 'Booked proposal changed before cancellation could be completed.');
  }

  const history = await recordHistory(session, {
    requirementId: requirement._id,
    proposalId: cancelledProposal._id,
    professionalId: cancelledProposal.professionalId || undefined,
    professionalName: cancelledProposal.professionalName,
    quoteAmount: cancelledProposal.quoteAmount,
    action: 'CANCELLED',
    bookingType: isOverride ? 'ADMIN_OVERRIDE' : 'CANCELLATION',
    reason: trimmedReason,
    performedBy: actor.id,
    performedByRole: actor.role,
    performedByName: actor.name || actor.id,
    isOverride: Boolean(isOverride),
    lateCancellation,
  });

  return {
    requirementId: requirement._id,
    requirementStatus: updatedRequirement.status,
    booking: cancelledBooking,
    proposal: cancelledProposal,
    history,
    cancellationRequest: cancellationRequest || null,
  };
}

async function requestCancellation(bookingId, payload, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const reason = assertReason(payload && payload.reason);
  const explanation =
    payload && typeof payload.explanation === 'string' ? payload.explanation.trim() : '';

  if (user.role === ROLES.ADMIN) {
    return adminOverrideCancelBookingByBookingId(bookingId, reason, user);
  }

  return runTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session).lean();
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }

    if (booking.status !== 'BOOKED') {
      throw createHttpError(409, 'Only active BOOKED engagements can be requested for cancellation.');
    }

    if (user.role === ROLES.CLIENT && booking.clientId !== user.id) {
      throw createHttpError(403, 'You can only request cancellation for your own bookings.');
    }
    if (user.role === ROLES.PROFESSIONAL && booking.professionalId !== user.id) {
      throw createHttpError(403, 'You can only request cancellation for your own bookings.');
    }

    const requirement = await getRequirementOrThrow(booking.requirementId, session, {
      skipCutoffCheck: user.role === ROLES.PROFESSIONAL,
    });

    if (requirement.status !== 'BOOKED') {
      throw createHttpError(409, 'Requirement is not in a BOOKED state.');
    }

    const existingPending = await CancellationRequest.findOne({
      bookingId: booking._id,
      status: 'PENDING',
    })
      .session(session)
      .lean();
    if (existingPending) {
      throw createHttpError(
        409,
        'A pending cancellation request already exists for this booking.',
      );
    }

    let createdRequest;
    try {
      const [reqDoc] = await CancellationRequest.create(
        [
          {
            bookingId: booking._id,
            requirementId: booking.requirementId,
            proposalId: booking.proposalId,
            requestedBy: user.id,
            requestedByName: user.name || user.id,
            requestedByRole: user.role,
            reason,
            explanation,
            status: 'PENDING',
          },
        ],
        { session },
      );
      createdRequest = reqDoc.toObject();
    } catch (err) {
      if (err && err.code === 11000) {
        throw createHttpError(
          409,
          'A pending cancellation request already exists for this booking.',
        );
      }
      throw err;
    }

    await recordAudit(session, {
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name || user.id,
      action: 'CANCELLATION_REQUESTED',
      entityType: 'CancellationRequest',
      entityId: createdRequest._id,
      requirementId: booking.requirementId,
      proposalId: booking.proposalId,
      bookingId: booking._id,
      cancellationRequestId: createdRequest._id,
      previousState: { bookingStatus: 'BOOKED' },
      newState: { bookingStatus: 'BOOKED', cancellationRequestStatus: 'PENDING' },
      reason,
      details: { explanation },
    });

    return {
      cancellationRequest: createdRequest,
      booking,
      requirementStatus: requirement.status,
    };
  });
}

async function requestCancellationByRequirement(requirementId, payload, user) {
  const booking = await Booking.findOne({ requirementId, status: 'BOOKED' }).lean();
  if (!booking) {
    throw createHttpError(409, 'There is no active BOOKED engagement to cancel.');
  }
  return requestCancellation(booking._id, payload, user);
}

async function requestCancellationForProposal(proposalId, payload, user) {
  if (!user || (user.role !== ROLES.PROFESSIONAL && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only the booked professional or an administrator can cancel a proposal booking.');
  }

  const proposal = await Proposal.findById(proposalId).lean();
  if (!proposal) {
    throw createHttpError(404, 'Proposal not found.');
  }
  if (user.role === ROLES.PROFESSIONAL && proposal.professionalId !== user.id) {
    throw createHttpError(403, 'You can only request cancellation for your own BOOKED proposal.');
  }
  if (proposal.status !== 'BOOKED') {
    throw createHttpError(409, 'Only a BOOKED proposal can be cancelled.');
  }

  const booking = await Booking.findOne({ proposalId: proposal._id, status: 'BOOKED' }).lean();
  if (!booking) {
    throw createHttpError(409, 'No active booking record found for this proposal.');
  }

  return requestCancellation(booking._id, payload, user);
}

async function respondToCancellationRequest(requestId, payload, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const decision = payload && payload.decision;
  if (decision !== 'ACCEPT' && decision !== 'REJECT') {
    throw createHttpError(400, 'Decision must be ACCEPT or REJECT.');
  }
  const responseReason =
    payload && typeof payload.responseReason === 'string'
      ? payload.responseReason.trim()
      : '';

  return runTransaction(async (session) => {
    const cancelReq = await CancellationRequest.findById(requestId).session(session);
    if (!cancelReq) {
      throw createHttpError(404, 'Cancellation request not found.');
    }
    if (cancelReq.status !== 'PENDING') {
      throw createHttpError(409, 'This cancellation request has already been resolved.');
    }

    const booking = await Booking.findById(cancelReq.bookingId).session(session).lean();
    if (!booking) {
      throw createHttpError(404, 'Associated booking not found.');
    }
    if (booking.status !== 'BOOKED') {
      throw createHttpError(409, 'Associated booking is no longer BOOKED.');
    }

    // Strictly verify the responder is the OTHER party
    if (user.role === ROLES.ADMIN) {
      throw createHttpError(
        403,
        'Administrators must use the admin override resolution endpoint with a mandatory reason.',
      );
    }
    if (cancelReq.requestedByRole === ROLES.CLIENT) {
      if (user.role !== ROLES.PROFESSIONAL || booking.professionalId !== user.id) {
        throw createHttpError(
          403,
          'Only the booked professional can accept or reject this client cancellation request.',
        );
      }
    } else if (cancelReq.requestedByRole === ROLES.PROFESSIONAL) {
      if (user.role !== ROLES.CLIENT || booking.clientId !== user.id) {
        throw createHttpError(
          403,
          'Only the event client can accept or reject this professional cancellation request.',
        );
      }
    }

    const now = new Date();
    cancelReq.respondedBy = user.id;
    cancelReq.respondedByName = user.name || user.id;
    cancelReq.responseReason = responseReason;
    cancelReq.respondedAt = now;

    if (decision === 'REJECT') {
      cancelReq.status = 'REJECTED';
      await cancelReq.save({ session });

      await recordAudit(session, {
        actorId: user.id,
        actorRole: user.role,
        actorName: user.name || user.id,
        action: 'CANCELLATION_REJECTED',
        entityType: 'CancellationRequest',
        entityId: cancelReq._id,
        requirementId: booking.requirementId,
        proposalId: booking.proposalId,
        bookingId: booking._id,
        cancellationRequestId: cancelReq._id,
        previousState: { status: 'PENDING', bookingStatus: 'BOOKED' },
        newState: { status: 'REJECTED', bookingStatus: 'BOOKED' },
        reason: responseReason || 'Cancellation request rejected by counterparty',
      });

      return {
        cancellationRequest: cancelReq.toObject(),
        booking,
        requirementStatus: 'BOOKED',
      };
    }

    // ACCEPT: cancel booking, cancel proposal, reopen requirement
    const requirement = await Requirement.findById(booking.requirementId).session(session).lean();
    const proposal = await Proposal.findById(booking.proposalId).session(session).lean();
    if (!requirement || !proposal) {
      throw createHttpError(404, 'Requirement or proposal not found.');
    }

    cancelReq.status = 'ACCEPTED';
    await cancelReq.save({ session });

    const cancelResult = await cancelBookingImmediatelyInTx(session, {
      booking,
      requirement,
      proposal,
      reason: cancelReq.reason,
      actor: {
        id: cancelReq.requestedBy,
        role: cancelReq.requestedByRole,
        name: cancelReq.requestedByName,
      },
      isOverride: false,
      cancellationRequest: cancelReq.toObject(),
    });

    await recordAudit(session, {
      actorId: user.id,
      actorRole: user.role,
      actorName: user.name || user.id,
      action: 'CANCELLATION_ACCEPTED',
      entityType: 'CancellationRequest',
      entityId: cancelReq._id,
      requirementId: booking.requirementId,
      proposalId: booking.proposalId,
      bookingId: booking._id,
      cancellationRequestId: cancelReq._id,
      bookingHistoryId: cancelResult.history._id,
      previousState: { status: 'PENDING', bookingStatus: 'BOOKED' },
      newState: { status: 'ACCEPTED', bookingStatus: 'CANCELLED', requirementStatus: 'OPEN' },
      reason: responseReason || cancelReq.reason,
    });

    return cancelResult;
  });
}

async function adminOverrideCancelBookingByBookingId(bookingId, reason, adminUser) {
  if (!adminUser || adminUser.role !== ROLES.ADMIN) {
    throw createHttpError(403, 'Administrator privileges are required.');
  }
  const trimmedReason = assertReason(
    reason,
    'A mandatory reason is required for administrative cancellation overrides.',
  );

  return runTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session).lean();
    if (!booking) {
      throw createHttpError(404, 'Booking not found.');
    }
    if (booking.status !== 'BOOKED') {
      throw createHttpError(409, 'Booking is not currently BOOKED.');
    }

    const requirement = await Requirement.findById(booking.requirementId).session(session).lean();
    const proposal = await Proposal.findById(booking.proposalId).session(session).lean();
    if (!requirement || !proposal) {
      throw createHttpError(404, 'Associated requirement or proposal not found.');
    }

    const now = new Date();
    let pendingReq = await CancellationRequest.findOne({
      bookingId: booking._id,
      status: 'PENDING',
    }).session(session);

    if (pendingReq) {
      pendingReq.status = 'ACCEPTED';
      pendingReq.respondedBy = adminUser.id;
      pendingReq.respondedByName = adminUser.name || adminUser.id;
      pendingReq.respondedAt = now;
      pendingReq.resolvedByAdmin = adminUser.id;
      pendingReq.resolvedByAdminName = adminUser.name || adminUser.id;
      pendingReq.adminReason = trimmedReason;
      await pendingReq.save({ session });
    } else {
      const [createdOverrideReq] = await CancellationRequest.create(
        [
          {
            bookingId: booking._id,
            requirementId: booking.requirementId,
            proposalId: booking.proposalId,
            requestedBy: adminUser.id,
            requestedByName: adminUser.name || adminUser.id,
            requestedByRole: ROLES.ADMIN,
            reason: trimmedReason,
            status: 'ACCEPTED',
            respondedBy: adminUser.id,
            respondedByName: adminUser.name || adminUser.id,
            respondedAt: now,
            resolvedByAdmin: adminUser.id,
            resolvedByAdminName: adminUser.name || adminUser.id,
            adminReason: trimmedReason,
          },
        ],
        { session },
      );
      pendingReq = createdOverrideReq;
    }

    const result = await cancelBookingImmediatelyInTx(session, {
      booking,
      requirement,
      proposal,
      reason: trimmedReason,
      actor: adminUser,
      isOverride: true,
      cancellationRequest: pendingReq ? pendingReq.toObject() : null,
    });

    await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      adminId: adminUser.id,
      adminName: adminUser.name || adminUser.id,
      action: 'OVERRIDE_CANCEL_BOOKING',
      entityType: 'Booking',
      entityId: booking._id,
      requirementId: requirement._id,
      proposalId: proposal._id,
      bookingId: booking._id,
      cancellationRequestId: pendingReq ? pendingReq._id : null,
      bookingHistoryId: result.history._id,
      previousState: { bookingStatus: 'BOOKED', requirementStatus: requirement.status },
      newState: { bookingStatus: 'CANCELLED', requirementStatus: 'OPEN' },
      reason: trimmedReason,
      details: {
        cancelledProfessional: proposal.professionalName,
      },
    });

    return result;
  });
}

async function adminResolveCancellationRequest(requestId, payload, adminUser) {
  if (!adminUser || adminUser.role !== ROLES.ADMIN) {
    throw createHttpError(403, 'Administrator privileges are required.');
  }
  const decision = payload && payload.decision ? payload.decision : 'ACCEPT';
  if (decision !== 'ACCEPT' && decision !== 'REJECT') {
    throw createHttpError(400, 'Decision must be ACCEPT or REJECT.');
  }
  const reason = assertReason(
    payload && (payload.adminReason || payload.reason),
    'A mandatory administrative reason is required.',
  );

  if (decision === 'ACCEPT') {
    const cancelReq = await CancellationRequest.findById(requestId).lean();
    if (!cancelReq) {
      throw createHttpError(404, 'Cancellation request not found.');
    }
    if (cancelReq.status !== 'PENDING') {
      throw createHttpError(409, 'Cancellation request is already resolved.');
    }
    return adminOverrideCancelBookingByBookingId(cancelReq.bookingId, reason, adminUser);
  }

  return runTransaction(async (session) => {
    const cancelReq = await CancellationRequest.findById(requestId).session(session);
    if (!cancelReq) {
      throw createHttpError(404, 'Cancellation request not found.');
    }
    if (cancelReq.status !== 'PENDING') {
      throw createHttpError(409, 'Cancellation request is already resolved.');
    }
    cancelReq.status = 'REJECTED';
    cancelReq.respondedBy = adminUser.id;
    cancelReq.respondedByName = adminUser.name || adminUser.id;
    cancelReq.respondedAt = new Date();
    cancelReq.resolvedByAdmin = adminUser.id;
    cancelReq.resolvedByAdminName = adminUser.name || adminUser.id;
    cancelReq.adminReason = reason;
    cancelReq.responseReason = reason;
    await cancelReq.save({ session });

    await recordAudit(session, {
      actorId: adminUser.id,
      actorRole: ROLES.ADMIN,
      actorName: adminUser.name || adminUser.id,
      action: 'CANCELLATION_REJECTED',
      entityType: 'CancellationRequest',
      entityId: cancelReq._id,
      requirementId: cancelReq.requirementId,
      proposalId: cancelReq.proposalId,
      bookingId: cancelReq.bookingId,
      cancellationRequestId: cancelReq._id,
      previousState: { status: 'PENDING' },
      newState: { status: 'REJECTED', resolvedByAdmin: adminUser.id },
      reason,
    });

    return {
      cancellationRequest: cancelReq.toObject(),
      requirementStatus: 'BOOKED',
    };
  });
}

async function reassignBooking(requirementId, proposalId, user, options = {}) {
  if (user && user.role === ROLES.PROFESSIONAL) {
    throw createHttpError(403, 'Professionals cannot select replacements.');
  }

  return runTransaction(async (session) => {
    const requirement = await getRequirementOrThrow(requirementId, session, {
      skipCutoffCheck: user && user.role === ROLES.ADMIN,
    });
    assertClientOwnership(requirement, user);

    if (options.requirePriorBooking) {
      const priorBookedCount = await BookingHistory.countDocuments({
        requirementId,
        action: 'BOOKED',
      }).session(session);
      const priorBookingDocs = await Booking.countDocuments({ requirementId }).session(session);
      if ((requirement.bookingCount || 0) === 0 && priorBookedCount === 0 && priorBookingDocs === 0) {
        throw createHttpError(
          409,
          'Select an initial professional before requesting a replacement.',
        );
      }
    }

    const reassignmentCount = requirement.reassignmentCount || 0;
    if (reassignmentCount >= MAX_REASSIGNMENTS) {
      throw createHttpError(409, 'Maximum successful reassignment count reached.');
    }

    const activeBooking = await Booking.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();
    const bookedProposal = await Proposal.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();
    if (activeBooking || bookedProposal) {
      throw createHttpError(409, 'Cancel the current booking before reassigning.');
    }
    if (requirement.status !== 'OPEN') {
      throw createHttpError(409, 'Requirement is not available for reassignment.');
    }

    const selectedProposal = await Proposal.findById(proposalId).session(session).lean();
    if (!selectedProposal) {
      throw createHttpError(404, 'Proposal not found.');
    }
    if (!selectedProposal.requirementId.equals(requirement._id)) {
      throw createHttpError(409, 'Selected proposal does not belong to this requirement.');
    }
    if (selectedProposal.status !== 'ACTIVE') {
      throw createHttpError(409, 'Only ACTIVE proposals can be booked.');
    }

    await assertProfessionalEligibleForSelection(requirement._id, selectedProposal, session);

    const previousBooking = await Booking.findOne({
      requirementId,
      status: { $in: ['CANCELLED', 'REPLACED'] },
    })
      .sort({ createdAt: -1, _id: -1 })
      .session(session)
      .lean();

    const updatedRequirement = await Requirement.findOneAndUpdate(
      {
        _id: requirementId,
        status: 'OPEN',
        $expr: {
          $lt: [{ $ifNull: ['$reassignmentCount', 0] }, MAX_REASSIGNMENTS],
        },
      },
      {
        $set: { status: 'BOOKED' },
        $inc: { reassignmentCount: 1, bookingCount: 1 },
      },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!updatedRequirement) {
      throw createHttpError(409, 'Requirement state or reassignment limit changed.');
    }

    const booked = await Proposal.findOneAndUpdate(
      {
        _id: proposalId,
        requirementId,
        status: 'ACTIVE',
      },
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
          previousBookingId: previousBooking ? previousBooking._id : null,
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
      bookingType: 'REASSIGNMENT',
      performedBy: user ? user.id : undefined,
      performedByRole: user ? user.role : undefined,
      performedByName: user ? user.name || user.id : undefined,
    });

    await recordAudit(session, {
      actorId: user ? user.id : 'system',
      actorRole: user ? user.role : 'SYSTEM',
      actorName: user ? user.name || user.id : 'System',
      action: 'BOOKING_REPLACED',
      entityType: 'Booking',
      entityId: newBooking._id,
      requirementId: requirement._id,
      proposalId: booked._id,
      bookingId: newBooking._id,
      bookingHistoryId: history._id,
      previousState: previousBooking
        ? { previousBookingId: previousBooking._id, previousProfessional: previousBooking.professionalName }
        : null,
      newState: {
        bookingStatus: 'BOOKED',
        reassignmentNumber: updatedRequirement.reassignmentCount,
        newProfessional: booked.professionalName,
      },
      reason: `Replacement professional selected (#${updatedRequirement.reassignmentCount})`,
    });

    return {
      requirementId,
      requirementStatus: updatedRequirement.status,
      reassignmentCount: updatedRequirement.reassignmentCount,
      maxReassignmentCount: MAX_REASSIGNMENTS,
      booking: newBooking.toObject(),
      proposal: booked,
      history,
    };
  });
}

async function getBookings(filters = {}, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.requirementId && mongoose.isObjectIdOrHexString(filters.requirementId)) {
    query.requirementId = filters.requirementId;
  }

  if (user.role === ROLES.CLIENT) {
    query.clientId = user.id;
  } else if (user.role === ROLES.PROFESSIONAL) {
    query.professionalId = user.id;
  }

  const bookings = await Booking.find(query)
    .populate({
      path: 'requirementId',
      select: 'title category eventType city venue eventStartTime eventEndTime budget status clientId clientName reassignmentCount',
    })
    .populate({
      path: 'proposalId',
      select: 'quoteAmount description notes services availability status',
    })
    .populate({
      path: 'previousBookingId',
      select: 'professionalName quoteAmount status cancelledAt cancellationReason reassignmentNumber',
    })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  const bookingIds = bookings.map((b) => b._id);
  const requests = await CancellationRequest.find({
    bookingId: { $in: bookingIds },
  })
    .sort({ createdAt: -1 })
    .lean();

  const requestsByBookingId = new Map();
  for (const r of requests) {
    const key = r.bookingId.toString();
    if (!requestsByBookingId.has(key)) {
      requestsByBookingId.set(key, []);
    }
    requestsByBookingId.get(key).push(r);
  }

  return bookings.map((b) => {
    const reqList = requestsByBookingId.get(b._id.toString()) || [];
    const pendingCancellationRequest = reqList.find((r) => r.status === 'PENDING') || null;
    return {
      ...b,
      requirement: b.requirementId || null,
      requirementId: b.requirementId ? b.requirementId._id : null,
      proposal: b.proposalId || null,
      proposalId: b.proposalId ? b.proposalId._id : null,
      previousBooking: b.previousBookingId || null,
      previousBookingId: b.previousBookingId ? b.previousBookingId._id : null,
      pendingCancellationRequest,
      cancellationRequests: reqList,
    };
  });
}

async function getBookingById(bookingId, user) {
  const booking = await Booking.findById(bookingId)
    .populate({
      path: 'requirementId',
      select: 'title category eventType city venue eventStartTime eventEndTime budget status clientId clientName reassignmentCount',
    })
    .populate({
      path: 'proposalId',
      select: 'quoteAmount description notes services availability status',
    })
    .populate({
      path: 'previousBookingId',
      select: 'professionalName quoteAmount status cancelledAt cancellationReason reassignmentNumber',
    })
    .lean();

  if (!booking) return null;

  if (user && user.role !== ROLES.ADMIN) {
    if (user.role === ROLES.CLIENT && booking.clientId !== user.id) {
      throw createHttpError(403, 'You can only view your own bookings.');
    }
    if (user.role === ROLES.PROFESSIONAL && booking.professionalId !== user.id) {
      throw createHttpError(403, 'You can only view your own bookings.');
    }
  }

  const reqId = booking.requirementId ? booking.requirementId._id : null;
  const chainQuery = reqId
    ? user && user.role === ROLES.PROFESSIONAL
      ? { requirementId: reqId, professionalId: user.id }
      : { requirementId: reqId }
    : { _id: booking._id };

  const [chain, cancellationRequests] = await Promise.all([
    Booking.find(chainQuery).sort({ createdAt: 1, _id: 1 }).lean(),
    CancellationRequest.find({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return {
    ...booking,
    requirement: booking.requirementId || null,
    requirementId: reqId,
    proposal: booking.proposalId || null,
    proposalId: booking.proposalId ? booking.proposalId._id : null,
    previousBooking: booking.previousBookingId || null,
    previousBookingId: booking.previousBookingId ? booking.previousBookingId._id : null,
    cancellationRequests,
    pendingCancellationRequest:
      cancellationRequests.find((r) => r.status === 'PENDING') || null,
    chain,
  };
}

async function getCancellationRequests(filters = {}, user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.requirementId && mongoose.isObjectIdOrHexString(filters.requirementId)) {
    query.requirementId = filters.requirementId;
  }

  if (user.role === ROLES.CLIENT) {
    const ownedBookings = await Booking.find({ clientId: user.id }).distinct('_id');
    query.bookingId = { $in: ownedBookings };
  } else if (user.role === ROLES.PROFESSIONAL) {
    const myBookings = await Booking.find({ professionalId: user.id }).distinct('_id');
    query.bookingId = { $in: myBookings };
  }

  const requests = await CancellationRequest.find(query)
    .populate({
      path: 'bookingId',
      select: 'clientId clientName professionalId professionalName quoteAmount status reassignmentNumber',
    })
    .populate({
      path: 'requirementId',
      select: 'title category city eventStartTime status clientId clientName reassignmentCount',
    })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  return requests.map((item) => ({
    ...item,
    booking: item.bookingId || null,
    bookingId: item.bookingId ? item.bookingId._id : null,
    requirement: item.requirementId || null,
    requirementId: item.requirementId ? item.requirementId._id : null,
  }));
}

module.exports = {
  adminOverrideCancelBookingByBookingId,
  adminResolveCancellationRequest,
  assertEventIsOutsideCutoff,
  assertProfessionalEligibleForSelection,
  assertReason,
  getBookingById,
  getBookings,
  getCancellationRequests,
  isWithinCutoff,
  reassignBooking,
  recordAudit,
  recordHistory,
  requestCancellation,
  requestCancellationByRequirement,
  requestCancellationForProposal,
  respondToCancellationRequest,
  runTransaction,
  selectInitialBooking,
};
