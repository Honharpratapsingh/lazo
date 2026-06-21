const express = require('express');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/**
 * GET /api/users/me
 * Returns the currently authenticated user's profile.
 */
router.get('/me', async (req, res) => {
  try {
    const user = await User.findById(req.user.id, {
      password: 0,
      refreshToken: 0,
      __v: 0,
    });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch profile' });
  }
});

/**
 * GET /api/users
 * Returns all users except the logged-in user.
 */
router.get('/', async (req, res) => {
  console.log(`[Backend] GET /api/users hit by user ${req.user?.id}`);
  try {
    const users = await User.find(
      { _id: { $ne: req.user.id } },
      { password: 0, refreshToken: 0, __v: 0 }
    ).sort({ name: 1 });

    res.json({
      success: true,
      data: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

/**
 * GET /api/users/search?q=
 * Filters users by name or email (case-insensitive).
 */
router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) {
      return res.json({ success: true, data: [] });
    }

    const regex = new RegExp(q, 'i');
    const users = await User.find(
      {
        _id: { $ne: req.user.id },
        $or: [{ name: regex }, { email: regex }],
      },
      { password: 0, refreshToken: 0, __v: 0 }
    )
      .sort({ name: 1 })
      .limit(20);

    res.json({
      success: true,
      data: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Search failed' });
  }
});

module.exports = router;
