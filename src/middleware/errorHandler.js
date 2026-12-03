const { ZodError } = require('zod');
const config = require('../config');
const { AppError } = require('../utils/errors');

const notFound = (req, res, next) => next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';
  let details;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body too large';
  } else if (err.name === 'TokenExpiredError') {
    status = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Token expired';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    status = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid token';
  } else if (err.code === 'P2002') {
    status = 409;
    code = 'CONFLICT';
    message = 'Unique constraint violated';
  } else if (err.code === 'P2025') {
    status = 404;
    code = 'NOT_FOUND';
    message = 'Record not found';
  }

  if (status >= 500 && config.env !== 'test') console.error(err);
  if (res.headersSent) return next(err);

  res.status(status).json({ success: false, error: { code, message, ...(details ? { details } : {}) } });
}

module.exports = { notFound, errorHandler };
