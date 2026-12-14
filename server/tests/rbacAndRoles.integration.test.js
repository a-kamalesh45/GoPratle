const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
require('dotenv').config();
const mongoose = require('mongoose');
const app = require('../src/app');
const AdminAuditLog = require('../src/models/AdminAuditLog');
const Booking = require('../src/models/Booking');
const BookingHistory = require('../src/models/BookingHistory');
const CancellationRequest = require('../src/models/CancellationRequest');
const CancellationReview = require('../src/models/CancellationReview');
const Dispute = require('../src/models/Dispute');
const ProfessionalProfile = require('../src/models/ProfessionalProfile');
const Proposal = require('../src/models/Proposal');
const Requirement = require('../src/models/Requirement');
const User = require('../src/models/User');
const { hashPassword } = require('../src/utils/password');

const expectedTestDatabase = 'event_booking_management_phase3_test';
let server;
let baseUrl;
let tokens = {};

function futureIso(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await res.json();
  return { status: res.status, payload };
}

async function loginAs(email, password) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return res.payload.data.token;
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
    User.init(),
    ProfessionalProfile.init(),
    Requirement.init(),
    Proposal.init(),
    Booking.init(),
    CancellationRequest.init(),
    BookingHistory.init(),
    Dispute.init(),
    CancellationReview.init(),
    AdminAuditLog.init(),
  ]);

  const pw = 'TestPass@2026';
  await User.create([
    {
      userId: 'admin-1',
      name: 'Operations Admin',
      email: 'admin@test.gather',
      role: 'ADMIN',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'client-1',
      name: 'Aarav Patel',
      email: 'aarav@test.gather',
      role: 'CLIENT',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'client-2',
      name: 'Neha Gupta',
      email: 'neha@test.gather',
      role: 'CLIENT',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'pro-1',
      name: 'Ananya Rao',
      email: 'ananya@test.gather',
      role: 'PROFESSIONAL',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'pro-2',
      name: 'Vikram Mehta',
      email: 'vikram@test.gather',
      role: 'PROFESSIONAL',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'pro-3',
      name: 'Ritika Sharma',
      email: 'ritika@test.gather',
      role: 'PROFESSIONAL',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'pro-4',
      name: 'Sana Fernandes',
      email: 'sana@test.gather',
      role: 'PROFESSIONAL',
      passwordHash: hashPassword(pw),
    },
    {
      userId: 'pro-jaipur-only',
      name: 'Jaipur Specialist',
      email: 'jaipur@test.gather',
      role: 'PROFESSIONAL',
      passwordHash: hashPassword(pw),
    },
  ]);

  await ProfessionalProfile.create([
    {
      userId: 'pro-1',
      serviceCategories: ['Corporate Conference', 'Meetup'],
      skills: ['LED Wall', 'Keynote Production'],
      serviceLocations: ['Bengaluru', 'Pune'],
      availability: 'AVAILABLE',
    },
    {
      userId: 'pro-2',
      serviceCategories: ['Corporate Conference', 'Meetup'],
      skills: ['Audio & AV Engineering'],
      serviceLocations: ['Bengaluru', 'Pune'],
      availability: 'AVAILABLE',
    },
    {
      userId: 'pro-3',
      serviceCategories: ['Corporate Conference'],
      skills: ['Stage & Lighting Design'],
      serviceLocations: ['Bengaluru'],
      availability: 'AVAILABLE',
    },
    {
      userId: 'pro-4',
      serviceCategories: ['Corporate Conference'],
      skills: ['Live Streaming & Broadcast'],
      serviceLocations: ['Bengaluru'],
      availability: 'AVAILABLE',
    },
    {
      userId: 'pro-jaipur-only',
      serviceCategories: ['Wedding'],
      skills: ['Mandap & Floral'],
      serviceLocations: ['Jaipur'],
      availability: 'AVAILABLE',
    },
  ]);

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });

  tokens = {
    admin: await loginAs('admin@test.gather', pw),
    client1: await loginAs('aarav@test.gather', pw),
    client2: await loginAs('neha@test.gather', pw),
    pro1: await loginAs('ananya@test.gather', pw),
    pro2: await loginAs('vikram@test.gather', pw),
    pro3: await loginAs('ritika@test.gather', pw),
    pro4: await loginAs('sana@test.gather', pw),
    proJaipur: await loginAs('jaipur@test.gather', pw),
  };
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test('enforces JWT auth, matching discovery, two-party cancellation, overrides, analytics, and audit logs', async () => {
  // 1. Auth & spoofing checks
  assert.equal((await api('/api/requirements')).status, 401);
  assert.equal((await api('/api/requirements', { token: 'forged.jwt.token' })).status, 401);
  assert.equal(
    (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'aarav@test.gather', password: 'wrong' },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Spoof Admin',
          email: 'spoof@test.gather',
          password: 'Password123',
          role: 'ADMIN',
        },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await api('/api/admin/audit-logs', {
        token: tokens.client1,
        headers: { 'x-role': 'ADMIN' },
      })
    ).status,
    403,
  );

  // 2. PROFESSIONAL cannot create requirements
  const proCreateReq = await api('/api/requirements', {
    method: 'POST',
    token: tokens.pro1,
    body: {
      title: 'Unauthorized Event',
      category: 'Wedding',
      city: 'Delhi',
      eventStartTime: futureIso(72),
    },
  });
  assert.equal(proCreateReq.status, 403);

  // 3. CLIENT creates and edits an event requirement
  const pastReq = await api('/api/requirements', {
    method: 'POST',
    token: tokens.client1,
    body: {
      title: 'Past Event',
      category: 'Corporate Conference',
      city: 'Bengaluru',
      eventStartTime: futureIso(-2),
    },
  });
  assert.equal(pastReq.status, 400);

  const createReqRes = await api('/api/requirements', {
    method: 'POST',
    token: tokens.client1,
    body: {
      title: 'Tech Gala 2027',
      description: 'Stage lighting and sound production',
      category: 'Corporate Conference',
      eventType: 'Multi-Day Summit',
      city: 'Bengaluru',
      venue: 'Taj West End',
      budget: 200000,
      requiredServices: ['Stage & Lighting Design', 'Audio & AV Engineering'],
      tags: ['LED Wall', 'Keynote Production'],
      eventStartTime: futureIso(120),
      eventEndTime: futureIso(144),
    },
  });
  assert.equal(createReqRes.status, 201);
  const reqId = createReqRes.payload.data._id;

  const editReqRes = await api(`/api/requirements/${reqId}`, {
    method: 'PATCH',
    token: tokens.client1,
    body: { budget: 220000 },
  });
  assert.equal(editReqRes.status, 200);
  assert.equal(editReqRes.payload.data.budget, 220000);

  // Other client cannot view or edit
  assert.equal((await api(`/api/requirements/${reqId}`, { token: tokens.client2 })).status, 403);

  // 4. Tag & location matching filters out non-matching Jaipur-only professional
  const pro1List = await api('/api/requirements', { token: tokens.pro1 });
  assert.equal(pro1List.status, 200);
  assert.ok(pro1List.payload.data.some((r) => r._id === reqId));

  const jaipurList = await api('/api/requirements', { token: tokens.proJaipur });
  assert.equal(jaipurList.status, 200);
  assert.equal(jaipurList.payload.data.some((r) => r._id === reqId), false);

  // Non-matching pro cannot submit proposal (403)
  const jaipurSubmit = await api(`/api/requirements/${reqId}/proposals`, {
    method: 'POST',
    token: tokens.proJaipur,
    body: { quoteAmount: 90000 },
  });
  assert.equal(jaipurSubmit.status, 403);

  // Matching pros submit proposals + pro1 edits ACTIVE proposal
  const pro1Prop = await api(`/api/requirements/${reqId}/proposals`, {
    method: 'POST',
    token: tokens.pro1,
    body: {
      quoteAmount: 100000,
      description: 'Pro 1 full package',
      services: ['Stage & Lighting Design'],
      availability: 'Confirmed available',
    },
  });
  assert.equal(pro1Prop.status, 201);
  const prop1Id = pro1Prop.payload.data._id;

  const pro1Edit = await api(`/api/proposals/${prop1Id}`, {
    method: 'PATCH',
    token: tokens.pro1,
    body: { quoteAmount: 105000 },
  });
  assert.equal(pro1Edit.status, 200);
  assert.equal(pro1Edit.payload.data.quoteAmount, 105000);

  // Duplicate proposal rejected
  assert.equal(
    (
      await api(`/api/requirements/${reqId}/proposals`, {
        method: 'POST',
        token: tokens.pro1,
        body: { quoteAmount: 95000 },
      })
    ).status,
    409,
  );

  const pro2Prop = await api(`/api/requirements/${reqId}/proposals`, {
    method: 'POST',
    token: tokens.pro2,
    body: { quoteAmount: 110000, description: 'Pro 2 package' },
  });
  const prop2Id = pro2Prop.payload.data._id;

  const pro3Prop = await api(`/api/requirements/${reqId}/proposals`, {
    method: 'POST',
    token: tokens.pro3,
    body: { quoteAmount: 120000 },
  });
  const prop3Id = pro3Prop.payload.data._id;

  const pro4Prop = await api(`/api/requirements/${reqId}/proposals`, {
    method: 'POST',
    token: tokens.pro4,
    body: { quoteAmount: 130000 },
  });
  const prop4Id = pro4Prop.payload.data._id;

  // Pro1 cannot inspect Pro2's proposal
  assert.equal((await api(`/api/proposals/${prop2Id}`, { token: tokens.pro1 })).status, 403);

  // 5. Initial booking creates Booking document
  const initialBook = await api(`/api/requirements/${reqId}/book`, {
    method: 'POST',
    token: tokens.client1,
    body: { proposalId: prop1Id },
  });
  assert.equal(initialBook.status, 200);
  const booking1Id = initialBook.payload.data.booking._id;
  assert.equal(initialBook.payload.data.booking.status, 'BOOKED');
  assert.equal(initialBook.payload.data.reassignmentCount, 0);

  // 6. Two-party cancellation request workflow
  const cancelReqRes = await api(`/api/bookings/${booking1Id}/cancellation-requests`, {
    method: 'POST',
    token: tokens.pro1,
    body: { reason: 'Equipment transport conflict', explanation: 'Releasing early' },
  });
  assert.equal(cancelReqRes.status, 201);
  const cancelReqId = cancelReqRes.payload.data.cancellationRequest._id;

  // Booking remains BOOKED while request is PENDING
  const bookingMidCheck = await api(`/api/bookings/${booking1Id}`, { token: tokens.client1 });
  assert.equal(bookingMidCheck.payload.data.status, 'BOOKED');

  // Pro2 cannot respond (403)
  assert.equal(
    (
      await api(`/api/cancellation-requests/${cancelReqId}/respond`, {
        method: 'POST',
        token: tokens.pro2,
        body: { decision: 'ACCEPT' },
      })
    ).status,
    403,
  );

  // Client1 accepts cancellation -> booking becomes CANCELLED & requirement becomes OPEN
  const acceptRes = await api(`/api/cancellation-requests/${cancelReqId}/respond`, {
    method: 'POST',
    token: tokens.client1,
    body: { decision: 'ACCEPT', responseReason: 'Approved release' },
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.payload.data.booking.status, 'CANCELLED');
  assert.equal(acceptRes.payload.data.requirementStatus, 'OPEN');

  // Cannot re-select cancelled pro1 (409)
  assert.equal(
    (
      await api(`/api/requirements/${reqId}/reassign`, {
        method: 'POST',
        token: tokens.client1,
        body: { proposalId: prop1Id },
      })
    ).status,
    409,
  );

  // Replacement #1 -> pro2
  const reassign1 = await api(`/api/requirements/${reqId}/reassign`, {
    method: 'POST',
    token: tokens.client1,
    body: { proposalId: prop2Id },
  });
  assert.equal(reassign1.status, 200);
  assert.equal(reassign1.payload.data.reassignmentCount, 1);
  assert.equal(reassign1.payload.data.booking.previousBookingId, booking1Id);

  // Admin override cancel + override reassign + analytics + user status
  const adminOverrideCancel = await api(
    `/api/admin/requirements/${reqId}/override-cancel`,
    {
      method: 'POST',
      token: tokens.admin,
      body: { reason: 'Admin resolving operational conflict' },
    },
  );
  assert.equal(adminOverrideCancel.status, 200);
  assert.equal(adminOverrideCancel.payload.data.requirementStatus, 'OPEN');

  const reassign2 = await api(`/api/requirements/${reqId}/reassign`, {
    method: 'POST',
    token: tokens.client1,
    body: { proposalId: prop3Id },
  });
  assert.equal(reassign2.status, 200);
  assert.equal(reassign2.payload.data.reassignmentCount, 2);

  // Admin override direct swap to prop4 (beyond 2 reassignment cap)
  const adminSwap = await api(`/api/admin/requirements/${reqId}/override-reassign`, {
    method: 'POST',
    token: tokens.admin,
    body: { proposalId: prop4Id, reason: 'Emergency backup crew assignment' },
  });
  assert.equal(adminSwap.status, 200);
  assert.equal(adminSwap.payload.data.replacedProposal.status, 'REPLACED');
  assert.equal(adminSwap.payload.data.proposal.status, 'BOOKED');
  assert.equal(adminSwap.payload.data.reassignmentCount, 3);

  // Admin analytics & user management
  const analyticsRes = await api('/api/admin/analytics', { token: tokens.admin });
  assert.equal(analyticsRes.status, 200);
  assert.ok(analyticsRes.payload.data.summary.totalClients >= 2);
  assert.ok(analyticsRes.payload.data.summary.totalBookings >= 4);

  const suspendRes = await api('/api/admin/users/pro-jaipur-only/status', {
    method: 'PATCH',
    token: tokens.admin,
    body: { accountStatus: 'SUSPENDED', reason: 'Account verification hold' },
  });
  assert.equal(suspendRes.status, 200);
  assert.equal((await api('/api/requirements', { token: tokens.proJaipur })).status, 403);

  // Disputes & audit log immutability
  const disputeRes = await api('/api/disputes', {
    method: 'POST',
    token: tokens.client1,
    body: {
      requirementId: reqId,
      proposalId: prop1Id,
      category: 'LATE_CANCELLATION',
      subject: 'Disputing penalty',
      description: 'Requesting quota credit.',
    },
  });
  assert.equal(disputeRes.status, 201);

  const adminResolveDispute = await api(`/api/disputes/${disputeRes.payload.data._id}/resolve`, {
    method: 'POST',
    token: tokens.admin,
    body: { status: 'RESOLVED', resolutionNotes: 'Quota credit granted.' },
  });
  assert.equal(adminResolveDispute.status, 200);

  const auditLogsRes = await api('/api/admin/audit-logs', { token: tokens.admin });
  assert.equal(auditLogsRes.status, 200);
  assert.ok(auditLogsRes.payload.data.length >= 6);

  const auditDoc = await AdminAuditLog.findOne();
  auditDoc.reason = 'Attempted tamper';
  await assert.rejects(auditDoc.save(), /append-only/);
  await assert.rejects(AdminAuditLog.deleteMany({}), /append-only/);
  await assert.rejects(BookingHistory.updateMany({}, { reason: 'tamper' }), /append-only/);
});
