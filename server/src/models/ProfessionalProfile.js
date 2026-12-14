const mongoose = require('mongoose');
const { AVAILABILITY_STATUSES } = require('../constants/bookingRules');

const portfolioItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false },
);

const professionalProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    headline: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    serviceCategories: {
      type: [String],
      default: [],
    },
    skills: {
      type: [String],
      default: [],
    },
    serviceLocations: {
      type: [String],
      default: [],
    },
    portfolio: {
      type: [portfolioItemSchema],
      default: [],
    },
    availability: {
      type: String,
      enum: AVAILABILITY_STATUSES,
      default: 'AVAILABLE',
      required: true,
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 4.8,
    },
    completedEventsCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    yearsExperience: {
      type: Number,
      min: 0,
      default: 5,
    },
  },
  { timestamps: true },
);

professionalProfileSchema.index({ serviceCategories: 1 });
professionalProfileSchema.index({ serviceLocations: 1 });
professionalProfileSchema.index({ skills: 1 });

module.exports = mongoose.model('ProfessionalProfile', professionalProfileSchema);
