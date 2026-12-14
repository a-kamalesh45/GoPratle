const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const CancellationRequest = require('../models/CancellationRequest');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const {
  BUDGET_RANGES,
  CITIES,
  EVENT_CATEGORIES,
  EVENT_TYPES,
  MAX_REASSIGNMENTS,
  ROLES,
  SERVICES_CATALOG,
  SKILLS_TAGS,
} = require('../constants/bookingRules');
const createHttpError = require('../utils/httpError');

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item || '').trim()).filter(Boolean))];
}

function toLowerSet(list = []) {
  return new Set(list.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean));
}

function computeProfessionalMatch(requirement, profile) {
  if (!profile) {
    return { matched: false, score: 0, matchedCriteria: [] };
  }

  const proLocations = toLowerSet(profile.serviceLocations);
  const proCategories = toLowerSet(profile.serviceCategories);
  const proSkills = toLowerSet(profile.skills);
  const proCapabilities = new Set([...proCategories, ...proSkills]);

  const reqCity = String(requirement.city || '').trim().toLowerCase();
  const reqCategory = String(requirement.category || '').trim().toLowerCase();
  const reqServices = requirement.requiredServices || [];
  const reqTags = requirement.tags || [];

  const cityMatches =
    proLocations.has('all cities') ||
    proLocations.has('pan-india') ||
    (reqCity !== '' && proLocations.has(reqCity));

  if (!cityMatches) {
    return { matched: false, score: 0, matchedCriteria: [] };
  }

  const matchedCriteria = [`Location: ${requirement.city}`];
  let score = 25;

  if (reqCategory && proCategories.has(reqCategory)) {
    score += 35;
    matchedCriteria.push(`Category: ${requirement.category}`);
  }

  const matchedServices = reqServices.filter((svc) =>
    proCapabilities.has(String(svc).trim().toLowerCase()),
  );
  if (matchedServices.length > 0) {
    score += Math.min(25, matchedServices.length * 10);
    matchedCriteria.push(...matchedServices.slice(0, 2).map((s) => `Service: ${s}`));
  }

  const matchedTags = reqTags.filter((tag) =>
    proCapabilities.has(String(tag).trim().toLowerCase()),
  );
  if (matchedTags.length > 0) {
    score += Math.min(20, matchedTags.length * 8);
    matchedCriteria.push(...matchedTags.slice(0, 2).map((t) => `Skill: ${t}`));
  }

  const hasCapabilityMatch =
    (reqCategory && proCategories.has(reqCategory)) ||
    matchedServices.length > 0 ||
    matchedTags.length > 0;

  return {
    matched: cityMatches && hasCapabilityMatch,
    score: Math.min(score, 100),
    matchedCriteria,
  };
}

function proposalLookup(status, professionalId) {
  const proposalPipeline = [
    {
      $match: {
        $expr: { $eq: ['$requirementId', '$$requirementId'] },
      },
    },
  ];

  if (status) {
    proposalPipeline.push({ $match: { status } });
  }

  if (professionalId) {
    proposalPipeline.push({ $match: { professionalId } });
  }

  proposalPipeline.push(
    {
      $lookup: {
        from: ProfessionalProfile.collection.name,
        localField: 'professionalId',
        foreignField: 'userId',
        as: '_proProfile',
      },
    },
    {
      $project: {
        _id: 1,
        requirementId: 1,
        professionalId: 1,
        professionalName: 1,
        quoteAmount: 1,
        description: { $ifNull: ['$description', { $ifNull: ['$notes', ''] }] },
        notes: { $ifNull: ['$notes', { $ifNull: ['$description', ''] }] },
        services: { $ifNull: ['$services', []] },
        availability: { $ifNull: ['$availability', 'Available for scheduled dates'] },
        status: 1,
        cancellationReason: { $ifNull: ['$cancellationReason', null] },
        cancelledBy: { $ifNull: ['$cancelledBy', null] },
        cancelledByRole: { $ifNull: ['$cancelledByRole', null] },
        cancelledAt: { $ifNull: ['$cancelledAt', null] },
        createdAt: 1,
        updatedAt: 1,
        professionalProfile: {
          $let: {
            vars: { p: { $arrayElemAt: ['$_proProfile', 0] } },
            in: {
              $cond: [
                { $ifNull: ['$$p._id', false] },
                {
                  headline: '$$p.headline',
                  bio: '$$p.bio',
                  serviceCategories: '$$p.serviceCategories',
                  skills: '$$p.skills',
                  serviceLocations: '$$p.serviceLocations',
                  availability: '$$p.availability',
                  rating: '$$p.rating',
                  completedEventsCount: '$$p.completedEventsCount',
                  yearsExperience: '$$p.yearsExperience',
                },
                null,
              ],
            },
          },
        },
      },
    },
  );

  return {
    $lookup: {
      from: Proposal.collection.name,
      let: { requirementId: '$_id' },
      pipeline: proposalPipeline,
      as: '_proposalData',
    },
  };
}

