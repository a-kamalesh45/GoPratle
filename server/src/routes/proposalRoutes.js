const express = require('express');
const proposalController = require('../controllers/proposalController');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.get(
  '/:id',
  validateObjectId('id', 'proposal'),
  proposalController.getProposal,
);

module.exports = router;
