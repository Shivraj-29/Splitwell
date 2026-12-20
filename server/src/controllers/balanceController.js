const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { computeBalances } = require('../utils/balances');
const { suggestSettlements } = require('../utils/settleUp');

exports.balances = asyncHandler(async (req, res) => {
  const group = await req.group.populate('members', 'name email');
  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group._id }).lean(),
    Settlement.find({ group: group._id }).lean(),
  ]);
  const ids = group.members.map((m) => m._id);
  const net = computeBalances(ids, expenses, settlements);
  const byId = Object.fromEntries(group.members.map((m) => [String(m._id), { _id: m._id, name: m.name, email: m.email }]));
  res.json({
    totalSpent: expenses.reduce((sum, e) => sum + e.amount, 0),
    balances: ids.map((id) => ({ user: byId[String(id)], balance: net[String(id)] })),
    suggestions: suggestSettlements(net).map((s) => ({ from: byId[s.from], to: byId[s.to], amount: s.amount })),
  });
});

exports.listSettlements = asyncHandler(async (req, res) => {
  const settlements = await Settlement.find({ group: req.group._id })
    .sort({ createdAt: -1 })
    .populate('from', 'name')
    .populate('to', 'name');
  res.json(settlements);
});

exports.createSettlement = asyncHandler(async (req, res) => {
  const { from, to, amount } = req.body;
  const members = new Set(req.group.members.map(String));
  if (!members.has(from) || !members.has(to)) throw new AppError('Both people must be members of this group');
  if (from === to) throw new AppError('A payment needs two different people');
  const settlement = await Settlement.create({ group: req.group._id, from, to, amount, createdBy: req.user._id });
  res.status(201).json(settlement);
});
