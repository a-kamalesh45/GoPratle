const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const proposalController = require('../controllers/proposalController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.use(authenticate);

router.get('/', requireRoles(ROLES.ADMIN), proposalController.getAllProposals);
router.get(
  '/my',
  requireRoles(ROLES.PROFESSIONAL, ROLES.ADMIN),
  proposalController.getMyProposals,
);
router.get(
  '/:id',
  validateObjectId('id', 'proposal'),
  proposalController.getProposal,
);
router.patch(
  '/:id',
  validateObjectId('id', 'proposal'),
  requireRoles(ROLES.PROFESSIONAL, ROLES.ADMIN),
  proposalController.updateProposal,
);
router.post(
  '/:id/withdraw',
  validateObjectId('id', 'proposal'),
  requireRoles(ROLES.PROFESSIONAL, ROLES.ADMIN),
  proposalController.withdrawProposal,
);
router.post(
  '/:id/cancel',
  validateObjectId('id', 'proposal'),
  requireRoles(ROLES.PROFESSIONAL, ROLES.ADMIN),
  proposalController.cancelBookedProposal,
);

module.exports = router;
