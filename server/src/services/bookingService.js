const mongoose = require('mongoose');
const BookingHistory = require('../models/BookingHistory');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const { BOOKING_CUTOFF_MS, MAX_REASSIGNMENTS } = require('../constants/bookingRules');
const createHttpError = require('../utils/httpError');

const transactionOptions = {
  readPreference: 'primary',
  readConcern: { level: 'snapshot' },
  writeConcern: { w: 'majority' },
};

function assertEventIsOutsideCutoff(requirement) {
  if (requirement.eventStartTime.getTime() <= Date.now() + BOOKING_CUTOFF_MS) {
    throw createHttpError(409, 'Booking changes are blocked within 24 hours of the event.');
  }
}

function assertReason(reason) {
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A non-empty cancellation reason is required.');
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

async function getRequirementOrThrow(requirementId, session) {
  const requirement = await Requirement.findById(requirementId).session(session).lean();
  if (!requirement) {
    throw createHttpError(404, 'Requirement not found.');
  }

  assertEventIsOutsideCutoff(requirement);
  return requirement;
}

async function recordHistory(session, values) {
  const history = new BookingHistory(values);
  await history.save({ session });
  return history;
}

async function cancelBooking(requirementId, reason, user) {
  assertReason(reason);

  return runTransaction(async (session) => {
    const requirement = await getRequirementOrThrow(requirementId, session);
    const bookedProposals = await Proposal.find({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();

    if (bookedProposals.length === 0) {
      throw createHttpError(409, 'There is no currently booked proposal to cancel.');
    }
    if (bookedProposals.length > 1) {
      throw createHttpError(409, 'Requirement booking state is inconsistent.');
    }
    if (requirement.status !== 'BOOKED') {
      throw createHttpError(409, 'Requirement is not in a cancellable booking state.');
    }

    const [bookedProposal] = bookedProposals;
    const updatedRequirement = await Requirement.findOneAndUpdate(
      { _id: requirementId, status: 'BOOKED' },
      { $set: { status: 'OPEN' } },
      { returnDocument: 'after', session },
    );
    if (!updatedRequirement) {
      throw createHttpError(409, 'Booking changed before cancellation could be completed.');
    }

    const cancelledProposal = await Proposal.findOneAndUpdate(
      {
        _id: bookedProposal._id,
        requirementId,
        status: 'BOOKED',
      },
      { $set: { status: 'CANCELLED' } },
      { returnDocument: 'after', runValidators: true, session },
    ).lean();
    if (!cancelledProposal) {
      throw createHttpError(409, 'Booked proposal changed before cancellation could be completed.');
    }

    const history = await recordHistory(session, {
      requirementId,
      proposalId: cancelledProposal._id,
      professionalName: cancelledProposal.professionalName,
      quoteAmount: cancelledProposal.quoteAmount,
      action: 'CANCELLED',
      reason: reason.trim(),
      performedBy: user.id,
    });

    return {
      requirementId,
      requirementStatus: updatedRequirement.status,
      proposal: cancelledProposal,
      history,
    };
  });
}

async function reassignBooking(requirementId, proposalId, user) {
  return runTransaction(async (session) => {
    const requirement = await getRequirementOrThrow(requirementId, session);
    const reassignmentCount = requirement.reassignmentCount || 0;
    if (reassignmentCount >= MAX_REASSIGNMENTS) {
      throw createHttpError(409, 'Maximum successful reassignment count reached.');
    }

    const bookedProposal = await Proposal.findOne({
      requirementId,
      status: 'BOOKED',
    })
      .session(session)
      .lean();
    if (bookedProposal) {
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
        $inc: { reassignmentCount: 1 },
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

    const history = await recordHistory(session, {
      requirementId,
      proposalId: booked._id,
      professionalName: booked.professionalName,
      quoteAmount: booked.quoteAmount,
      action: 'BOOKED',
      performedBy: user.id,
    });

    return {
      requirementId,
      requirementStatus: updatedRequirement.status,
      reassignmentCount: updatedRequirement.reassignmentCount,
      maxReassignmentCount: MAX_REASSIGNMENTS,
      proposal: booked,
      history,
    };
  });
}

module.exports = {
  cancelBooking,
  reassignBooking,
};