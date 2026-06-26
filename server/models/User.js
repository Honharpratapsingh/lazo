const mongoose = require('mongoose');

/**
 * Application user — credentials and refresh token storage for JWT rotation.
 */
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    minlength: 2,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: function () { return !this.googleId; },
    minlength: 8,
  },
  googleId: {
    type: String,
    default: null,
  },
  avatar: {
    type: String,
    default: null,
  },
  settings: {
    theme: { type: String, default: 'dark' },
    fontSize: { type: String, default: 'medium' },
    fontFamily: { type: String, default: 'inter' },
    messageSound: { type: Boolean, default: true },
    notificationsEnabled: { type: Boolean, default: true },
    enterToSend: { type: Boolean, default: true },
    language: { type: String, default: 'en' },
  },
  refreshToken: {
    type: String,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('User', userSchema);
