const express = require('express');
const { signup, login, refresh, logout } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const { loginLimiter, signupLimiter } = require('../middleware/rateLimiter');
const { validateSignup, validateLogin } = require('../middleware/validate');
const passport = require('passport');
const { generateAccessToken, generateRefreshToken } = require('../utils/generateToken');

const router = express.Router();

router.post('/signup', signupLimiter, validateSignup, signup);
router.post('/login', loginLimiter, validateLogin, login);
router.post('/refresh', refresh);
router.post('/logout', authMiddleware, logout);

// Google OAuth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get(
  '/google/callback',
  passport.authenticate('google', {
    session: false,
    failureRedirect: 'http://localhost:5173/login?error=google_failed',
  }),
  async (req, res) => {
    try {
      const user = req.user;
      const accessToken = generateAccessToken(user._id.toString());
      const refreshToken = generateRefreshToken(user._id.toString());

      user.refreshToken = refreshToken;
      await user.save();

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      res.redirect(
        `${frontendUrl}/auth/callback?token=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&userId=${user._id.toString()}`
      );
    } catch (err) {
      console.error('Google callback error:', err);
      res.redirect('http://localhost:5173/login?error=google_failed');
    }
  }
);

module.exports = router;
