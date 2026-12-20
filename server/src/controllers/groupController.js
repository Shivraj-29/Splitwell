const Group = require('../models/Group');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const group = await Group.create({ name: req.body.name, createdBy: req.user._id, members: [req.user._id] });
  await group.populate('members', 'name email');
  res.status(201).json(group);
});

exports.list = asyncHandler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).sort({ createdAt: -1 }).populate('members', 'name email');
  res.json(groups);
});

exports.get = asyncHandler(async (req, res) => {
  await req.group.populate('members', 'name email');
  res.json(req.group);
});

exports.addMember = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) throw new AppError('No registered user with that email. Ask them to sign up first.', 404);
  if (req.group.members.some((m) => m.equals(user._id))) throw new AppError('Already a member of this group', 409);
  req.group.members.push(user._id);
  await req.group.save();
  await req.group.populate('members', 'name email');
  res.status(201).json(req.group);
});
