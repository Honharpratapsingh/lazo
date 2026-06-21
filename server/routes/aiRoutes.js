const express = require('express');
const router = express.Router();
const { assistMessage } = require('../controllers/aiController');
const authMiddleware = require('../middleware/authMiddleware');
const aiRateLimiter = require('../middleware/aiRateLimiter');

// POST /api/ai/assist - Get AI assistance for message
router.post('/assist', authMiddleware, aiRateLimiter, assistMessage);

module.exports = router;
