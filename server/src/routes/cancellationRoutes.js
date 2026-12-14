const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const adminController = require('../controllers/adminController');
const bookingController = require('../controllers/bookingController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(authenticate);

router.get('/', bookingController.listCancellationRequests);
router.post(
  '/:id/respond',
  validateObjectId('id', 'cancellation request'),
  requireRoles(ROLES.CLIENT, ROLES.PROFESSIONAL),
  bookingController.respondToCancellationRequest,
);
router.post(
  '/:id/admin-resolve',
  validateObjectId('id', 'cancellation request'),
  requireRoles(ROLES.ADMIN),
  adminController.resolveCancellationRequest,
);

module.exports = router;
