// Error with an HTTP status so controllers can simply `throw new AppError(...)`.
class AppError extends Error {
  constructor(message, status = 400, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
module.exports = AppError;
