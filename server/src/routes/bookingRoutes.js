const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const bookingController = require('../controllers/bookingController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(authenticate);

router.get('/', bookingController.listBookings);
router.get(
  '/:id',
  validateObjectId('id', 'booking'),
  bookingController.getBooking,
);
router.post(
  '/:id/cancellation-requests',
  validateObjectId('id', 'booking'),
  requireRoles(ROLES.CLIENT, ROLES.PROFESSIONAL, ROLES.ADMIN),
  bookingController.requestBookingCancellation,
);
router.post(
  '/:id/select',
  validateObjectId('id', 'requirement'),
  requireRoles(ROLES.CLIENT, ROLES.ADMIN),
  bookingController.selectInitialBooking,
);
router.post(
  '/:id/cancel',
  validateObjectId('id', 'requirement'),
  requireRoles(ROLES.CLIENT, ROLES.PROFESSIONAL, ROLES.ADMIN),
  bookingController.cancelBooking,
);
router.post(
  '/:id/reassign',
  validateObjectId('id', 'requirement'),
  requireRoles(ROLES.CLIENT, ROLES.ADMIN),
  bookingController.reassignBooking,
);

module.exports = router;
