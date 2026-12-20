const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { splitEqually, validateCustomSplits } = require('../utils/splitCalculator');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Turns the validated request body into the fields we store, enforcing business rules.
function buildExpenseData(group, body) {
  const members = new Set(group.members.map(String));
  if (!members.has(body.paidBy)) throw new AppError('The payer must be a member of this group');
  const splits =
    body.splitType === 'equal'
      ? splitEqually(body.amount, [...new Set(body.participants)])
      : validateCustomSplits(body.amount, body.splits);
  if (splits.some((s) => !members.has(String(s.user)))) throw new AppError('All participants must be members of this group');
  return { description: body.description, amount: body.amount, paidBy: body.paidBy, splitType: body.splitType, splits };
}

async function findExpense(req) {
  const { expenseId } = req.params;
  if (!mongoose.isValidObjectId(expenseId)) throw new AppError('Invalid expense id', 400);
  const expense = await Expense.findOne({ _id: expenseId, group: req.group._id });
  if (!expense) throw new AppError('Expense not found', 404);
  if (!expense.createdBy.equals(req.user._id)) throw new AppError('Only the person who added this expense can change it', 403);
  return expense;
}

exports.list = asyncHandler(async (req, res) => {
  const filter = { group: req.group._id };
  if (req.query.q) filter.description = { $regex: escapeRegex(String(req.query.q)), $options: 'i' };
  if (req.query.member && mongoose.isValidObjectId(req.query.member))
    filter.$or = [{ paidBy: req.query.member }, { 'splits.user': req.query.member }];
  const expenses = await Expense.find(filter).sort({ createdAt: -1 }).populate('paidBy', 'name');
  res.json(expenses);
});

exports.create = asyncHandler(async (req, res) => {
  const data = buildExpenseData(req.group, req.body);
  const expense = await Expense.create({ ...data, group: req.group._id, createdBy: req.user._id });
  await expense.populate('paidBy', 'name');
  res.status(201).json(expense);
});

exports.update = asyncHandler(async (req, res) => {
  const expense = await findExpense(req);
  expense.set(buildExpenseData(req.group, req.body));
  await expense.save();
  await expense.populate('paidBy', 'name');
  res.json(expense);
});

exports.remove = asyncHandler(async (req, res) => {
  const expense = await findExpense(req);
  await expense.deleteOne();
  res.status(204).end();
});
