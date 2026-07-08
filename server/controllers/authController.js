const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { generateAccessToken, generateRefreshToken } = require('../utils/generateToken');

const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12;

/**
 * Public user shape — never includes password.
 */
function toPublicUser(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    avatar: doc.avatar || null,
  };
}

/** POST /api/auth/signup */
async function signup(req, res) {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const hashedPassword = await bcrypt.hash(password, saltRounds);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    const accessToken = generateAccessToken(user._id.toString());
    const refreshToken = generateRefreshToken(user._id.toString());

    user.refreshToken = refreshToken;
    await user.save();

    return res.status(201).json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: toPublicUser(user),
      },
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }
    console.error('signup error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not create account',
    });
  }
}

/** POST /api/auth/login */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const accessToken = generateAccessToken(user._id.toString());
    const refreshToken = generateRefreshToken(user._id.toString());

    user.refreshToken = refreshToken;
    await user.save();

    return res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: toPublicUser(user),
      },
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not sign in',
    });
  }
}

/** POST /api/auth/refresh */
async function refresh(req, res) {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken || typeof refreshToken !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required',
      });
    }

    const user = await User.findOne({ refreshToken });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired refresh token',
      });
    }

    if (decoded.userId !== user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    const accessToken = generateAccessToken(user._id.toString());
    const newRefreshToken = generateRefreshToken(user._id.toString());

    user.refreshToken = newRefreshToken;
    await user.save();

    return res.json({
      success: true,
      data: {
        accessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (err) {
    console.error('refresh error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not refresh session',
    });
  }
}

/** POST /api/auth/logout — requires valid access token */
async function logout(req, res) {
  try {
    await User.findByIdAndUpdate(req.user.id, { $set: { refreshToken: null } });

    return res.json({
      success: true,
      message: 'Logged out',
    });
  } catch (err) {
    console.error('logout error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not log out',
    });
  }
}

module.exports = { signup, login, refresh, logout };
