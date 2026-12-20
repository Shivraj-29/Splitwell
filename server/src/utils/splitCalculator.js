const AppError = require('./AppError');

// All money is stored as integer paise (1 rupee = 100 paise) to avoid float rounding bugs.

// Splits `amount` equally. Leftover paise go one-by-one to the first participants,
// so the shares always add up exactly to `amount`. e.g. 1000 / 3 -> 334, 333, 333.
function splitEqually(amount, userIds) {
  if (!Number.isInteger(amount) || amount <= 0) throw new AppError('Amount must be a positive integer (paise)');
  if (!userIds.length) throw new AppError('At least one participant is required');
  const base = Math.floor(amount / userIds.length);
  let remainder = amount - base * userIds.length;
  return userIds.map((user) => ({ user, share: base + (remainder-- > 0 ? 1 : 0) }));
}

// Checks a custom split: no duplicates, no negatives, and the shares must sum to the amount.
function validateCustomSplits(amount, splits) {
  if (!splits.length) throw new AppError('At least one participant is required');
  const ids = new Set(splits.map((s) => String(s.user)));
  if (ids.size !== splits.length) throw new AppError('Duplicate participants in split');
  for (const s of splits) {
    if (!Number.isInteger(s.share) || s.share < 0) throw new AppError('Shares must be non-negative integers (paise)');
  }
  const total = splits.reduce((sum, s) => sum + s.share, 0);
  if (total !== amount) throw new AppError(`Custom shares total ${total} but the expense amount is ${amount}`);
  return splits;
}

module.exports = { splitEqually, validateCustomSplits };
