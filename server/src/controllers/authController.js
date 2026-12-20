const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({ _id: u._id, name: u.name, email: u.email });
const googleClient = new OAuth2Client();

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.findOne({ email })) throw new AppError('An account with this email already exists', 409);
  const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email, Google-only account, and wrong password so we don't reveal which emails exist.
  if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
    throw new AppError('Invalid email or password', 401);
  }
  res.json({ token: signToken(user._id), user: publicUser(user) });
});

exports.google = asyncHandler(async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new AppError('Google sign-in is not configured on the server', 503);

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: req.body.credential,
      audience: clientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google token', 401);
  }

  if (!payload?.email || !payload.email_verified) {
    throw new AppError('Google account email is not verified', 401);
  }

  const email = payload.email.toLowerCase().trim();
  const googleId = payload.sub;

  let user = await User.findOne({ googleId });
  if (!user) {
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.googleId && existing.googleId !== googleId) {
        throw new AppError('This email is linked to another Google account', 409);
      }
      existing.googleId = googleId;
      await existing.save();
      user = existing;
    } else {
      const rawName = (payload.name || email.split('@')[0] || 'User').trim();
      const name = rawName.length < 2 ? `${rawName} User` : rawName.slice(0, 60);
      user = await User.create({ name, email, googleId });
    }
  }

  res.json({ token: signToken(user._id), user: publicUser(user) });
});

exports.me = (req, res) => res.json({ user: publicUser(req.user) });
