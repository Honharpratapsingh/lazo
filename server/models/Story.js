const mongoose = require('mongoose');

const storySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  userName: {
    type: String,
  },
  userAvatar: {
    type: String,
  },
  mediaUrl: {
    type: String,
    default: '',
  },
  mediaType: {
    type: String, // 'image', 'video', or 'text'
    enum: ['image', 'video', 'text'],
    required: true,
  },
  backgroundStyle: {
    type: String,
    default: 'linear-gradient(135deg, #FF6B6B, #556270)',
  },
  caption: {
    type: String,
    maxLength: 150,
  },
  viewers: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    userName: {
      type: String,
    },
    viewedAt: {
      type: Date,
      default: Date.now,
    }
  }],
  reactions: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    userName: String,
    emoji: String,
    createdAt: {
      type: Date,
      default: Date.now,
    }
  }],
  expiresAt: {
    type: Date,
    default: () => Date.now() + 24 * 60 * 60 * 1000, // 24 hours from creation
  }
}, { timestamps: true });

module.exports = mongoose.model('Story', storySchema);