function bookingAndCancellationLookups() {
  return [
    {
      $lookup: {
        from: Booking.collection.name,
        let: { requirementId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$requirementId', '$$requirementId'] } } },
          { $sort: { createdAt: -1, _id: -1 } },
        ],
        as: '_bookings',
      },
    },
    {
      $lookup: {
        from: CancellationRequest.collection.name,
        let: { requirementId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$requirementId', '$$requirementId'] } } },
          { $sort: { createdAt: -1, _id: -1 } },
        ],
        as: '_cancellationRequests',
      },
    },
  ];
}

function requirementSummaryStages(includeProposalDetails, viewer) {
  const isProfessional = viewer && viewer.role === ROLES.PROFESSIONAL;

  const stages = [
    {
      $addFields: {
        _currentlyBookedProposal: {
          $arrayElemAt: [
            {
              $filter: {
                input: '$_proposalData',
                as: 'proposal',
                cond: { $eq: ['$$proposal.status', 'BOOKED'] },
              },
            },
            0,
          ],
        },
        _remainingActiveProposals: {
          $filter: {
            input: '$_proposalData',
            as: 'proposal',
            cond: { $eq: ['$$proposal.status', 'ACTIVE'] },
          },
        },
        _activeBooking: {
          $arrayElemAt: [
            {
              $filter: {
                input: '$_bookings',
                as: 'b',
                cond: { $eq: ['$$b.status', 'BOOKED'] },
              },
            },
            0,
          ],
        },
        _pendingCancellation: {
          $arrayElemAt: [
            {
              $filter: {
                input: '$_cancellationRequests',
                as: 'cr',
                cond: { $eq: ['$$cr.status', 'PENDING'] },
              },
            },
            0,
          ],
        },
      },
    },
  ];

  if (isProfessional) {
    stages.push({
      $addFields: {
        _myProposals: {
          $filter: {
            input: '$_proposalData',
            as: 'proposal',
            cond: { $eq: ['$$proposal.professionalId', viewer.id] },
          },
        },
      },
    });
  }

  const projectStage = {
    _id: 1,
    title: 1,
    description: { $ifNull: ['$description', ''] },
    category: 1,
    eventType: { $ifNull: ['$eventType', 'In-Person'] },
    city: 1,
    venue: { $ifNull: ['$venue', ''] },
    eventStartTime: 1,
    eventEndTime: { $ifNull: ['$eventEndTime', null] },
    budget: { $ifNull: ['$budget', null] },
    requiredServices: { $ifNull: ['$requiredServices', []] },
    tags: { $ifNull: ['$tags', []] },
    clientId: { $ifNull: ['$clientId', 'client-1'] },
    clientName: { $ifNull: ['$clientName', 'Client'] },
    status: 1,
    bookingCount: { $ifNull: ['$bookingCount', 0] },
    reassignmentCount: {
      $ifNull: ['$reassignmentCount', 0],
    },
    maxReassignmentCount: { $literal: MAX_REASSIGNMENTS },
    totalProposalCount: { $size: '$_proposalData' },
    currentlyBookedProfessional: isProfessional
      ? {
          $cond: [
            { $eq: ['$_currentlyBookedProposal.professionalId', viewer.id] },
            '$_currentlyBookedProposal.professionalName',
            {
              $cond: [
                { $ifNull: ['$_currentlyBookedProposal._id', false] },
                'Assigned professional',
                null,
              ],
            },
          ],
        }
      : {
          $ifNull: ['$_currentlyBookedProposal.professionalName', null],
        },
    currentlyBookedProfessionalId: isProfessional
      ? {
          $cond: [
            { $eq: ['$_currentlyBookedProposal.professionalId', viewer.id] },
            '$_currentlyBookedProposal.professionalId',
            null,
          ],
        }
      : {
          $ifNull: ['$_currentlyBookedProposal.professionalId', null],
        },
    currentlyBookedQuoteAmount: isProfessional
      ? {
          $cond: [
            { $eq: ['$_currentlyBookedProposal.professionalId', viewer.id] },
            '$_currentlyBookedProposal.quoteAmount',
            null,
          ],
        }
      : {
          $ifNull: ['$_currentlyBookedProposal.quoteAmount', null],
        },
    remainingActiveProposalCount: {
      $size: '$_remainingActiveProposals',
    },
    activeBooking: isProfessional
      ? {
          $cond: [
            { $eq: ['$_activeBooking.professionalId', viewer.id] },
            '$_activeBooking',
            null,
          ],
        }
      : { $ifNull: ['$_activeBooking', null] },
    pendingCancellationRequest: isProfessional
      ? {
          $cond: [
            {
              $or: [
                { $eq: ['$_activeBooking.professionalId', viewer.id] },
                { $eq: ['$_pendingCancellation.requestedBy', viewer.id] },
              ],
            },
            '$_pendingCancellation',
            null,
          ],
        }
      : { $ifNull: ['$_pendingCancellation', null] },
    createdAt: 1,
    updatedAt: 1,
  };

  if (isProfessional) {
    projectStage.myProposal = { $arrayElemAt: ['$_myProposals', 0] };
  }

  if (includeProposalDetails) {
    if (isProfessional) {
      projectStage.proposals = '$_myProposals';
      projectStage.remainingActiveProposals = {
        $filter: {
          input: '$_myProposals',
          as: 'proposal',
          cond: { $eq: ['$$proposal.status', 'ACTIVE'] },
        },
      };
      projectStage.bookings = {
        $filter: {
          input: '$_bookings',
          as: 'b',
          cond: { $eq: ['$$b.professionalId', viewer.id] },
        },
      };
      projectStage.cancellationRequests = {
        $filter: {
          input: '$_cancellationRequests',
          as: 'cr',
          cond: {
            $or: [
              { $eq: ['$$cr.requestedBy', viewer.id] },
              { $eq: ['$$cr.respondedBy', viewer.id] },
              { $eq: ['$$cr.bookingId', '$_activeBooking._id'] },
            ],
          },
        },
      };
    } else {
      projectStage.proposals = '$_proposalData';
      projectStage.remainingActiveProposals = '$_remainingActiveProposals';
      projectStage.bookings = '$_bookings';
      projectStage.cancellationRequests = '$_cancellationRequests';
    }
  }

  stages.push({ $project: projectStage });
  return stages;
}

