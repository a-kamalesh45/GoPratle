const express = require('express');
const requirementController = require('../controllers/requirementController');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.get('/', requirementController.getRequirements);
router.get(
  '/:id/proposals',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirementProposals,
);
router.get(
  '/:id/history',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirementHistory,
);
router.get(
  '/:id',
  validateObjectId('id', 'requirement'),
  requirementController.getRequirement,
);

module.exports = router;