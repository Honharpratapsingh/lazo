const express = require('express');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

// ── Avatar upload multer setup ──────────────────────────────────────────
const avatarDir = path.join(__dirname, '../uploads/avatars');
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, avatarDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(6).toString('hex');
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const avatarFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPG, PNG, and WebP images are allowed'), false);
  }
};

const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: avatarFilter,
});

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
        settings: user.settings || {},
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
        avatar: u.avatar || null,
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
        avatar: u.avatar || null,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Search failed' });
  }
});

/**
 * POST /api/users/upload-avatar
 * Uploads avatar image. Max 5MB. JPG/PNG/WebP only.
 */
router.post('/upload-avatar', avatarUpload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded or invalid file type' });
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    await User.findByIdAndUpdate(req.user.id, { avatar: avatarUrl });

    res.json({ success: true, avatarUrl });
  } catch (err) {
    console.error('upload-avatar error:', err);
    res.status(500).json({ success: false, message: 'Failed to upload avatar' });
  }
});

/**
 * PUT /api/users/profile
 * Updates user name.
 */
router.put('/profile', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Name must be at least 2 characters' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { name: name.trim() },
      { new: true, select: '-password -refreshToken -__v' }
    );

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
        settings: user.settings || {},
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('update profile error:', err);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
});

/**
 * PUT /api/users/settings
 * Updates user settings.
 */
router.put('/settings', async (req, res) => {
  try {
    const allowedKeys = [
      'theme', 'fontSize', 'fontFamily',
      'messageSound', 'notificationsEnabled', 'enterToSend', 'language',
    ];

    const update = {};
    for (const key of allowedKeys) {
      if (req.body[key] !== undefined) {
        update[`settings.${key}`] = req.body[key];
      }
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid settings provided' });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true, select: '-password -refreshToken -__v' }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: user.settings });
  } catch (err) {
    console.error('update settings error:', err);
    res.status(500).json({ success: false, message: 'Failed to update settings' });
  }
});

/**
 * PUT /api/users/change-password
 * Changes user password.
 */
router.put('/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password required' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (!user.password) {
      return res.status(400).json({ success: false, message: 'Cannot change password for Google-only accounts' });
    }

    const bcrypt = require('bcryptjs');
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (err) {
    console.error('change-password error:', err);
    res.status(500).json({ success: false, message: 'Failed to change password' });
  }
});

module.exports = router;
