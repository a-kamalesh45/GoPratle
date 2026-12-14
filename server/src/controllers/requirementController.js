const bookingHistoryService = require('../services/bookingHistoryService');
const requirementService = require('../services/requirementService');

const requirementStatuses = ['OPEN', 'BOOKED', 'COMPLETED'];
const proposalStatuses = ['ACTIVE', 'BOOKED', 'CANCELLED', 'REPLACED'];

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

async function getRequirements(req, res) {
  const filters = {};
  for (const name of ['city', 'category', 'status']) {
    const value = getStringQuery(
      req,
      res,
      name,
      name === 'status' ? requirementStatuses : undefined,
    );
    if (res.headersSent) {
      return;
    }
    if (value !== undefined) {
      filters[name] = value;
    }
  }

  const data = await requirementService.getRequirements(filters);
  res.json({ success: true, data });
}

async function getRequirement(req, res) {
  const data = await requirementService.getRequirementById(req.params.id);
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

async function getRequirementProposals(req, res) {
  const status = getStringQuery(req, res, 'status', proposalStatuses);
  if (res.headersSent) {
    return;
  }

  const data = await requirementService.getProposalsByRequirementId(
    req.params.id,
    status,
  );
  if (data === null) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

async function getRequirementHistory(req, res) {
  const data = await bookingHistoryService.getByRequirementId(req.params.id);
  if (data === null) {
    return res.status(404).json({
      success: false,
      message: 'Requirement not found.',
    });
  }

  res.json({ success: true, data });
}

module.exports = {
  getRequirement,
  getRequirementHistory,
  getRequirementProposals,
  getRequirements,
};