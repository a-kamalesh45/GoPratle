const mongoose = require('mongoose');

function validateObjectId(parameterName, resourceName, source = 'params') {
  return function objectIdValidator(req, res, next) {
    if (!mongoose.isObjectIdOrHexString(req[source][parameterName])) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${resourceName} ID.`,
      });
    }

    next();
  };
}

module.exports = validateObjectId;
