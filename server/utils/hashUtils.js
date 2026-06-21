const crypto = require('crypto');

/**
 * SHA-256 digest of UTF-8 text as lowercase hex (64 chars).
 */
function generateHash(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

/**
 * Compares text to a stored SHA-256 hex hash (timing-safe when hash is valid hex).
 */
function verifyHash(text, hash) {
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/i.test(hash)) {
    return false;
  }
  const computed = generateHash(text);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(computed, 'hex'),
      Buffer.from(hash, 'hex')
    );
  } catch {
    return false;
  }
}

module.exports = { generateHash, verifyHash };
