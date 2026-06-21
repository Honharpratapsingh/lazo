const rateLimit = require('express-rate-limit');

/**
 * AI endpoint rate limiter.
 * Uses req.user.id (set by authMiddleware) as the key
 * to avoid IPv6 issues with IP-based limiting.
 */
const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 15,             // 15 requests per minute per user
  keyGenerator: (req) => req.user?.id || 'anonymous',
  message: {
    success: false,
    message: 'Too many AI requests. Please wait a moment before trying again.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = aiRateLimiter;
