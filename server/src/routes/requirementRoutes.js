const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const bookingController = require('../controllers/bookingController');
const requirementController = require('../controllers/requirementController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.get('/metadata', requirementController.getMetadata);

router.use(authenticate);

router.get('/', requirementController.getRequirements);
router.post(
  '/',
  requireRoles(ROLES.CLIENT, ROLES.ADMIN),
  requirementController.createRequirement,
);
router.patch(
  '/:id',
  validateObjectId('id', 'requirement'),
  requireRoles(ROLES.CLIENT, ROLES.ADMIN),
  requirementController.updateRequirement,
);

router.get(
  '/:id/proposals',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirementProposals,
);
router.post(
  '/:id/proposals',
  validateObjectId('id', 'requirement'),
  requireRoles(ROLES.PROFESSIONAL, ROLES.ADMIN),
  requirementController.submitRequirementProposal,
);
router.get(
  '/:id/history',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirementHistory,
);
router.post(
  '/:id/book',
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
router.get(
  '/:id',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirement,
);

module.exports = router;
