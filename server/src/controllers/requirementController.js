const { PROPOSAL_STATUSES, REQUIREMENT_STATUSES } = require('../constants/bookingRules');
const bookingHistoryService = require('../services/bookingHistoryService');
const proposalService = require('../services/proposalService');
const requirementService = require('../services/requirementService');

function invalidQuery(res, name, allowedValues) {
  const allowedMessage = allowedValues ? ` Must be one of: ${allowedValues.join(', ')}.` : '';
  return res.status(400).json({
    success: false,
    message: `Invalid ${name} query parameter.${allowedMessage}`,
  });
}

function getStringQuery(req, res, name, allowedValues) {
  const value = req.query[name];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return invalidQuery(res, name, allowedValues);
  }

  const normalizedValue = value.trim();
  if (allowedValues && !allowedValues.includes(normalizedValue)) {
    return invalidQuery(res, name, allowedValues);
  }

  return normalizedValue;
}

function getMetadata(req, res) {
  res.json({
    success: true,
    data: requirementService.getRequirementMetadata(),
  });
}

async function createRequirement(req, res) {
  const data = await requirementService.createRequirement(req.body || {}, req.user);
  res.status(201).json({
    success: true,
    message: 'Event requirement created successfully.',
    data,
  });
}

async function updateRequirement(req, res) {
  const data = await requirementService.updateRequirement(
    req.params.id,
    req.body || {},
    req.user,
  );
  res.json({
    success: true,
    message: 'Event requirement updated successfully.',
    data,
  });
}

async function getRequirements(req, res) {
  const filters = {};
  for (const name of ['city', 'category', 'status', 'clientId', 'tag']) {
    const value = getStringQuery(
      req,
      res,
      name,
      name === 'status' ? REQUIREMENT_STATUSES : undefined,
    );
    if (res.headersSent) {
      return;
    }
    if (value !== undefined) {
      filters[name] = value;
    }
  }

  const data = await requirementService.getRequirements(filters, req.user);
  res.json({ success: true, data });
}

async function getRequirement(req, res) {
  const data = await requirementService.getRequirementById(req.params.id, req.user);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

async function getRequirementProposals(req, res) {
  const status = getStringQuery(req, res, 'status', PROPOSAL_STATUSES);
  if (res.headersSent) {
    return;
  }

  const data = await requirementService.getProposalsByRequirementId(
    req.params.id,
    status,
    req.user,
  );
  if (data === null) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

async function submitRequirementProposal(req, res) {
  const data = await proposalService.submitProposal(req.params.id, req.body || {}, req.user);
  res.status(201).json({
    success: true,
    message: 'Proposal submitted successfully.',
    data,
  });
}

async function getRequirementHistory(req, res) {
  const data = await bookingHistoryService.getByRequirementId(req.params.id, req.user);
  if (data === null) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

module.exports = {
  createRequirement,
  getMetadata,
  getRequirement,
  getRequirementHistory,
  getRequirementProposals,
  getRequirements,
  submitRequirementProposal,
  updateRequirement,
};
