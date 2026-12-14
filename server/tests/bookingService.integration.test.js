const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
require('dotenv').config();
const mongoose = require('mongoose');
const AdminAuditLog = require('../src/models/AdminAuditLog');
const Booking = require('../src/models/Booking');
const BookingHistory = require('../src/models/BookingHistory');
const CancellationRequest = require('../src/models/CancellationRequest');
const ProfessionalProfile = require('../src/models/ProfessionalProfile');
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

async function createRequirement({
  title,
  status,
  eventStartTime,
  clientId = 'client-test',
  clientName = 'Test Client',
  proposalSpecs,
}) {
  const requirement = await Requirement.create({
    title,
    category: 'Corporate Conference',
    city: 'Pune',
    eventStartTime,
    clientId,
    clientName,
    status,
    bookingCount: status === 'BOOKED' ? 1 : 0,
  });
  const proposals = await Proposal.create(
    proposalSpecs.map((proposal) => ({
      ...proposal,
      requirementId: requirement._id,
    })),
  );
  requirement.proposals = proposals.map(({ _id }) => _id);
  await requirement.save();

  let booking = null;
  const bookedProp = proposals.find((p) => p.status === 'BOOKED');
  if (bookedProp) {
    booking = await Booking.create({
      requirementId: requirement._id,
      proposalId: bookedProp._id,
      clientId,
      clientName,
      professionalId: bookedProp.professionalId || bookedProp.professionalName,
      professionalName: bookedProp.professionalName,
      quoteAmount: bookedProp.quoteAmount,
      status: 'BOOKED',
      reassignmentNumber: 0,
    });
    await new BookingHistory({
      requirementId: requirement._id,
      proposalId: bookedProp._id,
      professionalId: bookedProp.professionalId,
      professionalName: bookedProp.professionalName,
      quoteAmount: bookedProp.quoteAmount,
      action: 'BOOKED',
      bookingType: 'INITIAL',
      performedBy: 'seed',
    }).save();
  }

  return { requirement, proposals, booking };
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
  await Promise.all([
    Requirement.init(),
    Proposal.init(),
    Booking.init(),
    CancellationRequest.init(),
    BookingHistory.init(),
    AdminAuditLog.init(),
    ProfessionalProfile.init(),
  ]);

  await ProfessionalProfile.create({
    userId: 'pro-unavailable',
    serviceCategories: ['Corporate Conference'],
    serviceLocations: ['Pune'],
    availability: 'UNAVAILABLE',
  });

  fixtures = {
    lifecycle: await createRequirement({
      title: 'Lifecycle',
      status: 'BOOKED',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalId: 'pro-orig', professionalName: 'Original professional', quoteAmount: 10000, status: 'BOOKED' },
        { professionalId: 'pro-rep-1', professionalName: 'First replacement', quoteAmount: 11000, status: 'ACTIVE' },
        { professionalId: 'pro-rep-2', professionalName: 'Second replacement', quoteAmount: 12000, status: 'ACTIVE' },
        { professionalId: 'pro-rep-3', professionalName: 'Third replacement', quoteAmount: 13000, status: 'ACTIVE' },
        { professionalId: 'pro-unavailable', professionalName: 'Unavailable professional', quoteAmount: 14000, status: 'ACTIVE' },
      ],
    }),
    alreadyBooked: await createRequirement({
      title: 'Already booked',
      status: 'BOOKED',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalId: 'pro-other-1', professionalName: 'Other professional', quoteAmount: 20000, status: 'BOOKED' },
        { professionalId: 'pro-other-2', professionalName: 'Other active proposal', quoteAmount: 21000, status: 'ACTIVE' },
      ],
    }),
    urgentBooked: await createRequirement({
      title: 'Urgent cancellation',
      status: 'BOOKED',
      eventStartTime: futureDate(23),
      proposalSpecs: [
        { professionalId: 'pro-urgent-1', professionalName: 'Urgent professional', quoteAmount: 30000, status: 'BOOKED' },
      ],
    }),
    urgentOpen: await createRequirement({
      title: 'Urgent reassignment',
      status: 'OPEN',
      eventStartTime: futureDate(23),
      proposalSpecs: [
        { professionalId: 'pro-urgent-2', professionalName: 'Urgent active professional', quoteAmount: 31000, status: 'ACTIVE' },
      ],
    }),
    concurrent: await createRequirement({
      title: 'Concurrent reassignment',
      status: 'OPEN',
      eventStartTime: futureDate(24 * 5),
      proposalSpecs: [
        { professionalId: 'pro-conc-1', professionalName: 'Concurrent option one', quoteAmount: 40000, status: 'ACTIVE' },
        { professionalId: 'pro-conc-2', professionalName: 'Concurrent option two', quoteAmount: 41000, status: 'ACTIVE' },
      ],
    }),
  };
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('two-party cancellation, replacement lineage, guardrails, cutoff, limits, and concurrency', async () => {
  const adminActor = { id: 'integration-admin', role: 'ADMIN', name: 'Admin' };
  const clientActor = { id: 'client-test', role: 'CLIENT', name: 'Test Client' };
  const origProActor = { id: 'pro-orig', role: 'PROFESSIONAL', name: 'Original professional' };
  const rep1ProActor = { id: 'pro-rep-1', role: 'PROFESSIONAL', name: 'First replacement' };
  const rep2ProActor = { id: 'pro-rep-2', role: 'PROFESSIONAL', name: 'Second replacement' };

  const { requirement, proposals, booking: initialBooking } = fixtures.lifecycle;
  const requirementDetails = await requirementService.getRequirementById(requirement._id, adminActor);
  assert.equal(requirementDetails.reassignmentCount, 0);
  assert.equal(requirementDetails.maxReassignmentCount, 2);

  // Blank reason rejected
  await expectStatus(
    bookingService.requestCancellation(initialBooking._id, { reason: '   ' }, clientActor),
    400,
  );

  // Client requests cancellation -> booking stays BOOKED while PENDING
  const pendingReq = await bookingService.requestCancellation(
    initialBooking._id,
    { reason: 'Scope adjusted', explanation: 'Moving dates' },
    clientActor,
  );
  assert.equal(pendingReq.cancellationRequest.status, 'PENDING');
  const bookingWhilePending = await Booking.findById(initialBooking._id).lean();
  assert.equal(bookingWhilePending.status, 'BOOKED');

  // Duplicate pending request blocked (409)
  await expectStatus(
    bookingService.requestCancellation(initialBooking._id, { reason: 'Second request' }, origProActor),
    409,
  );

  // Client cannot respond to own request (403)
  await expectStatus(
    bookingService.respondToCancellationRequest(
      pendingReq.cancellationRequest._id,
      { decision: 'ACCEPT' },
      clientActor,
    ),
    403,
  );

  // Original pro rejects -> stays BOOKED
  const rejected = await bookingService.respondToCancellationRequest(
    pendingReq.cancellationRequest._id,
    { decision: 'REJECT', responseReason: 'Already mobilized crew' },
    origProActor,
  );
  assert.equal(rejected.cancellationRequest.status, 'REJECTED');
  assert.equal((await Booking.findById(initialBooking._id).lean()).status, 'BOOKED');

  // Pro initiates new cancellation request, client accepts -> booking becomes CANCELLED
  const proCancelReq = await bookingService.requestCancellation(
    initialBooking._id,
    { reason: 'Professional schedule conflict' },
    origProActor,
  );
  const accepted = await bookingService.respondToCancellationRequest(
    proCancelReq.cancellationRequest._id,
    { decision: 'ACCEPT', responseReason: 'Approved release' },
    clientActor,
  );
  assert.equal(accepted.booking.status, 'CANCELLED');
  assert.equal(accepted.proposal.status, 'CANCELLED');
  assert.equal(accepted.requirementStatus, 'OPEN');

  // Cannot cancel already cancelled booking (409)
  await expectStatus(
    bookingService.requestCancellation(initialBooking._id, { reason: 'Cancel again' }, clientActor),
    409,
  );

  // Unavailable professional cannot be selected (409)
  await expectStatus(
    bookingService.reassignBooking(requirement._id, proposals[4]._id, clientActor, {
      requirePriorBooking: true,
    }),
    409,
  );

  // Previously cancelled professional cannot be re-selected (409)
  await expectStatus(
    bookingService.reassignBooking(requirement._id, proposals[0]._id, clientActor, {
      requirePriorBooking: true,
    }),
    409,
  );

  // Proposal from another requirement cannot be selected (409)
  await expectStatus(
    bookingService.reassignBooking(
      requirement._id,
      fixtures.alreadyBooked.proposals[1]._id,
      clientActor,
      { requirePriorBooking: true },
    ),
    409,
  );

  // First replacement creates linked Booking #2
  const firstReassignment = await bookingService.reassignBooking(
    requirement._id,
    proposals[1]._id,
    clientActor,
    { requirePriorBooking: true },
  );
  assert.equal(firstReassignment.reassignmentCount, 1);
  assert.equal(firstReassignment.proposal.status, 'BOOKED');
  assert.equal(firstReassignment.booking.previousBookingId.toString(), initialBooking._id.toString());
  assert.equal(firstReassignment.booking.reassignmentNumber, 1);

  // Cancel first replacement via pro request + client accept
  const req2 = await bookingService.requestCancellation(
    firstReassignment.booking._id,
    { reason: 'Second booking cancelled' },
    rep1ProActor,
  );
  await bookingService.respondToCancellationRequest(
    req2.cancellationRequest._id,
    { decision: 'ACCEPT' },
    clientActor,
  );

  // Second replacement
  const secondReassignment = await bookingService.reassignBooking(
    requirement._id,
    proposals[2]._id,
    clientActor,
    { requirePriorBooking: true },
  );
  assert.equal(secondReassignment.reassignmentCount, 2);
  assert.equal(
    secondReassignment.booking.previousBookingId.toString(),
    firstReassignment.booking._id.toString(),
  );

  // Cancel second replacement
  const req3 = await bookingService.requestCancellation(
    secondReassignment.booking._id,
    { reason: 'Third booking cancelled' },
    rep2ProActor,
  );
  await bookingService.respondToCancellationRequest(
    req3.cancellationRequest._id,
    { decision: 'ACCEPT' },
    clientActor,
  );

  // Third reassignment by client blocked (max 2)
  await expectStatus(
    bookingService.reassignBooking(requirement._id, proposals[3]._id, clientActor, {
      requirePriorBooking: true,
    }),
    409,
  );

  // 24h cutoff blocks client-initiated cancellation request & reassignment
  await expectStatus(
    bookingService.requestCancellation(
      fixtures.urgentBooked.booking._id,
      { reason: 'Too late' },
      clientActor,
    ),
    409,
  );
  await expectStatus(
    bookingService.reassignBooking(
      fixtures.urgentOpen.requirement._id,
      fixtures.urgentOpen.proposals[0]._id,
      clientActor,
    ),
    409,
  );

  // Concurrent reassignment: only 1 succeeds
  const concurrentResults = await Promise.allSettled(
    fixtures.concurrent.proposals.map((proposal) =>
      bookingService.reassignBooking(
        fixtures.concurrent.requirement._id,
        proposal._id,
        clientActor,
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

  // DB unique index prevents duplicate BOOKED proposals
  await assert.rejects(
    Proposal.create({
      requirementId: fixtures.concurrent.requirement._id,
      professionalId: 'dup-pro',
      professionalName: 'Duplicate booked proposal',
      quoteAmount: 42000,
      status: 'BOOKED',
    }),
    (error) => error.code === 11000,
  );

  // Verify immutable Booking lineage preserved (3 Booking docs for lifecycle requirement)
  const lifecycleBookings = await Booking.find({ requirementId: requirement._id })
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  assert.equal(lifecycleBookings.length, 3);
  assert.deepEqual(
    lifecycleBookings.map((b) => ({ status: b.status, reassignmentNumber: b.reassignmentNumber })),
    [
      { status: 'CANCELLED', reassignmentNumber: 0 },
      { status: 'CANCELLED', reassignmentNumber: 1 },
      { status: 'CANCELLED', reassignmentNumber: 2 },
    ],
  );

  // Verify BookingHistory append-only protection
  const auditTrail = await bookingHistoryService.getByRequirementId(requirement._id, adminActor);
  assert.deepEqual(
    auditTrail.map((entry) => entry.action),
    ['BOOKED', 'CANCELLED', 'BOOKED', 'CANCELLED', 'BOOKED', 'CANCELLED'],
  );

  const originalHistory = await BookingHistory.findOne({
    requirementId: requirement._id,
    action: 'BOOKED',
  });
  originalHistory.professionalName = 'Attempted history overwrite';
  await assert.rejects(originalHistory.save(), /append-only/);
});
