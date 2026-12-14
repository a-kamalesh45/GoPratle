const crypto = require('node:crypto');
const { AVAILABILITY_STATUSES, ROLES } = require('../constants/bookingRules');
const { signToken } = require('../middleware/authMiddleware');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const User = require('../models/User');
const createHttpError = require('../utils/httpError');
const { hashPassword, verifyPassword } = require('../utils/password');

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item || '').trim()).filter(Boolean))];
}

function serializeUser(userDoc) {
  return {
    id: userDoc.userId,
    role: userDoc.role,
    name: userDoc.name,
    email: userDoc.email,
    accountStatus: userDoc.accountStatus || 'ACTIVE',
    city: userDoc.city || '',
    phone: userDoc.phone || '',
    createdAt: userDoc.createdAt,
  };
}

async function getCurrentSession(user) {
  const dbUser = await User.findOne({ userId: user.id }).lean();
  if (!dbUser) {
    throw createHttpError(404, 'User account not found.');
  }

  let professionalProfile = null;
  if (dbUser.role === ROLES.PROFESSIONAL) {
    professionalProfile = await ProfessionalProfile.findOne({ userId: dbUser.userId }).lean();
  }

  return {
    user: serializeUser(dbUser),
    professionalProfile,
  };
}

async function registerUser(payload) {
  const {
    name,
    email,
    password,
    role,
    city = '',
    phone = '',
    headline = '',
    bio = '',
    serviceCategories = [],
    skills = [],
    serviceLocations = [],
  } = payload;

  if (typeof name !== 'string' || name.trim() === '') {
    throw createHttpError(400, 'Full name is required.');
  }
  if (typeof email !== 'string' || !email.includes('@')) {
    throw createHttpError(400, 'A valid email address is required.');
  }
  if (typeof password !== 'string' || password.length < 6) {
    throw createHttpError(400, 'Password must be at least 6 characters.');
  }
  if (role !== ROLES.CLIENT && role !== ROLES.PROFESSIONAL) {
    throw createHttpError(403, 'Self-registration is only permitted for CLIENT or PROFESSIONAL roles.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw createHttpError(409, 'An account with this email already exists.');
  }

  const userId = `${role.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
  const user = await User.create({
    userId,
    name: name.trim(),
    email: normalizedEmail,
    role,
    accountStatus: 'ACTIVE',
    city: typeof city === 'string' ? city.trim() : '',
    phone: typeof phone === 'string' ? phone.trim() : '',
    passwordHash: hashPassword(password),
  });

  let professionalProfile = null;
  if (role === ROLES.PROFESSIONAL) {
    const cleanLocations = normalizeStringArray(serviceLocations);
    if (cleanLocations.length === 0 && user.city) {
      cleanLocations.push(user.city);
    }
    professionalProfile = (
      await ProfessionalProfile.create({
        userId: user.userId,
        headline: typeof headline === 'string' ? headline.trim() : '',
        bio: typeof bio === 'string' ? bio.trim() : '',
        serviceCategories: normalizeStringArray(serviceCategories),
        skills: normalizeStringArray(skills),
        serviceLocations: cleanLocations,
        availability: 'AVAILABLE',
      })
    ).toObject();
  }

  const serialized = serializeUser(user);
  return {
    user: serialized,
    professionalProfile,
    token: signToken(serialized),
  };
}

async function loginUser({ email, password }) {
  if (typeof email !== 'string' || email.trim() === '') {
    throw createHttpError(400, 'Email is required.');
  }
  if (typeof password !== 'string' || password === '') {
    throw createHttpError(400, 'Password is required.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const dbUser = await User.findOne({ email: normalizedEmail })
    .select('+passwordHash')
    .lean();

  if (!dbUser || !dbUser.passwordHash || !verifyPassword(password, dbUser.passwordHash)) {
    throw createHttpError(401, 'Invalid email or password.');
  }

  if (dbUser.accountStatus === 'SUSPENDED') {
    throw createHttpError(403, 'This account has been suspended. Contact an administrator.');
  }

  let professionalProfile = null;
  if (dbUser.role === ROLES.PROFESSIONAL) {
    professionalProfile = await ProfessionalProfile.findOne({ userId: dbUser.userId }).lean();
  }

  const serialized = serializeUser(dbUser);
  return {
    user: serialized,
    professionalProfile,
    token: signToken(serialized),
  };
}

async function updateAccountProfile(user, payload) {
  const dbUser = await User.findOne({ userId: user.id }).select('+passwordHash');
  if (!dbUser) {
    throw createHttpError(404, 'User not found.');
  }

  if (typeof payload.name === 'string') {
    const trimmed = payload.name.trim();
    if (!trimmed) {
      throw createHttpError(400, 'Name cannot be empty.');
    }
    dbUser.name = trimmed;
  }
  if (typeof payload.city === 'string') {
    dbUser.city = payload.city.trim();
  }
  if (typeof payload.phone === 'string') {
    dbUser.phone = payload.phone.trim();
  }
  if (payload.newPassword !== undefined && payload.newPassword !== '') {
    if (typeof payload.currentPassword !== 'string' || !verifyPassword(payload.currentPassword, dbUser.passwordHash)) {
      throw createHttpError(400, 'Current password is incorrect.');
    }
    if (typeof payload.newPassword !== 'string' || payload.newPassword.length < 6) {
      throw createHttpError(400, 'New password must be at least 6 characters.');
    }
    dbUser.passwordHash = hashPassword(payload.newPassword);
  }

  await dbUser.save();
  return serializeUser(dbUser);
}

async function updateProfessionalProfile(user, payload) {
  if (!user || user.role !== ROLES.PROFESSIONAL) {
    throw createHttpError(403, 'Only professional accounts can update a professional profile.');
  }

  const update = {};
  if (typeof payload.headline === 'string') update.headline = payload.headline.trim();
  if (typeof payload.bio === 'string') update.bio = payload.bio.trim();
  if (payload.serviceCategories !== undefined) {
    update.serviceCategories = normalizeStringArray(payload.serviceCategories);
  }
  if (payload.skills !== undefined) {
    update.skills = normalizeStringArray(payload.skills);
  }
  if (payload.serviceLocations !== undefined) {
    update.serviceLocations = normalizeStringArray(payload.serviceLocations);
  }
  if (payload.availability !== undefined) {
    if (!AVAILABILITY_STATUSES.includes(payload.availability)) {
      throw createHttpError(
        400,
        `Invalid availability. Must be one of: ${AVAILABILITY_STATUSES.join(', ')}.`,
      );
    }
    update.availability = payload.availability;
  }
  if (payload.yearsExperience !== undefined) {
    const years = Number(payload.yearsExperience);
    if (!Number.isFinite(years) || years < 0 || years > 60) {
      throw createHttpError(400, 'Years of experience must be between 0 and 60.');
    }
    update.yearsExperience = years;
  }
  if (Array.isArray(payload.portfolio)) {
    update.portfolio = payload.portfolio
      .filter((item) => item && typeof item.title === 'string' && item.title.trim())
      .map((item) => ({
        title: item.title.trim(),
        category: typeof item.category === 'string' ? item.category.trim() : '',
        city: typeof item.city === 'string' ? item.city.trim() : '',
        year: Number(item.year) || new Date().getFullYear(),
        description: typeof item.description === 'string' ? item.description.trim() : '',
      }));
  }

  const profile = await ProfessionalProfile.findOneAndUpdate(
    { userId: user.id },
    { $set: update, $setOnInsert: { userId: user.id } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  ).lean();

  return profile;
}

async function getProfessionalPublicProfile(professionalUserId) {
  const userDoc = await User.findOne({
    userId: professionalUserId,
    role: ROLES.PROFESSIONAL,
  })
    .select('userId name city accountStatus createdAt')
    .lean();

  if (!userDoc) {
    return null;
  }

  const profile = await ProfessionalProfile.findOne({ userId: professionalUserId }).lean();
  return {
    userId: userDoc.userId,
    name: userDoc.name,
    city: userDoc.city,
    accountStatus: userDoc.accountStatus,
    ...(profile || {
      headline: '',
      bio: '',
      serviceCategories: [],
      skills: [],
      serviceLocations: [],
      portfolio: [],
      availability: 'AVAILABLE',
      rating: 4.8,
      completedEventsCount: 0,
      yearsExperience: 0,
    }),
  };
}

const DEMO_SWITCH_IDS = ['client-1', 'client-2', 'pro-1', 'pro-2', 'admin-1'];

async function getDemoAccounts() {
  const users = await User.find({
    userId: { $in: DEMO_SWITCH_IDS },
    accountStatus: 'ACTIVE',
  })
    .select('userId name email role city')
    .sort({ role: 1, userId: 1 })
    .lean();

  return users.map((u) => ({
    id: u.userId,
    role: u.role,
    name: u.name,
    email: u.email,
    city: u.city || '',
  }));
}

async function createDemoSession(userId) {
  if (typeof userId !== 'string' || !DEMO_SWITCH_IDS.includes(userId)) {
    throw createHttpError(400, 'Invalid account selection.');
  }

  const dbUser = await User.findOne({ userId }).lean();
  if (!dbUser) {
    throw createHttpError(404, 'Seeded demo account not found. Run database seed first.');
  }
  if (dbUser.accountStatus === 'SUSPENDED') {
    throw createHttpError(403, 'This account has been suspended by an administrator.');
  }

  let professionalProfile = null;
  if (dbUser.role === ROLES.PROFESSIONAL) {
    professionalProfile = await ProfessionalProfile.findOne({ userId: dbUser.userId }).lean();
  }

  const serialized = serializeUser(dbUser);
  return {
    user: serialized,
    professionalProfile,
    token: signToken(serialized),
  };
}

module.exports = {
  createDemoSession,
  getCurrentSession,
  getDemoAccounts,
  getProfessionalPublicProfile,
  loginUser,
  registerUser,
  updateAccountProfile,
  updateProfessionalProfile,
};
