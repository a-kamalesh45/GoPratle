const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const disputeController = require('../controllers/disputeController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(authenticate);

router.get('/', disputeController.getDisputes);
router.post('/', disputeController.createDispute);
router.get(
  '/:id',
  validateObjectId('id', 'dispute'),
  disputeController.getDispute,
);
router.patch(
  '/:id',
  validateObjectId('id', 'dispute'),
  requireRoles(ROLES.ADMIN),
  disputeController.handleDispute,
);
router.post(
  '/:id/resolve',
  validateObjectId('id', 'dispute'),
  requireRoles(ROLES.ADMIN),
  disputeController.handleDispute,
);

module.exports = router;
