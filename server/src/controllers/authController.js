const authService = require('../services/authService');

async function getMe(req, res) {
  const data = await authService.getCurrentSession(req.user);
  res.json({ success: true, data });
}

async function register(req, res) {
  const data = await authService.registerUser(req.body || {});
  res.status(201).json({
    success: true,
    message: 'Account registered successfully.',
    data,
  });
}

async function login(req, res) {
  const data = await authService.loginUser(req.body || {});
  res.json({
    success: true,
    message: 'Signed in successfully.',
    data,
  });
}

async function updateProfile(req, res) {
  const user = await authService.updateAccountProfile(req.user, req.body || {});
  res.json({
    success: true,
    message: 'Account profile updated.',
    data: user,
  });
}

async function updateProfessionalProfile(req, res) {
  const profile = await authService.updateProfessionalProfile(req.user, req.body || {});
  res.json({
    success: true,
    message: 'Professional profile updated.',
    data: profile,
  });
}

async function getProfessionalProfile(req, res) {
  const profile = await authService.getProfessionalPublicProfile(req.params.userId);
  if (!profile) {
    return res.status(404).json({
      success: false,
      message: 'Professional profile not found.',
    });
  }
  res.json({ success: true, data: profile });
}

async function getDemoAccounts(req, res) {
  const accounts = await authService.getDemoAccounts();
  res.json({ success: true, data: accounts });
}

async function demoSession(req, res) {
  const data = await authService.createDemoSession(req.body && req.body.userId);
  res.json({
    success: true,
    message: 'Signed in.',
    data,
  });
}

module.exports = {
  demoSession,
  getDemoAccounts,
  getMe,
  getProfessionalProfile,
  login,
  register,
  updateProfessionalProfile,
  updateProfile,
};
