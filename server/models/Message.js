const mongoose = require('mongoose');

/**
 * Direct message between two users; supports integrity hash and soft delete.
 */
const messageSchema = new mongoose.Schema({
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
    default: null,
  },
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null,
  },
  message: {
    type: String,
    required: true,
  },
  iv: {
    type: String,
    default: '',
  },
  hash: {
    type: String,
    default: '',
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  readAt: {
    type: Date,
    default: null,
  },
  selfDestruct: {
    type: Boolean,
    default: false,
  },
  destructAfter: {
    type: Number,
    default: null,
  },
  isDeleted: {
    type: Boolean,
    default: false,
  },
  aiAssisted: {
    type: Boolean,
    default: false,
  },
  reactions: [{
    emoji: String,
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: String
  }],
  isFile: {
    type: Boolean,
    default: false,
  },
  fileUrl: { type: String, default: '' },
  fileName: { type: String, default: '' },
  fileType: { type: String, default: '' },
  fileSize: { type: Number, default: 0 },
  replyToStoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    default: null,
  },
  replyToStoryMedia: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

messageSchema.index({ senderId: 1, receiverId: 1, groupId: 1, createdAt: 1 });

module.exports = mongoose.model('Message', messageSchema);
