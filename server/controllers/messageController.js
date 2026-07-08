const mongoose = require('mongoose');
const Message = require('../models/Message');
const User = require('../models/User');
const { generateHash } = require('../utils/hashUtils');
const { getSocketId } = require('../socket/userSocketMap');
const { getIO } = require('../socket/ioInstance');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + crypto.randomBytes(6).toString('hex');
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 
    'application/pdf', 'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 
    'application/zip', 'application/x-zip-compressed'
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: fileFilter
});

/**
 * POST /api/messages/upload
 */
function uploadFileHandler(req, res) {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded or invalid file type' });
  }
  
  const fileUrl = `/api/uploads/${req.file.filename}`;
  return res.status(201).json({
    success: true,
    data: {
      fileUrl,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size
    }
  });
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

/** Serialize message document for JSON (no password fields on this model). */
function messageToJSON(doc) {
  if (!doc) return null;
  const o = doc.toObject ? doc.toObject() : doc;
  o.id = o._id?.toString();
  delete o._id;
  delete o.__v;
  // If senderId was populated (object), extract sender info and flatten back to string
  if (o.senderId && typeof o.senderId === 'object' && o.senderId._id) {
    o.senderName = o.senderId.name || null;
    o.senderAvatar = o.senderId.avatar || null;
    o.senderId = o.senderId._id.toString();
  }
  return o;
}

/**
 * POST /api/messages/send
 */
async function sendMessage(req, res) {
  try {
    const senderId = req.user.id;
    const { 
      receiverId, groupId, message, iv = '', hash = '', 
      selfDestruct = false, destructAfter = null,
      isFile = false, fileUrl = '', fileName = '', fileType = '', fileSize = 0,
      replyToStoryId = null, replyToStoryMedia = ''
    } = req.body;

    if ((!receiverId || String(receiverId).trim() === '') && (!groupId || String(groupId).trim() === '')) {
      return res.status(400).json({
        success: false,
        message: 'receiverId or groupId is required',
      });
    }

    if (receiverId && !isValidObjectId(receiverId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid receiverId',
      });
    }

    if (groupId && !isValidObjectId(groupId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid groupId',
      });
    }

    if (replyToStoryId && !isValidObjectId(replyToStoryId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid replyToStoryId',
      });
    }

    if (!isFile && (message === undefined || message === null || String(message).trim() === '')) {
      return res.status(400).json({
        success: false,
        message: 'message is required',
      });
    }

    const text = String(message || '');
    if (text.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'message must be at most 2000 characters',
      });
    }

    const computedHash = hash || (text ? generateHash(text) : '');

    const saved = await Message.create({
      senderId,
      receiverId: receiverId || null,
      groupId: groupId || null,
      message: text,
      iv: String(iv || ''),
      hash: String(computedHash),
      selfDestruct: Boolean(selfDestruct),
      destructAfter:
        selfDestruct && destructAfter !== null && destructAfter !== undefined
          ? Number(destructAfter)
          : null,
      isFile: Boolean(isFile),
      fileUrl: String(fileUrl),
      fileName: String(fileName),
      fileType: String(fileType),
      fileSize: Number(fileSize),
      replyToStoryId: replyToStoryId || null,
      replyToStoryMedia: String(replyToStoryMedia || '')
    });

    return res.status(201).json({
      success: true,
      data: messageToJSON(saved),
    });
  } catch (err) {
    console.error('sendMessage error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not send message',
    });
  }
}

/**
 * GET /api/messages/:userId
 */
