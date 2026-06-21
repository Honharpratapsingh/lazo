const rateLimit = require('express-rate-limit');

const isTest = process.env.NODE_ENV === 'test';

/** Limit brute-force on login: 5 attempts / 15 minutes / IP */
const loginLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 5,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        res.status(429).json({
          success: false,
          message: 'Too many login attempts from this IP, please try again after 15 minutes',
        });
      },
    });

/** Limit account spam: 10 signups / hour / IP */
const signupLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 60 * 60 * 1000,
      max: 10,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        res.status(429).json({
          success: false,
          message: 'Too many signup attempts from this IP, please try again after one hour',
        });
      },
    });

/** Limit story creation: 20 stories / hour / IP */
const storyLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 60 * 60 * 1000,
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        res.status(429).json({
          success: false,
          message: 'Too many stories created from this IP, please try again after one hour',
        });
      },
    });

module.exports = { loginLimiter, signupLimiter, storyLimiter };
