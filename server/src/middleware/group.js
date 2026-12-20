const mongoose = require('mongoose');
const Group = require('../models/Group');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

// Authorization: only members of a group can touch its data. Loads the group into req.group.
exports.requireMember = asyncHandler(async (req, res, next) => {
  const { groupId } = req.params;
  if (!mongoose.isValidObjectId(groupId)) throw new AppError('Invalid group id', 400);
  const group = await Group.findById(groupId);
  if (!group) throw new AppError('Group not found', 404);
  if (!group.members.some((m) => m.equals(req.user._id))) throw new AppError('You are not a member of this group', 403);
  req.group = group;
  next();
});
