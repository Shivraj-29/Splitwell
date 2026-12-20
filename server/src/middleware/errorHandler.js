const AppError = require('../utils/AppError');

exports.notFound = (req, res, next) => next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));

// Central error handler: every error leaves the API as { message, details? } JSON.
// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Malformed JSON body'; }
  else if (err.code === 11000) { status = 409; message = 'That value already exists'; }
  else if (err.name === 'ValidationError') { status = 400; }
  else if (err.name === 'CastError') { status = 400; message = 'Invalid id'; }
  if (status >= 500) { console.error(err); message = 'Internal server error'; }
  res.status(status).json({ message, ...(err.details ? { details: err.details } : {}) });
};