function getRequirementMetadata() {
  return {
    categories: EVENT_CATEGORIES,
    eventTypes: EVENT_TYPES,
    cities: CITIES,
    services: SERVICES_CATALOG,
    tags: SKILLS_TAGS,
    budgetRanges: BUDGET_RANGES,
  };
}

async function createRequirement(payload, user) {
  if (!user || (user.role !== ROLES.CLIENT && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only clients or administrators can create event requirements.');
  }

  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  const category = typeof payload.category === 'string' ? payload.category.trim() : '';
  const eventType =
    typeof payload.eventType === 'string' && payload.eventType.trim()
      ? payload.eventType.trim()
      : 'In-Person';
  const city = typeof payload.city === 'string' ? payload.city.trim() : '';
  const venue = typeof payload.venue === 'string' ? payload.venue.trim() : '';
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const requiredServices = normalizeStringArray(payload.requiredServices);
  const tags = normalizeStringArray(payload.tags);

  if (!title) {
    throw createHttpError(400, 'Event title is required.');
  }
  if (!category) {
    throw createHttpError(400, 'Event category is required.');
  }
  if (!city) {
    throw createHttpError(400, 'Event city is required.');
  }

  const eventDate = new Date(payload.eventStartTime);
  if (Number.isNaN(eventDate.getTime())) {
    throw createHttpError(400, 'A valid eventStartTime is required.');
  }
  if (eventDate.getTime() <= Date.now()) {
    throw createHttpError(400, 'Event start time must be in the future.');
  }

  let eventEndDate = null;
  if (payload.eventEndTime) {
    eventEndDate = new Date(payload.eventEndTime);
    if (Number.isNaN(eventEndDate.getTime())) {
      throw createHttpError(400, 'Invalid eventEndTime.');
    }
    if (eventEndDate.getTime() <= eventDate.getTime()) {
      throw createHttpError(400, 'Event end time must be after the start time.');
    }
  }

  let budget = null;
  if (payload.budget !== undefined && payload.budget !== null && payload.budget !== '') {
    budget = Number(payload.budget);
    if (!Number.isFinite(budget) || budget <= 0) {
      throw createHttpError(400, 'Expected budget must be a positive amount.');
    }
  }

  const clientId =
    user.role === ROLES.ADMIN && typeof payload.clientId === 'string' && payload.clientId.trim()
      ? payload.clientId.trim()
      : user.id;
  const clientName =
    user.role === ROLES.ADMIN && typeof payload.clientName === 'string' && payload.clientName.trim()
      ? payload.clientName.trim()
      : user.name || clientId;

  const created = await Requirement.create({
    title,
    description,
    category,
    eventType,
    city,
    venue,
    eventStartTime: eventDate,
    eventEndTime: eventEndDate,
    budget,
    requiredServices,
    tags,
    clientId,
    clientName,
    status: 'OPEN',
    bookingCount: 0,
    reassignmentCount: 0,
  });

  return getRequirementById(created._id, user);
}

async function updateRequirement(requirementId, payload, user) {
  if (!user || (user.role !== ROLES.CLIENT && user.role !== ROLES.ADMIN)) {
    throw createHttpError(403, 'Only clients or administrators can edit event requirements.');
  }

  const requirement = await Requirement.findById(requirementId);
  if (!requirement) {
    throw createHttpError(404, 'Requirement not found.');
  }

  if (user.role === ROLES.CLIENT && requirement.clientId !== user.id) {
    throw createHttpError(403, 'You can only edit your own event requirements.');
  }

  if (user.role === ROLES.CLIENT && requirement.status !== 'OPEN') {
    throw createHttpError(409, 'Only OPEN event requirements without an active booking can be edited.');
  }

  if (typeof payload.title === 'string') {
    if (!payload.title.trim()) throw createHttpError(400, 'Event title cannot be empty.');
    requirement.title = payload.title.trim();
  }
  if (typeof payload.description === 'string') {
    requirement.description = payload.description.trim();
  }
  if (typeof payload.category === 'string') {
    if (!payload.category.trim()) throw createHttpError(400, 'Event category cannot be empty.');
    requirement.category = payload.category.trim();
  }
  if (typeof payload.eventType === 'string' && payload.eventType.trim()) {
    requirement.eventType = payload.eventType.trim();
  }
  if (typeof payload.city === 'string') {
    if (!payload.city.trim()) throw createHttpError(400, 'Event city cannot be empty.');
    requirement.city = payload.city.trim();
  }
  if (typeof payload.venue === 'string') {
    requirement.venue = payload.venue.trim();
  }
  if (payload.eventStartTime !== undefined) {
    const startDate = new Date(payload.eventStartTime);
    if (Number.isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
      throw createHttpError(400, 'Event start time must be a valid future date.');
    }
    requirement.eventStartTime = startDate;
  }
  if (payload.eventEndTime !== undefined) {
    if (!payload.eventEndTime) {
      requirement.eventEndTime = null;
    } else {
      const endDate = new Date(payload.eventEndTime);
      if (Number.isNaN(endDate.getTime()) || endDate.getTime() <= requirement.eventStartTime.getTime()) {
        throw createHttpError(400, 'Event end time must be after the start time.');
      }
      requirement.eventEndTime = endDate;
    }
  }
  if (payload.budget !== undefined) {
    if (payload.budget === null || payload.budget === '') {
      requirement.budget = null;
    } else {
      const budgetNum = Number(payload.budget);
      if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
        throw createHttpError(400, 'Expected budget must be a positive amount.');
      }
      requirement.budget = budgetNum;
    }
  }
  if (payload.requiredServices !== undefined) {
    requirement.requiredServices = normalizeStringArray(payload.requiredServices);
  }
  if (payload.tags !== undefined) {
    requirement.tags = normalizeStringArray(payload.tags);
  }

  await requirement.save();
  return getRequirementById(requirement._id, user);
}