async function getMessages(req, res) {
  try {
    const { userId: otherUserId } = req.params;
    const { groupId } = req.query; // Add support for fetching by groupId
    const me = req.user.id;

    if (groupId) {
      if (!isValidObjectId(groupId)) {
        return res.status(400).json({ success: false, message: 'Invalid group id' });
      }
    } else if (!isValidObjectId(otherUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid user id' });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    let pairFilter = { isDeleted: false };
    
    if (groupId) {
      pairFilter.groupId = groupId;
    } else {
      pairFilter.$or = [
        { senderId: me, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: me },
      ];
    }

    const [messages, totalCount] = await Promise.all([
      Message.find(pairFilter)
        .sort({ createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate('senderId', 'name avatar')
        .exec(),
      Message.countDocuments(pairFilter),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limit));

    return res.json({
      success: true,
      data: {
        messages: messages.map(messageToJSON),
        totalCount,
        currentPage: page,
        totalPages,
      },
    });
  } catch (err) {
    console.error('getMessages error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not load messages',
    });
  }
}

/**
 * DELETE /api/messages/:messageId
 */
async function deleteMessage(req, res) {
  try {
    const { messageId } = req.params;
    const me = req.user.id;

    if (!isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message id',
      });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    if (msg.senderId.toString() !== me) {
      return res.status(403).json({
        success: false,
        message: 'Only the sender can delete this message',
      });
    }

    msg.isDeleted = true;
    await msg.save();

    return res.json({
      success: true,
      message: 'Deleted',
    });
  } catch (err) {
    console.error('deleteMessage error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not delete message',
    });
  }
}

/**
 * PATCH /api/messages/:messageId/read
 */
async function markAsRead(req, res) {
  try {
    const { messageId } = req.params;
    const me = req.user.id;

    if (!isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message id',
      });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    if (msg.receiverId.toString() !== me) {
      return res.status(403).json({
        success: false,
        message: 'Only the receiver can mark this message as read',
      });
    }

    msg.isRead = true;
    msg.readAt = new Date();
    await msg.save();

    return res.json({
      success: true,
      data: messageToJSON(msg),
    });
  } catch (err) {
    console.error('markAsRead error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not update message',
    });
  }
}

/**
 * DELETE /api/messages/:messageId/destruct
 */
async function destructMessage(req, res) {
  try {
    const { messageId } = req.params;
    const me = req.user.id;

    if (!isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid message id',
      });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({
        success: false,
        message: 'Message not found',
      });
    }

    const senderId = String(msg.senderId);
    const receiverId = String(msg.receiverId);
    const isAllowed = me === senderId || me === receiverId;
    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Not allowed to destruct this message',
      });
    }

    await Message.deleteOne({ _id: msg._id });

    const io = getIO();
    if (io) {
      const senderSocketId = getSocketId(senderId);
      const receiverSocketId = getSocketId(receiverId);
      const payload = { messageId: String(messageId) };

      if (senderSocketId) io.to(senderSocketId).emit('messageDestroyed', payload);
      if (receiverSocketId) io.to(receiverSocketId).emit('messageDestroyed', payload);
    }

    return res.json({
      success: true,
      message: 'Message destroyed',
    });
  } catch (err) {
    console.error('destructMessage error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not destruct message',
    });
  }
}

/**
 * PATCH /api/messages/:messageId/react
 */
async function reactToMessage(req, res) {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const me = req.user.id;
    const userDoc = await User.findById(me);
    const myName = userDoc ? userDoc.name : 'User';

    if (!isValidObjectId(messageId)) {
      return res.status(400).json({ success: false, message: 'Invalid message id' });
    }
    if (!emoji) {
      return res.status(400).json({ success: false, message: 'Emoji is required' });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    // Check if user is sender or receiver
    if (msg.senderId.toString() !== me && msg.receiverId.toString() !== me) {
      return res.status(403).json({ success: false, message: 'Not allowed to react to this message' });
    }

    // Logic: if already reacted with same emoji -> remove it.
    // If reacted with different emoji -> replace it.
    // If no reaction -> add it.
    const existingIndex = msg.reactions.findIndex(r => r.userId.toString() === me);

    if (existingIndex > -1) {
      if (msg.reactions[existingIndex].emoji === emoji) {
        // Toggle off
        msg.reactions.splice(existingIndex, 1);
      } else {
        // Replace
        msg.reactions[existingIndex].emoji = emoji;
      }
    } else {
      // Add
      msg.reactions.push({ emoji, userId: me, userName: myName });
    }

    await msg.save();

    const io = getIO();
    if (io) {
      const senderSocketId = getSocketId(msg.senderId.toString());
      const receiverSocketId = getSocketId(msg.receiverId.toString());
      const payload = { messageId: String(messageId), reactions: msg.reactions };

      if (senderSocketId) io.to(senderSocketId).emit('reactionUpdated', payload);
      if (receiverSocketId) io.to(receiverSocketId).emit('reactionUpdated', payload);
    }

    return res.json({
      success: true,
      data: messageToJSON(msg),
    });
  } catch (err) {
    console.error('reactToMessage error:', err);
    return res.status(500).json({
      success: false,
      message: 'Could not react to message',
    });
  }
}

module.exports = {
  upload,
  uploadFileHandler,
  sendMessage,
  getMessages,
  deleteMessage,
  markAsRead,
  destructMessage,
  reactToMessage,
};
