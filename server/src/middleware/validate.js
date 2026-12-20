const AppError = require('../utils/AppError');

// validate(schema) parses req.body with zod and replaces it with the cleaned data.
module.exports = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError('Validation failed', 400, details));
  }
  req.body = result.data;
  next();
};
