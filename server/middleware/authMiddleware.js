const jwt = require('jsonwebtoken');

/**
 * Requires `Authorization: Bearer <accessToken>`.
 * Sets req.user = { id } from the verified payload.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access token required',
    });
  }

  const token = authHeader.slice(7);

  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = { id: decoded.userId };
    next();
  } catch {
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired access token',
    });
  }
}

module.exports = authMiddleware;
