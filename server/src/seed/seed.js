require('dotenv').config();
const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const { ROLES } = require('../constants/bookingRules');
const AdminAuditLog = require('../models/AdminAuditLog');
const Booking = require('../models/Booking');
const BookingHistory = require('../models/BookingHistory');
const CancellationRequest = require('../models/CancellationRequest');
const CancellationReview = require('../models/CancellationReview');
const Dispute = require('../models/Dispute');
const ProfessionalProfile = require('../models/ProfessionalProfile');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');
const User = require('../models/User');
const { hashPassword } = require('../utils/password');

const SEED_PASSWORD_PLAIN = process.env.SEED_DEFAULT_PASSWORD || 'Gather@2026';

const SEED_USERS = [
  {
    userId: 'admin-1',
    name: 'Operations Admin',
    email: 'admin@gather.events',
    role: ROLES.ADMIN,
    city: 'Bengaluru',
    phone: '+91 80 4120 9001',
    password: process.env.SEED_ADMIN_PASSWORD || 'Admin@Gather2026',
  },
  {
    userId: 'client-1',
    name: 'Aarav Patel',
    email: 'aarav@gather.events',
    role: ROLES.CLIENT,
    city: 'Bengaluru',
    phone: '+91 98450 11201',
    password: SEED_PASSWORD_PLAIN,
  },
  {
    userId: 'client-2',
    name: 'Neha Gupta',
    email: 'neha@gather.events',
    role: ROLES.CLIENT,
    city: 'Jaipur',
    phone: '+91 98290 33412',
    password: SEED_PASSWORD_PLAIN,
  },
  {
    userId: 'pro-1',
    name: 'Ananya Rao',
    email: 'ananya@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Bengaluru',
    phone: '+91 99001 44501',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Executive Conference & Stage Production Director',
      bio: '10+ years producing high-stakes leadership summits, multi-cam livestreams, and acoustic keynote stages across South India.',
      serviceCategories: ['Corporate Conference', 'Product Launch', 'Photography & Film'],
      skills: ['Keynote Production', 'LED Wall', 'Multi-Cam Livestream', 'Wireless Mic Rig', 'Audio & AV Engineering'],
      serviceLocations: ['Bengaluru', 'Hyderabad', 'Pune', 'Chennai'],
      availability: 'AVAILABLE',
      rating: 4.9,
      completedEventsCount: 38,
      yearsExperience: 10,
      portfolio: [
        {
          title: 'CloudScale India Summit',
          category: 'Corporate Conference',
          city: 'Bengaluru',
          year: 2025,
          description: 'Turnkey main-stage LED wall, dual broadcast switchers, and 1,200-seat audio reinforcement.',
        },
        {
          title: 'FinTech Founders Conclave',
          category: 'Product Launch',
          city: 'Hyderabad',
          year: 2026,
          description: 'Interactive demo pods, keynote lighting cues, and executive speaker greenrooms.',
        },
      ],
    },
  },
  {
    userId: 'pro-2',
    name: 'Vikram Mehta',
    email: 'vikram@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Jaipur',
    phone: '+91 98111 77802',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Heritage Wedding & Concert Scenography Studio',
      bio: 'Curating architectural mandap installations, warm chandelier rigs, and palace hospitality production across Rajasthan and West India.',
      serviceCategories: ['Wedding', 'Private Gala', 'Music Festival'],
      skills: ['Mandap & Floral', 'Heritage Decor', 'DMX Lighting', 'VIP Hospitality', 'Outdoor Truss'],
      serviceLocations: ['Jaipur', 'Udaipur', 'New Delhi', 'Mumbai'],
      availability: 'AVAILABLE',
      rating: 4.8,
      completedEventsCount: 52,
      yearsExperience: 12,
      portfolio: [
        {
          title: 'Rambagh Courtyard Reception',
          category: 'Wedding',
          city: 'Jaipur',
          year: 2025,
          description: 'Custom sandstone-inspired floral mandap with warm filament chandelier canopy.',
        },
        {
          title: 'Pichola Sunset Symphony',
          category: 'Private Gala',
          city: 'Udaipur',
          year: 2026,
          description: 'Acoustic ensemble stage and low-glare architectural lighting along the lakeside terrace.',
        },
      ],
    },
  },
  // Additional seeded professional profiles to ensure 4-6 distinct proposals per requirement
  {
    userId: 'pro-3',
    name: 'Ritika Sharma',
    email: 'ritika@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Jaipur',
    phone: '+91 98280 55103',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Bespoke Floral Architecture & Bridal Environments',
      bio: 'Designing lush botanical installations and candlelit reception environments for destination weddings.',
      serviceCategories: ['Wedding', 'Private Gala', 'Catering & Culinary'],
      skills: ['Mandap & Floral', 'Heritage Decor', 'Cocktail Styling', 'VIP Hospitality'],
      serviceLocations: ['Jaipur', 'Udaipur', 'New Delhi'],
      availability: 'AVAILABLE',
      rating: 4.9,
      completedEventsCount: 41,
      yearsExperience: 8,
      portfolio: [],
    },
  },
  {
    userId: 'pro-4',
    name: 'Sana Fernandes',
    email: 'sana@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Mumbai',
    phone: '+91 98204 66204',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Live Sound & Lighting Design Collective',
      bio: 'Concert-grade line array engineering and bespoke theatrical lighting for conferences and destination celebrations.',
      serviceCategories: ['Corporate Conference', 'Music Festival', 'Wedding', 'Product Launch'],
      skills: ['Line Array Sound', 'DMX Lighting', 'Acoustic Treatment', 'Live Band Mixing'],
      serviceLocations: ['Mumbai', 'Bengaluru', 'Jaipur', 'Goa'],
      availability: 'AVAILABLE',
      rating: 4.7,
      completedEventsCount: 29,
      yearsExperience: 7,
      portfolio: [],
    },
  },
  {
    userId: 'pro-5',
    name: 'Kavya Nair',
    email: 'kavya@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Bengaluru',
    phone: '+91 98451 88305',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Turnkey Stage Rigging & Broadcast Production',
      bio: 'End-to-end technical direction for tech summits, hybrid investor days, and product keynotes.',
      serviceCategories: ['Corporate Conference', 'Product Launch'],
      skills: ['LED Wall', 'Keynote Production', 'Multi-Cam Livestream', 'Backup Power & Rigging'],
      serviceLocations: ['Bengaluru', 'Hyderabad', 'Chennai'],
      availability: 'LIMITED',
      rating: 4.6,
      completedEventsCount: 24,
      yearsExperience: 6,
      portfolio: [],
    },
  },
  {
    userId: 'pro-6',
    name: 'Arjun Desai',
    email: 'arjun@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Bengaluru',
    phone: '+91 98452 99406',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Multi-Track Audio & Keynote AV Specialist',
      bio: 'Precision projection mapping, simultaneous audio recording, and crisp conference PA systems.',
      serviceCategories: ['Corporate Conference', 'Exhibition & Pop-Up'],
      skills: ['Audio & AV Engineering', 'Wireless Mic Rig', 'Exhibition Lighting'],
      serviceLocations: ['Bengaluru', 'Pune', 'Mumbai'],
      availability: 'AVAILABLE',
      rating: 4.7,
      completedEventsCount: 31,
      yearsExperience: 9,
      portfolio: [],
    },
  },
  {
    userId: 'pro-7',
    name: 'Kabir Khanna',
    email: 'kabir@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'New Delhi',
    phone: '+91 98102 10507',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Contemporary Reception Staging & Experience Design',
      bio: 'Minimalist spatial styling, sculptural lighting, and curated soundtracks for modern weddings and launches.',
      serviceCategories: ['Wedding', 'Product Launch', 'Private Gala'],
      skills: ['DMX Lighting', 'Cocktail Styling', 'Exhibition Lighting', 'VIP Hospitality'],
      serviceLocations: ['New Delhi', 'Jaipur', 'Bengaluru'],
      availability: 'AVAILABLE',
      rating: 4.8,
      completedEventsCount: 34,
      yearsExperience: 8,
      portfolio: [],
    },
  },
  {
    userId: 'pro-8',
    name: 'Meera Iyer',
    email: 'meera@gather.events',
    role: ROLES.PROFESSIONAL,
    city: 'Mumbai',
    phone: '+91 98209 20608',
    password: SEED_PASSWORD_PLAIN,
    profile: {
      headline: 'Editorial Event Photography & Hospitality Direction',
      bio: 'Full-service guest concierge, curated reception styling, and documentary event coverage.',
      serviceCategories: ['Wedding', 'Photography & Film', 'Corporate Conference'],
      skills: ['Editorial Photography', 'VIP Hospitality', 'Mandap & Floral'],
      serviceLocations: ['Mumbai', 'Jaipur', 'Udaipur', 'Bengaluru'],
      availability: 'AVAILABLE',
      rating: 4.9,
      completedEventsCount: 47,
      yearsExperience: 11,
      portfolio: [],
    },
  },
];

