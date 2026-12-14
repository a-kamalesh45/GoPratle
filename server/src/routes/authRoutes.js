const express = require('express');
const { ROLES } = require('../constants/bookingRules');
const authController = require('../controllers/authController');
const { authenticate, requireRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/demo-accounts', authController.getDemoAccounts);
router.post('/demo-session', authController.demoSession);
router.post('/login', authController.login);
router.post('/register', authController.register);
router.get('/me', authenticate, authController.getMe);
router.patch('/profile', authenticate, authController.updateProfile);
router.patch(
  '/professional-profile',
  authenticate,
  requireRoles(ROLES.PROFESSIONAL),
  authController.updateProfessionalProfile,
);
router.get('/professionals/:userId', authenticate, authController.getProfessionalProfile);

module.exports = router;
