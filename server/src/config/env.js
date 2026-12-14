const dotenv = require('dotenv');

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const mongoUri =
  process.env.MONGODB_URI ||
  (isProduction ? '' : 'mongodb://127.0.0.1:27017/event_booking_management');

const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = {
  authSecret:
    process.env.AUTH_SECRET || 'gather-event-booking-auth-secret-local',
  corsOrigins,
  isProduction,
  mongoUri,
  nodeEnv,
  port: process.env.PORT ? Number(process.env.PORT) : 5000,
};
