const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
require('dotenv').config();
const mongoose = require('mongoose');
const BookingHistory = require('../src/models/BookingHistory');
const Proposal = require('../src/models/Proposal');
const Requirement = require('../src/models/Requirement');
const bookingService = require('../src/services/bookingService');
const bookingHistoryService = require('../src/services/bookingHistoryService');
const requirementService = require('../src/services/requirementService');

const expectedTestDatabase = 'event_booking_management_phase3_test';
let fixtures;

function futureDate(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function createRequirement({ title, status, eventStartTime, proposalSpecs }) {
  const requirement = await Requirement.create({
    title,
    category: 'Integration test',
    city: 'Pune',
    eventStartTime,
    status,
  });
  const proposals = await Proposal.create(
    proposalSpecs.map((proposal) => ({
      ...proposal,
      requirementId: requirement._id,
    })),
  );
  requirement.proposals = proposals.map(({ _id }) => _id);
  await requirement.save();

  return { requirement, proposals };
}

async function addInitialHistory(requirement, proposal) {
  await new BookingHistory({
    requirementId: requirement._id,
    proposalId: proposal._id,
    professionalName: proposal.professionalName,
    quoteAmount: proposal.quoteAmount,
    action: 'BOOKED',
    performedBy: 'seed',
  }).save();
}

async function expectStatus(operation, expectedStatus) {
  await assert.rejects(operation, (error) => error.statusCode === expectedStatus);
}

before(async () => {
  const uri = process.env.TEST_MONGODB_URI;
  assert.ok(uri, 'Set TEST_MONGODB_URI to an isolated local replica-set test database.');

  const parsedUri = new URL(uri);
  assert.ok(
    ['127.0.0.1', 'localhost', '::1'].includes(parsedUri.hostname),
    'Integration tests are restricted to a local MongoDB instance.',
  );
  assert.equal(
    parsedUri.pathname.slice(1),
    expectedTestDatabase,
    `Integration tests may only use the ${expectedTestDatabase} database.`,
  );

  await mongoose.connect(uri);
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  assert.ok(hello.setName, 'MongoDB must run as a replica set for transaction tests.');

  await mongoose.connection.dropDatabase();
  await Promise.all([Requirement.init(), Proposal.init(), BookingHistory.init()]);

  fixtures = {
    lifecycle: await createRequirement({
      title: 'Lifecycle',
      status: 'BOOKED',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalName: 'Original professional', quoteAmount: 10000, status: 'BOOKED' },
        { professionalName: 'First replacement', quoteAmount: 11000, status: 'ACTIVE' },
        { professionalName: 'Second replacement', quoteAmount: 12000, status: 'ACTIVE' },
        { professionalName: 'Third replacement', quoteAmount: 13000, status: 'ACTIVE' },
      ],
    }),
    alreadyBooked: await createRequirement({
      title: 'Already booked',
      status: 'BOOKED',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalName: 'Other professional', quoteAmount: 20000, status: 'BOOKED' },
        { professionalName: 'Other active proposal', quoteAmount: 21000, status: 'ACTIVE' },
      ],
    }),
    urgentBooked: await createRequirement({
      title: 'Urgent cancellation',
      status: 'BOOKED',
      eventStartTime: futureDate(23),
      proposalSpecs: [
        { professionalName: 'Urgent professional', quoteAmount: 30000, status: 'BOOKED' },
      ],
    }),
    urgentOpen: await createRequirement({
      title: 'Urgent reassignment',
      status: 'OPEN',
      eventStartTime: futureDate(23),
      proposalSpecs: [
        { professionalName: 'Urgent active professional', quoteAmount: 31000, status: 'ACTIVE' },
      ],
    }),
    concurrent: await createRequirement({
      title: 'Concurrent reassignment',
      status: 'OPEN',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalName: 'Concurrent option one', quoteAmount: 40000, status: 'ACTIVE' },
        { professionalName: 'Concurrent option two', quoteAmount: 41000, status: 'ACTIVE' },
      ],
    }),
  };

  await Promise.all([
    addInitialHistory(fixtures.lifecycle.requirement, fixtures.lifecycle.proposals[0]),
    addInitialHistory(fixtures.alreadyBooked.requirement, fixtures.alreadyBooked.proposals[0]),
    addInitialHistory(fixtures.urgentBooked.requirement, fixtures.urgentBooked.proposals[0]),
  ]);
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('cancellation and reassignment enforce lifecycle, cutoff, limits, and concurrency', async () => {
  const actor = { id: 'integration-admin', role: 'ADMIN' };
  const { requirement, proposals } = fixtures.lifecycle;
  const requirementDetails = await requirementService.getRequirementById(requirement._id);
  assert.equal(requirementDetails.reassignmentCount, 0);
  assert.equal(requirementDetails.maxReassignmentCount, 2);

  await expectStatus(
    bookingService.cancelBooking(requirement._id, '   ', actor),
    400,
  );
  const cancelled = await bookingService.cancelBooking(
    requirement._id,
    'Professional is unavailable',
    actor,
  );
  assert.equal(cancelled.proposal.status, 'CANCELLED');
  assert.equal(cancelled.history.professionalName, 'Original professional');
  assert.equal(cancelled.history.quoteAmount, 10000);
  assert.equal(cancelled.history.performedBy, actor.id);
  await expectStatus(
    bookingService.cancelBooking(requirement._id, 'Cancel again', actor),
    409,
  );

  const firstReassignment = await bookingService.reassignBooking(
    requirement._id,
    proposals[1]._id,
    actor,
  );
  assert.equal(firstReassignment.reassignmentCount, 1);
  assert.equal(firstReassignment.proposal.status, 'BOOKED');
  assert.equal(firstReassignment.history.action, 'BOOKED');
  assert.equal(firstReassignment.history.quoteAmount, 11000);
  assert.equal(firstReassignment.history.performedBy, actor.id);

  await bookingService.cancelBooking(requirement._id, 'Second booking cancelled', actor);
  await expectStatus(
    bookingService.reassignBooking(requirement._id, proposals[0]._id, actor),
    409,
  );
  await expectStatus(
    bookingService.reassignBooking(
      requirement._id,
      fixtures.alreadyBooked.proposals[1]._id,
      actor,
    ),
    409,
  );

  const secondReassignment = await bookingService.reassignBooking(
    requirement._id,
    proposals[2]._id,
    actor,
  );
  assert.equal(secondReassignment.reassignmentCount, 2);
  await bookingService.cancelBooking(requirement._id, 'Third booking cancelled', actor);
  await expectStatus(
    bookingService.reassignBooking(requirement._id, proposals[3]._id, actor),
    409,
  );

  await expectStatus(
    bookingService.reassignBooking(
      fixtures.alreadyBooked.requirement._id,
      fixtures.alreadyBooked.proposals[1]._id,
      actor,
    ),
    409,
  );
  await expectStatus(
    bookingService.cancelBooking(fixtures.urgentBooked.requirement._id, 'Too late', actor),
    409,
  );
  await expectStatus(
    bookingService.reassignBooking(
      fixtures.urgentOpen.requirement._id,
      fixtures.urgentOpen.proposals[0]._id,
      actor,
    ),
    409,
  );

  const concurrentResults = await Promise.allSettled(
    fixtures.concurrent.proposals.map((proposal) =>
      bookingService.reassignBooking(
        fixtures.concurrent.requirement._id,
        proposal._id,
        actor,
      ),
    ),
  );
  assert.equal(concurrentResults.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(
    concurrentResults.filter(
      (result) => result.status === 'rejected' && result.reason.statusCode === 409,
    ).length,
    1,
  );

  const concurrentBookedProposal = await Proposal.findOne({
    requirementId: fixtures.concurrent.requirement._id,
    status: 'BOOKED',
  }).lean();
  await assert.rejects(
    Proposal.create({
      requirementId: fixtures.concurrent.requirement._id,
      professionalName: 'Duplicate booked proposal',
      quoteAmount: 42000,
      status: 'BOOKED',
    }),
    (error) => error.code === 11000,
  );
  assert.ok(concurrentBookedProposal);

  const finalRequirement = await Requirement.findById(requirement._id).lean();
  const finalProposals = await Proposal.find({ requirementId: requirement._id }).lean();
  const history = await BookingHistory.find({ requirementId: requirement._id })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  assert.equal(finalRequirement.status, 'OPEN');
  assert.equal(finalRequirement.reassignmentCount, 2);
  assert.equal(finalProposals.filter((proposal) => proposal.status === 'BOOKED').length, 0);
  assert.deepEqual(
    history.map(({ action, professionalName, quoteAmount }) => ({
      action,
      professionalName,
      quoteAmount,
    })),
    [
      { action: 'BOOKED', professionalName: 'Original professional', quoteAmount: 10000 },
      { action: 'CANCELLED', professionalName: 'Original professional', quoteAmount: 10000 },
      { action: 'BOOKED', professionalName: 'First replacement', quoteAmount: 11000 },
      { action: 'CANCELLED', professionalName: 'First replacement', quoteAmount: 11000 },
      { action: 'BOOKED', professionalName: 'Second replacement', quoteAmount: 12000 },
      { action: 'CANCELLED', professionalName: 'Second replacement', quoteAmount: 12000 },
    ],
  );
  const auditTrail = await bookingHistoryService.getByRequirementId(requirement._id);
  assert.deepEqual(
    auditTrail.map((entry) => entry.action),
    ['BOOKED', 'CANCELLED', 'BOOKED', 'CANCELLED', 'BOOKED', 'CANCELLED'],
  );
  assert.equal(auditTrail[0].quoteAmount, 10000);

  const originalHistory = await BookingHistory.findOne({
    requirementId: requirement._id,
    action: 'BOOKED',
  });
  originalHistory.professionalName = 'Attempted history overwrite';
  await assert.rejects(originalHistory.save(), /append-only/);
});
