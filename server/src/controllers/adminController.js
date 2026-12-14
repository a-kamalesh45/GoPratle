const mongoose = require('mongoose');
const adminService = require('../services/adminService');
const bookingService = require('../services/bookingService');
const createHttpError = require('../utils/httpError');

async function getAnalytics(req, res) {
  const data = await adminService.getPlatformAnalytics();
  res.json({ success: true, data });
}

async function getUsers(req, res) {
  const filters = {};
  if (typeof req.query.role === 'string' && req.query.role.trim()) {
    filters.role = req.query.role.trim();
  }
  if (typeof req.query.accountStatus === 'string' && req.query.accountStatus.trim()) {
    filters.accountStatus = req.query.accountStatus.trim();
  }
  const data = await adminService.getUsers(filters);
  res.json({ success: true, data });
}

async function updateUserStatus(req, res) {
  const data = await adminService.updateUserStatus(
    req.params.userId,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'User account status updated.',
    data,
  });
}

async function getCancellations(req, res) {
  const filters = {};
  if (typeof req.query.requirementId === 'string' && req.query.requirementId.trim()) {
    filters.requirementId = req.query.requirementId.trim();
  }
  const data = await adminService.getCancellationReasons(filters);
  res.json({ success: true, data });
}

async function reviewCancellation(req, res) {
  const data = await adminService.reviewCancellation(
    req.params.historyId,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'Cancellation review recorded.',
    data,
  });
}

async function overrideCancelBooking(req, res) {
  const reason = req.body && req.body.reason;
  const data = await adminService.overrideCancelBooking(req.params.id, reason, req.user);
  res.json({
    success: true,
    message: 'Administrative override cancellation completed.',
    data,
  });
}

async function overrideCancelByBookingId(req, res) {
  const reason = req.body && req.body.reason;
  const data = await bookingService.adminOverrideCancelBookingByBookingId(
    req.params.bookingId,
    reason,
    req.user,
  );
  res.json({
    success: true,
    message: 'Administrative override cancellation completed.',
    data,
  });
}

async function resolveCancellationRequest(req, res) {
  const data = await adminService.resolveCancellationRequest(
    req.params.id,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'Administrative cancellation resolution completed.',
    data,
  });
}

async function overrideReassignBooking(req, res) {
  const { proposalId, reason } = req.body || {};
  if (!proposalId || !mongoose.isObjectIdOrHexString(proposalId)) {
    throw createHttpError(400, 'A valid proposalId is required.');
  }
  const data = await adminService.overrideReassignBooking(
    req.params.id,
    proposalId,
    reason,
    req.user,
  );
  res.json({
    success: true,
    message: 'Administrative override reassignment completed.',
    data,
  });
}

async function overrideRequirement(req, res) {
  const data = await adminService.overrideRequirement(
    req.params.id,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'Administrative requirement override completed.',
    data,
  });
}

async function getAuditLogs(req, res) {
  const filters = {};
  for (const key of ['action', 'entityType', 'requirementId']) {
    if (typeof req.query[key] === 'string' && req.query[key].trim()) {
      filters[key] = req.query[key].trim();
    }
  }
  const data = await adminService.getAuditLogs(filters);
  res.json({ success: true, data });
}

module.exports = {
  getAnalytics,
  getAuditLogs,
  getCancellations,
  getUsers,
  overrideCancelBooking,
  overrideCancelByBookingId,
  overrideReassignBooking,
  overrideRequirement,
  resolveCancellationRequest,
  reviewCancellation,
  updateUserStatus,
};
