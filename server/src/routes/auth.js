const router = require('express').Router();
const { body } = require('express-validator');
const { rateLimit } = require('express-rate-limit');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { register, login, requestPasswordReset, resetPassword, me } = require('../controllers/authController');

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many reset requests. Try again in 15 minutes.' },
});

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 60 }).withMessage('Name must be 60 characters or fewer'),
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validate,
  register
);

router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Enter a valid email address'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.post(
  '/forgot-password',
  passwordResetLimiter,
  [body('email').trim().isEmail().withMessage('Enter a valid email address')],
  validate,
  requestPasswordReset
);

router.post(
  '/reset-password',
  [
    body('token').isString().isLength({ min: 64, max: 64 }).isHexadecimal().withMessage('Reset link is invalid'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  validate,
  resetPassword
);

router.get('/me', requireAuth, me);

module.exports = router;
