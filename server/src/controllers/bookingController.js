const bookingService = require('../services/bookingService');
const createHttpError = require('../utils/httpError');

async function cancelBooking(req, res) {
  const reason = req.body && req.body.reason;
  if (typeof reason !== 'string' || reason.trim() === '') {
    throw createHttpError(400, 'A non-empty cancellation reason is required.');
  }

  const data = await bookingService.cancelBooking(req.params.id, reason, req.user);
  res.status(200).json({
    success: true,
    message: 'Booking cancelled successfully.',
    data,
  });
}

async function reassignBooking(req, res) {
  const proposalId = req.body && req.body.proposalId;
  if (!proposalId) {
    throw createHttpError(400, 'A proposalId is required.');
  }

  const data = await bookingService.reassignBooking(
    req.params.id,
    proposalId,
    req.user,
  );
  res.status(200).json({
    success: true,
    message: 'Booking reassigned successfully.',
    data,
  });
}

module.exports = {
  cancelBooking,
  reassignBooking,
};