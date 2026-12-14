const cors = require('cors');
const express = require('express');
const mongoose = require('mongoose');
const connectDatabase = require('./config/database');
const { corsOrigins } = require('./config/env');
const createHttpError = require('./utils/httpError');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const cancellationRoutes = require('./routes/cancellationRoutes');
const disputeRoutes = require('./routes/disputeRoutes');
const healthRoutes = require('./routes/healthRoutes');
const proposalRoutes = require('./routes/proposalRoutes');
const requirementRoutes = require('./routes/requirementRoutes');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors(
    corsOrigins.length > 0
      ? {
          origin(origin, callback) {
            if (!origin || corsOrigins.includes(origin)) {
              return callback(null, true);
            }
            return callback(createHttpError(403, 'Origin not allowed by CORS.'));
          },
          credentials: true,
        }
      : undefined,
  ),
);

app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    success: true,
    service: 'gather-event-booking-api',
    status: 'running',
  });
});

// Ensure MongoDB connection on serverless cold starts
app.use('/api/health', async (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDatabase();
    } catch {
      // Let healthController report 503 disconnected cleanly
    }
  }
  next();
});

app.use('/api', async (req, res, next) => {
  if (req.path === '/health' || mongoose.connection.readyState === 1) {
    return next();
  }
  try {
    await connectDatabase();
    return next();
  } catch (error) {
    return next(error);
  }
});

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/requirements', requirementRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/cancellation-requests', cancellationRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/admin', adminRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
