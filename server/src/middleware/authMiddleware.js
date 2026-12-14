const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { authSecret, isProduction } = require('../config/env');
const { ROLES } = require('../constants/bookingRules');
const User = require('../models/User');
const createHttpError = require('../utils/httpError');

if (isProduction && !process.env.AUTH_SECRET) {
  console.warn(
    'WARNING: AUTH_SECRET is not set in production. Set a strong random AUTH_SECRET environment variable.',
  );
}

const AUTH_SECRET = authSecret;
const TOKEN_TTL_SEC = 7 * 24 * 60 * 60;

function base64UrlEncode(value) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function base64UrlDecode(value) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function signToken(user) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id || user.userId,
      role: user.role,
      name: user.name,
      email: user.email,
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SEC,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${signature}`;
}

function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [encodedHeader, encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64url');

  const providedBuffer = Buffer.from(providedSig, 'utf8');
  const expectedBuffer = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      !Object.values(ROLES).includes(payload.role) ||
      typeof payload.exp !== 'number' ||
      payload.exp < nowSec
    ) {
      return null;
    }

    return {
      id: payload.sub,
      role: payload.role,
      name: payload.name || payload.sub,
      email: payload.email || '',
    };
  } catch {
    return null;
  }
}

async function resolveUserFromToken(token) {
  const verified = verifyToken(token);
  if (!verified) {
    return null;
  }

  if (mongoose.connection.readyState === 1) {
    const dbUser = await User.findOne({ userId: verified.id }).lean();
    if (!dbUser) {
      return null;
    }
    if (dbUser.accountStatus === 'SUSPENDED') {
      throw createHttpError(403, 'This account has been suspended by an administrator.');
    }
    return {
      id: dbUser.userId,
      role: dbUser.role,
      name: dbUser.name,
      email: dbUser.email,
      accountStatus: dbUser.accountStatus || 'ACTIVE',
      city: dbUser.city || '',
      phone: dbUser.phone || '',
    };
  }

  return verified;
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw createHttpError(401, 'Authentication required. Provide a valid Bearer token.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw createHttpError(401, 'Authentication required. Provide a valid Bearer token.');
    }

    const user = await resolveUserFromToken(token);
    if (!user) {
      throw createHttpError(401, 'Invalid or expired authentication token.');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

function requireRoles(...allowedRoles) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return next(createHttpError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        createHttpError(
          403,
          `Access denied. Role ${req.user.role} is not permitted to perform this action.`,
        ),
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  requireRoles,
  resolveUserFromToken,
  signToken,
  verifyToken,
};
