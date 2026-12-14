const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const adminController = require('../controllers/adminController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(authenticate, requireRoles(ROLES.ADMIN));

router.get('/analytics', adminController.getAnalytics);
router.get('/users', adminController.getUsers);
router.patch('/users/:userId/status', adminController.updateUserStatus);
router.get('/cancellations', adminController.getCancellations);
router.post(
  '/cancellations/:historyId/review',
  validateObjectId('historyId', 'booking history'),
  adminController.reviewCancellation,
);
router.post(
  '/bookings/:bookingId/override-cancel',
  validateObjectId('bookingId', 'booking'),
  adminController.overrideCancelByBookingId,
);
router.post(
  '/requirements/:id/override-cancel',
  validateObjectId('id', 'requirement'),
  adminController.overrideCancelBooking,
);
router.post(
  '/requirements/:id/override-reassign',
  validateObjectId('id', 'requirement'),
  adminController.overrideReassignBooking,
);
router.post(
  '/requirements/:id/override-status',
  validateObjectId('id', 'requirement'),
  adminController.overrideRequirement,
);
router.get('/audit-logs', adminController.getAuditLogs);

module.exports = router;