const IDS = {
  req1: new mongoose.Types.ObjectId('650000000000000000000001'),
  req2: new mongoose.Types.ObjectId('650000000000000000000002'),
  req3: new mongoose.Types.ObjectId('650000000000000000000003'),

  prop1_1: new mongoose.Types.ObjectId('660000000000000000001001'),
  prop1_2: new mongoose.Types.ObjectId('660000000000000000001002'),
  prop1_3: new mongoose.Types.ObjectId('660000000000000000001003'),
  prop1_4: new mongoose.Types.ObjectId('660000000000000000001004'),
  prop1_5: new mongoose.Types.ObjectId('660000000000000000001005'),

  prop2_1: new mongoose.Types.ObjectId('660000000000000000002001'),
  prop2_2: new mongoose.Types.ObjectId('660000000000000000002002'),
  prop2_3: new mongoose.Types.ObjectId('660000000000000000002003'),
  prop2_4: new mongoose.Types.ObjectId('660000000000000000002004'),

  prop3_1: new mongoose.Types.ObjectId('660000000000000000003001'),
  prop3_2: new mongoose.Types.ObjectId('660000000000000000003002'),
  prop3_3: new mongoose.Types.ObjectId('660000000000000000003003'),
  prop3_4: new mongoose.Types.ObjectId('660000000000000000003004'),
  prop3_5: new mongoose.Types.ObjectId('660000000000000000003005'),

  booking1_old: new mongoose.Types.ObjectId('690000000000000000000001'),
  booking1_new: new mongoose.Types.ObjectId('690000000000000000000002'),
  booking3_active: new mongoose.Types.ObjectId('690000000000000000000003'),

  cancelReq1: new mongoose.Types.ObjectId('6a0000000000000000000001'),
  cancelReq3: new mongoose.Types.ObjectId('6a0000000000000000000002'),

  hist1: new mongoose.Types.ObjectId('670000000000000000000001'),
  hist2: new mongoose.Types.ObjectId('670000000000000000000002'),
  hist3: new mongoose.Types.ObjectId('670000000000000000000003'),
  hist4: new mongoose.Types.ObjectId('670000000000000000000004'),

  dispute1: new mongoose.Types.ObjectId('680000000000000000000001'),
  audit1: new mongoose.Types.ObjectId('6b0000000000000000000001'),
  audit2: new mongoose.Types.ObjectId('6b0000000000000000000002'),
  audit3: new mongoose.Types.ObjectId('6b0000000000000000000003'),
};

