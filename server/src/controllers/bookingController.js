const mongoose = require('mongoose');
const bookingService = require('../services/bookingService');
const createHttpError = require('../utils/httpError');

function getValidProposalId(req) {
  const proposalId = req.body && req.body.proposalId;
  if (!proposalId) {
    throw createHttpError(400, 'A proposalId is required.');
  }
  if (!mongoose.isObjectIdOrHexString(proposalId)) {
    throw createHttpError(400, 'Invalid proposal ID.');
  }
  return proposalId;
}

async function listBookings(req, res) {
  const filters = {};
  if (typeof req.query.status === 'string' && req.query.status.trim()) {
    filters.status = req.query.status.trim();
  }
  if (typeof req.query.requirementId === 'string' && req.query.requirementId.trim()) {
    filters.requirementId = req.query.requirementId.trim();
  }
  const data = await bookingService.getBookings(filters, req.user);
  res.json({ success: true, data });
}

async function getBooking(req, res) {
  const data = await bookingService.getBookingById(req.params.id, req.user);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Booking not found.',
    });
  }
  res.json({ success: true, data });
}

async function selectInitialBooking(req, res) {
  const proposalId = getValidProposalId(req);
  const data = await bookingService.selectInitialBooking(
    req.params.id,
    proposalId,
    req.user,
  );
  res.status(200).json({
    success: true,
    message: 'Initial professional booked successfully.',
    data,
  });
}

async function cancelBooking(req, res) {
  const reason = req.body && req.body.reason;
  const explanation = (req.body && req.body.explanation) || '';
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A non-empty cancellation reason is required.');
  }

  const data = await bookingService.requestCancellationByRequirement(
    req.params.id,
    { reason, explanation },
    req.user,
  );
  res.status(200).json({
    success: true,
    message:
      req.user.role === 'ADMIN'
        ? 'Administrative override cancellation completed.'
        : 'Cancellation request submitted to the other party for confirmation.',
    data,
  });
}

async function requestBookingCancellation(req, res) {
  const reason = req.body && req.body.reason;
  const explanation = (req.body && req.body.explanation) || '';
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A non-empty cancellation reason is required.');
  }

  const data = await bookingService.requestCancellation(
    req.params.id,
    { reason, explanation },
    req.user,
  );
  res.status(201).json({
    success: true,
    message:
      req.user.role === 'ADMIN'
        ? 'Administrative override cancellation completed.'
        : 'Cancellation request submitted for confirmation.',
    data,
  });
}

async function listCancellationRequests(req, res) {
  const filters = {};
  if (typeof req.query.status === 'string' && req.query.status.trim()) {
    filters.status = req.query.status.trim();
  }
  if (typeof req.query.requirementId === 'string' && req.query.requirementId.trim()) {
    filters.requirementId = req.query.requirementId.trim();
  }
  const data = await bookingService.getCancellationRequests(filters, req.user);
  res.json({ success: true, data });
}

async function respondToCancellationRequest(req, res) {
  const data = await bookingService.respondToCancellationRequest(
    req.params.id,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message:
      req.body && req.body.decision === 'ACCEPT'
        ? 'Cancellation accepted. Booking is now cancelled and requirement is reopened.'
        : 'Cancellation request rejected. Booking remains active.',
    data,
  });
}

async function reassignBooking(req, res) {
  const proposalId = getValidProposalId(req);
  const data = await bookingService.reassignBooking(
    req.params.id,
    proposalId,
    req.user,
    { requirePriorBooking: true },
  );
  res.status(200).json({
    success: true,
    message: 'Replacement professional booked successfully.',
    data,
  });
}

module.exports = {
  cancelBooking,
  getBooking,
  listBookings,
  listCancellationRequests,
  reassignBooking,
  requestBookingCancellation,
  respondToCancellationRequest,
  selectInitialBooking,
};
