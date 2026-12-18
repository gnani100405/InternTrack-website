const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const passwordResetMailer = require('../services/passwordResetMailer');
const asyncHandler = require('../middleware/asyncHandler');

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email };
}

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) return res.status(409).json({ message: 'An account with this email already exists' });

  const user = await User.create({ name, email, password });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  // Same message for "no such user" and "wrong password" so emails can't be probed
  if (!user || !(await user.matchesPassword(password))) {
    return res.status(401).json({ message: 'Incorrect email or password' });
  }
  res.json({ token: signToken(user._id), user: publicUser(user) });
});

exports.requestPasswordReset = asyncHandler(async (req, res) => {
  if (!passwordResetMailer.isConfigured() && !passwordResetMailer.isDevelopmentLinkEnabled()) {
    return res.status(503).json({ message: 'Password reset email is not configured. Contact the administrator.' });
  }

  const user = await User.findOne({ email: req.body.email.toLowerCase() });
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    try {
      await passwordResetMailer.sendPasswordResetEmail(user.email, token);
    } catch (mailError) {
      await User.updateOne(
        { _id: user._id },
        { $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1 } }
      );
      console.error('Password reset email delivery failed:', mailError.code || 'SMTP_ERROR');
    }
  }

  res.json({ message: 'If an account exists for that email, reset instructions will be sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
  const passwordHash = await bcrypt.hash(req.body.password, 12);
  const result = await User.updateOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  }, {
    $set: { password: passwordHash },
    $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1 },
  }, { runValidators: true });

  if (!result.modifiedCount) {
    return res.status(400).json({ message: 'This reset link is invalid or has expired. Request a new one.' });
  }

  res.json({ message: 'Your password has been reset. You can now sign in.' });
});

exports.me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: 'Account no longer exists' });
  res.json({ user: publicUser(user) });
});
