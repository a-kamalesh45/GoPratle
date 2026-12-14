const mongoose = require('mongoose');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const { ROLES } = require('../constants/bookingRules');
const { computeProfessionalMatch } = require('./requirementService');
const createHttpError = require('../utils/httpError');

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item || '').trim()).filter(Boolean))];
}

async function submitProposal(requirementId, payload, user) {
  if (!user || (user.role !== ROLES.PROFESSIONAL && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only professionals can submit proposals.');
  }

  const quoteAmount = Number(payload.quoteAmount);
  if (!Number.isFinite(quoteAmount) || quoteAmount <= 0) {
    throw createHttpError(400, 'A positive numeric quoteAmount is required.');
  }

  const descriptionText =
    typeof payload.description === 'string' && payload.description.trim()
      ? payload.description.trim()
      : typeof payload.notes === 'string'
        ? payload.notes.trim()
        : '';

  const services = normalizeStringArray(payload.services);
  const availability =
    typeof payload.availability === 'string' && payload.availability.trim()
      ? payload.availability.trim()
      : 'Available for scheduled dates';

  const professionalId =
    user.role === ROLES.ADMIN &&
    typeof payload.professionalId === 'string' &&
    payload.professionalId.trim()
      ? payload.professionalId.trim()
      : user.id;
  const professionalName =
    user.role === ROLES.ADMIN &&
    typeof payload.professionalName === 'string' &&
    payload.professionalName.trim()
      ? payload.professionalName.trim()
      : user.name || professionalId;

  const session = await mongoose.startSession();
  try {
    let createdProposal;
    await session.withTransaction(async () => {
      const requirement = await Requirement.findById(requirementId).session(session);
      if (!requirement) {
        throw createHttpError(404, 'Requirement not found.');
      }
      if (requirement.status !== 'OPEN') {
        throw createHttpError(409, 'Proposals can only be submitted to OPEN requirements.');
      }
      if (requirement.eventStartTime.getTime() <= Date.now()) {
        throw createHttpError(409, 'Cannot submit proposals for an event that has already started.');
      }

      if (user.role === ROLES.PROFESSIONAL) {
        const proProfile = await ProfessionalProfile.findOne({ userId: professionalId })
          .session(session)
          .lean();
        if (proProfile) {
          if (proProfile.availability === 'UNAVAILABLE') {
            throw createHttpError(
              409,
              'Your profile availability is currently set to UNAVAILABLE.',
            );
          }
          const matchInfo = computeProfessionalMatch(requirement, proProfile);
          if (!matchInfo.matched) {
            throw createHttpError(
              403,
              'This event requirement does not match your professional service categories, skills, or service locations.',
            );
          }
        }
      }

      const existing = await Proposal.findOne({
        requirementId,
        professionalId,
      })
        .session(session)
        .lean();
      if (existing) {
        throw createHttpError(409, 'You have already submitted a proposal for this requirement.');
      }

      const [proposal] = await Proposal.create(
        [
          {
            requirementId: requirement._id,
            professionalId,
            professionalName,
            quoteAmount,
            description: descriptionText,
            notes: descriptionText,
            services,
            availability,
            status: 'ACTIVE',
          },
        ],
        { session },
      );

      await Requirement.updateOne(
        { _id: requirement._id },
        { $addToSet: { proposals: proposal._id } },
        { session },
      );

      createdProposal = proposal.toObject();
    });

    return createdProposal;
  } finally {
    await session.endSession();
  }
}

async function updateProposal(proposalId, payload, user) {
  if (!user || (user.role !== ROLES.PROFESSIONAL && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only professionals can modify their proposals.');
  }

  const proposal = await Proposal.findById(proposalId);
  if (!proposal) {
    throw createHttpError(404, 'Proposal not found.');
  }
  if (user.role === ROLES.PROFESSIONAL && proposal.professionalId !== user.id) {
    throw createHttpError(403, 'You can only modify your own proposals.');
  }
  if (proposal.status !== 'ACTIVE') {
    throw createHttpError(409, 'Only ACTIVE proposals can be edited.');
  }

  const requirement = await Requirement.findById(proposal.requirementId).lean();
  if (!requirement || requirement.status !== 'OPEN') {
    throw createHttpError(409, 'Proposals cannot be modified once the requirement is no longer OPEN.');
  }

  if (payload.quoteAmount !== undefined) {
    const quoteAmount = Number(payload.quoteAmount);
    if (!Number.isFinite(quoteAmount) || quoteAmount <= 0) {
      throw createHttpError(400, 'A positive numeric quoteAmount is required.');
    }
    proposal.quoteAmount = quoteAmount;
  }
  if (typeof payload.description === 'string') {
    proposal.description = payload.description.trim();
    proposal.notes = payload.description.trim();
  } else if (typeof payload.notes === 'string') {
    proposal.description = payload.notes.trim();
    proposal.notes = payload.notes.trim();
  }
  if (payload.services !== undefined) {
    proposal.services = normalizeStringArray(payload.services);
  }
  if (typeof payload.availability === 'string' && payload.availability.trim()) {
    proposal.availability = payload.availability.trim();
  }

  await proposal.save();
  return proposal.toObject();
}

async function withdrawProposal(proposalId, reason, user) {
  if (!user || (user.role !== ROLES.PROFESSIONAL && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only professionals can withdraw their proposals.');
  }

  const proposal = await Proposal.findById(proposalId);
  if (!proposal) {
    throw createHttpError(404, 'Proposal not found.');
  }
  if (user.role === ROLES.PROFESSIONAL && proposal.professionalId !== user.id) {
    throw createHttpError(403, 'You can only withdraw your own proposals.');
  }
  if (proposal.status !== 'ACTIVE') {
    throw createHttpError(
      409,
      'Only ACTIVE proposals can be withdrawn directly. Use the cancellation request workflow for BOOKED proposals.',
    );
  }

  proposal.status = 'CANCELLED';
  proposal.cancellationReason =
    typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : 'Withdrawn by professional prior to selection';
  proposal.cancelledBy = user.id;
  proposal.cancelledByRole = user.role;
  proposal.cancelledAt = new Date();
  await proposal.save();
  return proposal.toObject();
}

async function getMyProposals(user) {
  if (!user) {
    throw createHttpError(401, 'Authentication required.');
  }

  const proposals = await Proposal.find({ professionalId: user.id })
    .populate({
      path: 'requirementId',
      select: 'title category eventType city venue eventStartTime eventEndTime budget status clientName reassignmentCount bookingCount requiredServices tags',
    })
    .sort({ createdAt: -1 })
    .select('-__v')
    .lean();

  return proposals.map(({ requirementId, ...rest }) => ({
    ...rest,
    description: rest.description || rest.notes || '',
    requirementId: requirementId ? requirementId._id : null,
    requirement: requirementId || null,
  }));
}

async function getAllProposals(filters = {}, user) {
  if (!user || user.role !== ROLES.ADMIN) {
    throw createHttpError(403, 'Only administrators can view all proposals.');
  }

  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.requirementId) query.requirementId = filters.requirementId;
  if (filters.professionalId) query.professionalId = filters.professionalId;

  const proposals = await Proposal.find(query)
    .populate({
      path: 'requirementId',
      select: 'title category eventType city venue eventStartTime budget status clientId clientName reassignmentCount',
    })
    .sort({ createdAt: -1 })
    .select('-__v')
    .lean();

  return proposals.map(({ requirementId, ...rest }) => ({
    ...rest,
    description: rest.description || rest.notes || '',
    requirementId: requirementId ? requirementId._id : null,
    requirement: requirementId || null,
  }));
}

async function getProposalById(proposalId, user) {
  const proposal = await Proposal.findById(proposalId)
    .populate({
      path: 'requirementId',
      select: 'title category eventType city venue eventStartTime eventEndTime budget status clientId clientName requiredServices tags',
    })
    .select('-__v')
    .lean();

  if (!proposal) {
    return null;
  }

  const { requirementId, ...proposalDetails } = proposal;
  const requirement = requirementId ? { _id: requirementId._id, ...requirementId } : null;

  if (user && user.role !== ROLES.ADMIN) {
    if (user.role === ROLES.CLIENT) {
      if (!requirement || requirement.clientId !== user.id) {
        throw createHttpError(403, 'You can only view proposals for your own event requirements.');
      }
    } else if (user.role === ROLES.PROFESSIONAL) {
      if (proposalDetails.professionalId !== user.id) {
        throw createHttpError(403, 'You can only view your own proposals.');
      }
    } else {
      throw createHttpError(403, 'Access denied.');
    }
  }

  const professionalProfile = proposalDetails.professionalId
    ? await ProfessionalProfile.findOne({ userId: proposalDetails.professionalId }).lean()
    : null;

  return {
    ...proposalDetails,
    description: proposalDetails.description || proposalDetails.notes || '',
    requirementId: requirement ? requirement._id : null,
    requirement,
    professionalProfile,
  };
}

module.exports = {
  getAllProposals,
  getMyProposals,
  getProposalById,
  submitProposal,
  updateProposal,
  withdrawProposal,
};