async function clearDatabase() {
  const models = [
    AdminAuditLog,
    BookingHistory,
    CancellationReview,
    Dispute,
    CancellationRequest,
    Booking,
    Proposal,
    Requirement,
    ProfessionalProfile,
    User,
  ];
  for (const Model of models) {
    await mongoose.connection.db.collection(Model.collection.name).deleteMany({});
  }
}

async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await clearDatabase();
  }

  // 1. Idempotently upsert Users & ProfessionalProfiles
  for (const userSpec of SEED_USERS) {
    const existing = await User.findOne({ userId: userSpec.userId }).select('+passwordHash').lean();
    if (!existing) {
      await User.create({
        userId: userSpec.userId,
        name: userSpec.name,
        email: userSpec.email,
        role: userSpec.role,
        accountStatus: 'ACTIVE',
        city: userSpec.city,
        phone: userSpec.phone,
        passwordHash: hashPassword(userSpec.password),
      });
    } else {
      await User.updateOne(
        { userId: userSpec.userId },
        {
          $set: {
            name: userSpec.name,
            email: userSpec.email,
            role: userSpec.role,
            city: userSpec.city,
            phone: userSpec.phone,
            accountStatus: existing.accountStatus || 'ACTIVE',
            ...(existing.passwordHash ? {} : { passwordHash: hashPassword(userSpec.password) }),
          },
        },
      );
    }

    if (userSpec.role === ROLES.PROFESSIONAL && userSpec.profile) {
      await ProfessionalProfile.findOneAndUpdate(
        { userId: userSpec.userId },
        {
          $setOnInsert: {
            userId: userSpec.userId,
            ...userSpec.profile,
          },
        },
        { upsert: true },
      );
    }
  }

  // Check if seeded requirements already exist — keep seed idempotent without wiping live user changes
  const existingReqCount = await Requirement.countDocuments({
    _id: { $in: [IDS.req1, IDS.req2, IDS.req3] },
  });
  if (existingReqCount === 3) {
    return;
  }

  const daysFromNow = (days, hour = 10) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    d.setUTCHours(hour, 0, 0, 0);
    return d;
  };
  const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  // 2. Create 3 Event Requirements (2 for Aarav Patel, 1 for Neha Gupta)
  await Requirement.deleteMany({ _id: { $in: [IDS.req1, IDS.req2, IDS.req3] } });
  await Proposal.deleteMany({ requirementId: { $in: [IDS.req1, IDS.req2, IDS.req3] } });
  await Booking.deleteMany({ requirementId: { $in: [IDS.req1, IDS.req2, IDS.req3] } });
  await CancellationRequest.deleteMany({ requirementId: { $in: [IDS.req1, IDS.req2, IDS.req3] } });

  const req1Proposals = [
    {
      _id: IDS.prop1_1,
      requirementId: IDS.req1,
      professionalId: 'pro-5',
      professionalName: 'Kavya Nair',
      quoteAmount: 196000,
      description: 'Turnkey keynote stage design, 4K LED wall, live broadcast switching, and dual backup generators.',
      notes: 'Turnkey keynote stage design, 4K LED wall, live broadcast switching, and dual backup generators.',
      services: ['Stage & Lighting Design', 'Live Streaming & Broadcast', 'Backup Power & Rigging'],
      availability: 'Confirmed for full 2-day summit',
      status: 'CANCELLED',
      cancellationReason: 'Lead broadcast engineer unavailable due to overlapping international broadcast.',
      cancelledBy: 'pro-5',
      cancelledByRole: 'PROFESSIONAL',
      cancelledAt: daysAgo(6),
    },
    {
      _id: IDS.prop1_2,
      requirementId: IDS.req1,
      professionalId: 'pro-1',
      professionalName: 'Ananya Rao',
      quoteAmount: 185000,
      description: 'Full keynote production with P2.6 curved LED wall, dual wireless mic rig, and redundant livestream recording.',
      notes: 'Full keynote production with P2.6 curved LED wall, dual wireless mic rig, and redundant livestream recording.',
      services: ['Stage & Lighting Design', 'Audio & AV Engineering', 'Live Streaming & Broadcast'],
      availability: 'Confirmed available for rehearsal + summit days',
      status: 'BOOKED',
    },
    {
      _id: IDS.prop1_3,
      requirementId: IDS.req1,
      professionalId: 'pro-6',
      professionalName: 'Arjun Desai',
      quoteAmount: 181000,
      description: 'Multi-track audio capture, twin side-screen projection, and dedicated floor stage manager.',
      notes: 'Multi-track audio capture, twin side-screen projection, and dedicated floor stage manager.',
      services: ['Audio & AV Engineering', 'Registration & Kiosk Ops'],
      availability: 'Available for scheduled dates',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop1_4,
      requirementId: IDS.req1,
      professionalId: 'pro-4',
      professionalName: 'Sana Fernandes',
      quoteAmount: 192000,
      description: 'Line-array ballroom audio reinforcement and warm keynote spotlighting.',
      notes: 'Line-array ballroom audio reinforcement and warm keynote spotlighting.',
      services: ['Audio & AV Engineering', 'Stage & Lighting Design'],
      availability: 'Available',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop1_5,
      requirementId: IDS.req1,
      professionalId: 'pro-8',
      professionalName: 'Meera Iyer',
      quoteAmount: 174000,
      description: 'Executive photography crew, speaker lounge hospitality, and keynote stage coordination.',
      notes: 'Executive photography crew, speaker lounge hospitality, and keynote stage coordination.',
      services: ['Photography & Cinematography', 'Guest Hospitality & Concierge'],
      availability: 'Available',
      status: 'ACTIVE',
    },
  ];

  const req2Proposals = [
    {
      _id: IDS.prop2_1,
      requirementId: IDS.req2,
      professionalId: 'pro-6',
      professionalName: 'Arjun Desai',
      quoteAmount: 136000,
      description: 'Demo pod AV setups, check-in registration kiosks, and main pitch-stage audio rig.',
      notes: 'Demo pod AV setups, check-in registration kiosks, and main pitch-stage audio rig.',
      services: ['Audio & AV Engineering', 'Registration & Kiosk Ops'],
      availability: 'Confirmed available',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop2_2,
      requirementId: IDS.req2,
      professionalId: 'pro-5',
      professionalName: 'Kavya Nair',
      quoteAmount: 149000,
      description: 'Pitch timer display, multi-cam investor livestream, and modular stage backdrop.',
      notes: 'Pitch timer display, multi-cam investor livestream, and modular stage backdrop.',
      services: ['Live Streaming & Broadcast', 'Stage & Lighting Design'],
      availability: 'Available with 3-person crew',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop2_3,
      requirementId: IDS.req2,
      professionalId: 'pro-4',
      professionalName: 'Sana Fernandes',
      quoteAmount: 141000,
      description: 'Crisp conference PA, warm architectural uplighting, and acoustic panel staging.',
      notes: 'Crisp conference PA, warm architectural uplighting, and acoustic panel staging.',
      services: ['Audio & AV Engineering', 'Stage & Lighting Design'],
      availability: 'Available',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop2_4,
      requirementId: IDS.req2,
      professionalId: 'pro-8',
      professionalName: 'Meera Iyer',
      quoteAmount: 132000,
      description: 'Full founder portrait corner, event photography, and VIP investor check-in hospitality.',
      notes: 'Full founder portrait corner, event photography, and VIP investor check-in hospitality.',
      services: ['Photography & Cinematography', 'Guest Hospitality & Concierge'],
      availability: 'Available',
      status: 'ACTIVE',
    },
  ];

  const req3Proposals = [
    {
      _id: IDS.prop3_1,
      requirementId: IDS.req3,
      professionalId: 'pro-2',
      professionalName: 'Vikram Mehta',
      quoteAmount: 245000,
      description: 'Royal Rajasthani heritage mandap architecture, crystal chandeliers, and courtyard pathway lighting.',
      notes: 'Royal Rajasthani heritage mandap architecture, crystal chandeliers, and courtyard pathway lighting.',
      services: ['Floral & Decor Styling', 'Stage & Lighting Design', 'Guest Hospitality & Concierge'],
      availability: 'Booked — requesting schedule adjustment',
      status: 'BOOKED',
    },
    {
      _id: IDS.prop3_2,
      requirementId: IDS.req3,
      professionalId: 'pro-3',
      professionalName: 'Ritika Sharma',
      quoteAmount: 254000,
      description: 'Bespoke marigold & tuberose floral canopy, brass candle aisle, and heritage table styling.',
      notes: 'Bespoke marigold & tuberose floral canopy, brass candle aisle, and heritage table styling.',
      services: ['Floral & Decor Styling', 'Guest Hospitality & Concierge'],
      availability: 'Confirmed available for Feb dates',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop3_3,
      requirementId: IDS.req3,
      professionalId: 'pro-7',
      professionalName: 'Kabir Khanna',
      quoteAmount: 228000,
      description: 'Minimalist contemporary courtyard reception staging, amber wash lighting, and acoustic stage.',
      notes: 'Minimalist contemporary courtyard reception staging, amber wash lighting, and acoustic stage.',
      services: ['Stage & Lighting Design', 'Audio & AV Engineering'],
      availability: 'Available',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop3_4,
      requirementId: IDS.req3,
      professionalId: 'pro-8',
      professionalName: 'Meera Iyer',
      quoteAmount: 260000,
      description: 'Full floral mandap, documentary photography duo, and dedicated family hospitality desk.',
      notes: 'Full floral mandap, documentary photography duo, and dedicated family hospitality desk.',
      services: ['Floral & Decor Styling', 'Photography & Cinematography', 'Guest Hospitality & Concierge'],
      availability: 'Available',
      status: 'ACTIVE',
    },
    {
      _id: IDS.prop3_5,
      requirementId: IDS.req3,
      professionalId: 'pro-4',
      professionalName: 'Sana Fernandes',
      quoteAmount: 239000,
      description: 'Acoustic live band sound reinforcement and warm architectural palace illumination.',
      notes: 'Acoustic live band sound reinforcement and warm architectural palace illumination.',
      services: ['Audio & AV Engineering', 'Stage & Lighting Design'],
      availability: 'Available',
      status: 'ACTIVE',
    },
  ];

  await Requirement.create([
    {
      _id: IDS.req1,
      title: 'Annual Technology Leadership Summit',
      description:
        'Two-day executive keynote production featuring an 18ft curved LED backdrop, broadcast-grade livestreaming, and simultaneous panel audio for 650 attendees.',
      category: 'Corporate Conference',
      eventType: 'Multi-Day Summit',
      city: 'Bengaluru',
      venue: 'Taj West End, Race Course Road',
      eventStartTime: daysFromNow(45, 9),
      eventEndTime: daysFromNow(46, 18),
      budget: 200000,
      requiredServices: ['Stage & Lighting Design', 'Audio & AV Engineering', 'Live Streaming & Broadcast'],
      tags: ['LED Wall', 'Keynote Production', 'Multi-Cam Livestream', 'Wireless Mic Rig'],
      clientId: 'client-1',
      clientName: 'Aarav Patel',
      status: 'BOOKED',
      bookingCount: 2,
      reassignmentCount: 1,
      proposals: req1Proposals.map((p) => p._id),
    },
    {
      _id: IDS.req2,
      title: 'Founders & Makers Demo Showcase',
      description:
        'Evening product showcase for 18 early-stage startups requiring crisp keynote audio, livestream recording, and 18 illuminated demo kiosks.',
      category: 'Product Launch',
      eventType: 'Evening Reception',
      city: 'Bengaluru',
      venue: 'BIC Courtyard, Domlur',
      eventStartTime: daysFromNow(28, 16),
      eventEndTime: daysFromNow(28, 22),
      budget: 155000,
      requiredServices: ['Audio & AV Engineering', 'Live Streaming & Broadcast', 'Registration & Kiosk Ops'],
      tags: ['Keynote Production', 'Multi-Cam Livestream', 'Wireless Mic Rig', 'Exhibition Lighting'],
      clientId: 'client-1',
      clientName: 'Aarav Patel',
      status: 'OPEN',
      bookingCount: 0,
      reassignmentCount: 0,
      proposals: req2Proposals.map((p) => p._id),
    },
    {
      _id: IDS.req3,
      title: 'Mehra Heritage Palace Reception',
      description:
        'Intimate candlelit palace courtyard reception for 320 guests with bespoke floral architecture, chandelier canopy, and live acoustic quartet.',
      category: 'Wedding',
      eventType: 'Outdoor',
      city: 'Jaipur',
      venue: 'Samode Haveli Courtyard',
      eventStartTime: daysFromNow(36, 17),
      eventEndTime: daysFromNow(36, 23),
      budget: 260000,
      requiredServices: ['Floral & Decor Styling', 'Stage & Lighting Design', 'Guest Hospitality & Concierge'],
      tags: ['Mandap & Floral', 'Heritage Decor', 'DMX Lighting', 'VIP Hospitality'],
      clientId: 'client-2',
      clientName: 'Neha Gupta',
      status: 'BOOKED',
      bookingCount: 1,
      reassignmentCount: 0,
      proposals: req3Proposals.map((p) => p._id),
    },
  ]);

  await Proposal.create([...req1Proposals, ...req2Proposals, ...req3Proposals]);

  // 3. Create Immutable Booking Records (including replacement lineage for Event 1)
  await Booking.create([
    {
      _id: IDS.booking1_old,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      clientId: 'client-1',
      clientName: 'Aarav Patel',
      professionalId: 'pro-5',
      professionalName: 'Kavya Nair',
      quoteAmount: 196000,
      status: 'CANCELLED',
      previousBookingId: null,
      reassignmentNumber: 0,
      cancellationReason: 'Lead broadcast engineer unavailable due to overlapping international broadcast.',
      cancelledBy: 'pro-5',
      cancelledByRole: 'PROFESSIONAL',
      cancelledAt: daysAgo(6),
      createdAt: daysAgo(10),
    },
    {
      _id: IDS.booking1_new,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_2,
      clientId: 'client-1',
      clientName: 'Aarav Patel',
      professionalId: 'pro-1',
      professionalName: 'Ananya Rao',
      quoteAmount: 185000,
      status: 'BOOKED',
      previousBookingId: IDS.booking1_old,
      reassignmentNumber: 1,
      createdAt: daysAgo(5),
    },
    {
      _id: IDS.booking3_active,
      requirementId: IDS.req3,
      proposalId: IDS.prop3_1,
      clientId: 'client-2',
      clientName: 'Neha Gupta',
      professionalId: 'pro-2',
      professionalName: 'Vikram Mehta',
      quoteAmount: 245000,
      status: 'BOOKED',
      previousBookingId: null,
      reassignmentNumber: 0,
      createdAt: daysAgo(4),
    },
  ]);

  // 4. Create Two-Party Cancellation Requests (1 ACCEPTED on Req 1, 1 PENDING on Req 3)
  await CancellationRequest.create([
    {
      _id: IDS.cancelReq1,
      bookingId: IDS.booking1_old,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      requestedBy: 'pro-5',
      requestedByName: 'Kavya Nair',
      requestedByRole: 'PROFESSIONAL',
      respondedBy: 'client-1',
      respondedByName: 'Aarav Patel',
      reason: 'Lead broadcast engineer unavailable due to overlapping international broadcast.',
      explanation: 'We want to ensure zero risk to your keynote livestream and recommend releasing the slot early.',
      responseReason: 'Accepted early release so we can confirm an alternate Bengaluru crew.',
      status: 'ACCEPTED',
      createdAt: daysAgo(7),
      respondedAt: daysAgo(6),
    },
    {
      _id: IDS.cancelReq3,
      bookingId: IDS.booking3_active,
      requirementId: IDS.req3,
      proposalId: IDS.prop3_1,
      requestedBy: 'pro-2',
      requestedByName: 'Vikram Mehta',
      requestedByRole: 'PROFESSIONAL',
      reason: 'Custom chandelier rigging permit delayed by heritage venue conservation board.',
      explanation: 'We can release the booking cleanly so you may select another floral & staging team if preferred.',
      status: 'PENDING',
      createdAt: daysAgo(1),
    },
  ]);

  // 5. Append-only BookingHistory (create only if missing)
  const historyEntries = [
    {
      _id: IDS.hist1,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      professionalId: 'pro-5',
      professionalName: 'Kavya Nair',
      quoteAmount: 196000,
      action: 'BOOKED',
      bookingType: 'INITIAL',
      reason: 'Initial professional selected',
      performedBy: 'client-1',
      performedByRole: 'CLIENT',
      performedByName: 'Aarav Patel',
      createdAt: daysAgo(10),
    },
    {
      _id: IDS.hist2,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      professionalId: 'pro-5',
      professionalName: 'Kavya Nair',
      quoteAmount: 196000,
      action: 'CANCELLED',
      bookingType: 'CANCELLATION',
      reason: 'Lead broadcast engineer unavailable due to overlapping international broadcast.',
      performedBy: 'pro-5',
      performedByRole: 'PROFESSIONAL',
      performedByName: 'Kavya Nair',
      createdAt: daysAgo(6),
    },
    {
      _id: IDS.hist3,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_2,
      professionalId: 'pro-1',
      professionalName: 'Ananya Rao',
      quoteAmount: 185000,
      action: 'BOOKED',
      bookingType: 'REASSIGNMENT',
      reason: 'Replacement professional confirmed after mutual cancellation',
      performedBy: 'client-1',
      performedByRole: 'CLIENT',
      performedByName: 'Aarav Patel',
      createdAt: daysAgo(5),
    },
    {
      _id: IDS.hist4,
      requirementId: IDS.req3,
      proposalId: IDS.prop3_1,
      professionalId: 'pro-2',
      professionalName: 'Vikram Mehta',
      quoteAmount: 245000,
      action: 'BOOKED',
      bookingType: 'INITIAL',
      reason: 'Initial professional selected',
      performedBy: 'client-2',
      performedByRole: 'CLIENT',
      performedByName: 'Neha Gupta',
      createdAt: daysAgo(4),
    },
  ];

  for (const item of historyEntries) {
    if (!(await BookingHistory.exists({ _id: item._id }))) {
      await BookingHistory.create(item);
    }
  }

  if (!(await CancellationReview.exists({ bookingHistoryId: IDS.hist2 }))) {
    await CancellationReview.create({
      bookingHistoryId: IDS.hist2,
      requirementId: IDS.req1,
      reviewStatus: 'REVIEWED',
      reviewNotes: 'Professional gave 50+ days notice; mutual release verified.',
      reviewedBy: 'admin-1',
      reviewedByName: 'Operations Admin',
      reviewedAt: daysAgo(5),
    });
  }

  if (!(await Dispute.exists({ _id: IDS.dispute1 }))) {
    await Dispute.create({
      _id: IDS.dispute1,
      requirementId: IDS.req1,
      proposalId: IDS.prop1_2,
      bookingId: IDS.booking1_new,
      raisedBy: 'client-1',
      raisedByName: 'Aarav Patel',
      raisedByRole: 'CLIENT',
      category: 'POLICY_OVERRIDE',
      subject: 'Restore reassignment quota after professional-initiated cancellation',
      description:
        'Since the initial professional initiated the cancellation 50 days prior to the summit, requesting admin confirmation that client reassignment quota remains protected.',
      status: 'OPEN',
    });
  }

  const auditEntries = [
    {
      _id: IDS.audit1,
      actorId: 'client-1',
      actorRole: 'CLIENT',
      actorName: 'Aarav Patel',
      adminId: 'client-1',
      adminName: 'Aarav Patel',
      action: 'CANCELLATION_ACCEPTED',
      entityType: 'CancellationRequest',
      entityId: IDS.cancelReq1.toString(),
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      bookingId: IDS.booking1_old,
      cancellationRequestId: IDS.cancelReq1,
      previousState: { bookingStatus: 'BOOKED' },
      newState: { bookingStatus: 'CANCELLED' },
      reason: 'Accepted early release so we can confirm an alternate Bengaluru crew.',
      createdAt: daysAgo(6),
    },
    {
      _id: IDS.audit2,
      actorId: 'client-1',
      actorRole: 'CLIENT',
      actorName: 'Aarav Patel',
      adminId: 'client-1',
      adminName: 'Aarav Patel',
      action: 'BOOKING_REPLACED',
      entityType: 'Booking',
      entityId: IDS.booking1_new.toString(),
      requirementId: IDS.req1,
      proposalId: IDS.prop1_2,
      bookingId: IDS.booking1_new,
      previousState: { previousBookingId: IDS.booking1_old.toString() },
      newState: { bookingStatus: 'BOOKED', reassignmentNumber: 1 },
      reason: 'Selected replacement professional Ananya Rao after mutual cancellation.',
      createdAt: daysAgo(5),
    },
    {
      _id: IDS.audit3,
      actorId: 'admin-1',
      actorRole: 'ADMIN',
      actorName: 'Operations Admin',
      adminId: 'admin-1',
      adminName: 'Operations Admin',
      action: 'REVIEW_CANCELLATION',
      entityType: 'BookingHistory',
      entityId: IDS.hist2.toString(),
      requirementId: IDS.req1,
      proposalId: IDS.prop1_1,
      bookingHistoryId: IDS.hist2,
      reason: 'Professional gave 50+ days notice; mutual release verified.',
      createdAt: daysAgo(5),
    },
  ];

  for (const entry of auditEntries) {
    if (!(await AdminAuditLog.exists({ _id: entry._id }))) {
      await AdminAuditLog.create(entry);
    }
  }
}

async function runSeed() {
  const reset =
    process.argv.includes('--reset') || process.env.SEED_RESET === 'true';
  try {
    await connectDatabase();
    await seedDatabase({ reset });
    console.log(
      reset
        ? 'Database cleared and seeded successfully'
        : 'Seed data created/verified successfully',
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((error) => {
    console.error('Failed to seed database:', error);
    process.exitCode = 1;
  });
}

module.exports = {
  SEED_USERS,
  clearDatabase,
  seedDatabase,
};
