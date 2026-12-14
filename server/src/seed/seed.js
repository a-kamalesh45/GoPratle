const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const BookingHistory = require('../models/BookingHistory');
const Proposal = require('../models/Proposal');
const Requirement = require('../models/Requirement');

const seedRequirements = [
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000001'),
    title: 'Annual Technology Leadership Summit',
    category: 'Corporate Conference',
    city: 'Bengaluru',
    eventStartTime: new Date('2027-03-20T09:00:00.000Z'),
    professionals: [
      ['Ananya Rao', 185000],
      ['Vikram Mehta', 172500],
      ['Kavya Nair', 196000],
      ['Arjun Desai', 181000],
    ],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000002'),
    title: 'Mehra Family Wedding Reception',
    category: 'Wedding',
    city: 'Jaipur',
    eventStartTime: new Date('2027-02-14T13:00:00.000Z'),
    professionals: [
      ['Ritika Sharma', 245000],
      ['Kabir Khanna', 228000],
      ['Meera Iyer', 260000],
      ['Dev Malhotra', 239500],
      ['Pooja Kulkarni', 251000],
    ],
  },
  {
    _id: new mongoose.Types.ObjectId('650000000000000000000003'),
    title: 'Monsoon Sounds Live Music Festival',
    category: 'Music Festival',
    city: 'Mumbai',
    eventStartTime: new Date('2027-07-18T15:00:00.000Z'),
    professionals: [
      ['Sana Fernandes', 320000],
      ['Rohan Kapoor', 298000],
      ['Ishita Banerjee', 335000],
      ['Nikhil Menon', 310000],
    ],
  },
];

function createProposalId(requirementIndex, proposalIndex) {
  const suffix = String(requirementIndex + 1) + String(proposalIndex + 1).padStart(3, '0');
  return new mongoose.Types.ObjectId(`66000000000000000000${suffix}`);
}

function createHistoryId(requirementIndex) {
  return new mongoose.Types.ObjectId(
    `67000000000000000000${String(requirementIndex + 1).padStart(4, '0')}`,
  );
}

async function seedDatabase() {
  const requirementIds = seedRequirements.map(({ _id }) => _id);

  await Proposal.deleteMany({ requirementId: { $in: requirementIds } });
  await Requirement.deleteMany({ _id: { $in: requirementIds } });

  for (const [requirementIndex, requirementData] of seedRequirements.entries()) {
    const requirement = await Requirement.create({
      _id: requirementData._id,
      title: requirementData.title,
      category: requirementData.category,
      city: requirementData.city,
      eventStartTime: requirementData.eventStartTime,
      status: 'BOOKED',
    });

    const proposals = await Proposal.create(
      requirementData.professionals.map(([professionalName, quoteAmount], proposalIndex) => ({
        _id: createProposalId(requirementIndex, proposalIndex),
        requirementId: requirement._id,
        professionalName,
        quoteAmount,
        status: proposalIndex === 0 ? 'BOOKED' : 'ACTIVE',
      })),
    );

    requirement.proposals = proposals.map(({ _id }) => _id);
    await requirement.save();

    const bookedProposal = proposals[0];
    const historyId = createHistoryId(requirementIndex);
    const existingHistory = await BookingHistory.exists({ _id: historyId });
    if (!existingHistory) {
      await BookingHistory.create({
        _id: historyId,
        requirementId: requirement._id,
        proposalId: bookedProposal._id,
        professionalName: bookedProposal.professionalName,
        quoteAmount: bookedProposal.quoteAmount,
        action: 'BOOKED',
        performedBy: 'seed',
      });
    }
  }
}

async function runSeed() {
  try {
    await connectDatabase();
    await seedDatabase();
    console.log('Seed data created successfully');
  } finally {
    await mongoose.disconnect();
  }
}

runSeed().catch((error) => {
  console.error('Failed to seed database:', error);
  process.exitCode = 1;
});