async function getRequirements(filters = {}, user) {
  const match = {};
  for (const name of ['city', 'category', 'status']) {
    if (filters[name] !== undefined) {
      match[name] = filters[name];
    }
  }
  if (filters.tag) {
    match.tags = filters.tag;
  }

  let proProfile = null;
  let myRequirementIdSet = new Set();

  if (user && user.role === ROLES.CLIENT) {
    match.clientId = user.id;
  } else if (user && user.role === ROLES.ADMIN && filters.clientId) {
    match.clientId = filters.clientId;
  } else if (user && user.role === ROLES.PROFESSIONAL) {
    const [myProposalDocs, profileDoc] = await Promise.all([
      Proposal.find({ professionalId: user.id }).select('requirementId').lean(),
      ProfessionalProfile.findOne({ userId: user.id }).lean(),
    ]);
    proProfile = profileDoc;
    const myRequirementIds = myProposalDocs.map((doc) => doc.requirementId);
    myRequirementIdSet = new Set(myRequirementIds.map((id) => id.toString()));

    match.$or = [
      { status: 'OPEN' },
      ...(myRequirementIds.length > 0 ? [{ _id: { $in: myRequirementIds } }] : []),
    ];
  }

  const results = await Requirement.aggregate([
    { $match: match },
    { $sort: { eventStartTime: 1, _id: 1 } },
    proposalLookup(),
    ...bookingAndCancellationLookups(),
    ...requirementSummaryStages(false, user),
  ]);

  if (user && user.role === ROLES.PROFESSIONAL) {
    const filtered = [];
    for (const reqDoc of results) {
      const hasMyProposal = myRequirementIdSet.has(reqDoc._id.toString());
      const matchInfo = computeProfessionalMatch(reqDoc, proProfile);
      if (hasMyProposal || matchInfo.matched) {
        filtered.push({
          ...reqDoc,
          matchScore: matchInfo.score,
          matchedCriteria: matchInfo.matchedCriteria,
          isProfileMatch: matchInfo.matched,
        });
      }
    }
    return filtered;
  }

  return results;
}

