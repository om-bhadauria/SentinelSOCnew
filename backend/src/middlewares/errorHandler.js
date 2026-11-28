const logger = require('../utils/logger');
const config = require('../config');

const errorHandler = (err, req, res, next) => {
  const correlationId = req.correlationId || 'unknown';
  logger.error({ err: err.message, stack: err.stack, correlationId, path: req.path }, 'Request error');

  const status = err.status || 500;
  const response = {
    error: err.message || 'Internal Server Error',
    correlationId,
  };

  if (config.env !== 'production' && err.stack) {
    response.stack = err.stack;
  }

  res.status(status).json(response);
};

module.exports = { errorHandler };