async function assertCanViewRequirement(requirement, user) {
  if (!user || user.role === ROLES.ADMIN) {
    return;
  }

  if (user.role === ROLES.CLIENT) {
    if (requirement.clientId !== user.id) {
      throw createHttpError(403, 'You can only view your own event requirements.');
    }
    return;
  }

  if (user.role === ROLES.PROFESSIONAL) {
    const hasProposal = await Proposal.exists({
      requirementId: requirement._id,
      professionalId: user.id,
    });
    if (hasProposal) {
      return;
    }
    if (requirement.status !== 'OPEN') {
      throw createHttpError(403, 'This requirement is not available to your professional account.');
    }
    const proProfile = await ProfessionalProfile.findOne({ userId: user.id }).lean();
    if (proProfile) {
      const matchInfo = computeProfessionalMatch(requirement, proProfile);
      if (!matchInfo.matched) {
        throw createHttpError(
          403,
          'This event requirement does not match your professional service categories, skills, or locations.',
        );
      }
    }
    return;
  }

  throw createHttpError(403, 'Access denied.');
}

async function getRequirementById(requirementId, user) {
  const rawRequirement = await Requirement.findById(requirementId).lean();
  if (!rawRequirement) {
    return null;
  }

  await assertCanViewRequirement(rawRequirement, user);

  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    proposalLookup(),
    ...bookingAndCancellationLookups(),
    ...requirementSummaryStages(true, user),
  ]);

  if (!requirement) return null;

  if (user && user.role === ROLES.PROFESSIONAL) {
    const proProfile = await ProfessionalProfile.findOne({ userId: user.id }).lean();
    const matchInfo = computeProfessionalMatch(requirement, proProfile);
    requirement.matchScore = matchInfo.score;
    requirement.matchedCriteria = matchInfo.matchedCriteria;
    requirement.isProfileMatch = matchInfo.matched;
  }

  return requirement;
}

async function getProposalsByRequirementId(requirementId, status, user) {
  const rawRequirement = await Requirement.findById(requirementId).lean();
  if (!rawRequirement) {
    return null;
  }

  await assertCanViewRequirement(rawRequirement, user);

  const professionalFilter =
    user && user.role === ROLES.PROFESSIONAL ? user.id : undefined;

  const [requirement] = await Requirement.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(requirementId) } },
    proposalLookup(status, professionalFilter),
    { $project: { _id: 1, proposals: '$_proposalData' } },
  ]);

  return requirement ? requirement.proposals : null;
}

module.exports = {
  assertCanViewRequirement,
  computeProfessionalMatch,
  createRequirement,
  getProposalsByRequirementId,
  getRequirementById,
  getRequirementMetadata,
  getRequirements,
  updateRequirement,
};
