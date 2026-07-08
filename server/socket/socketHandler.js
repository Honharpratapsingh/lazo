const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Message = require('../models/Message');
const Story = require('../models/Story');
const User = require('../models/User');
const userSocketMapFns = require('./userSocketMap');

function isValidObjectId(id) {
  return (
    mongoose.Types.ObjectId.isValid(id) &&
    String(new mongoose.Types.ObjectId(id)) === String(id)
  );
}

function toMessageJSON(doc) {
  const data = doc.toObject ? doc.toObject() : doc;
  data.id = data._id?.toString();
  delete data._id;
  delete data.__v;
  return data;
}

function socketHandler(io, socketMapFns = userSocketMapFns) {
  const { addUser, removeUser, getSocketId, getOnlineUsers } = socketMapFns;
  io.on('connection', (socket) => {
    const token = socket.handshake?.auth?.token;

    try {
      if (!token) {
        socket.emit('error', { message: 'Authentication token required' });
        socket.disconnect(true);
        return;
      }

      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      const userId = String(decoded.userId);
      socket.userId = userId;
      addUser(userId, socket.id);
      io.emit('onlineUsers', getOnlineUsers());
    } catch {
      socket.emit('error', { message: 'Invalid or expired access token' });
      socket.disconnect(true);
      return;
    }

    socket.on('sendMessage', async (payload = {}) => {
      try {
        const {
          receiverId,
          groupId,
          message,
          iv = '',
          hash = '',
          selfDestruct = false,
          destructAfter = null,
          isFile = false,
          fileUrl = '',
          fileName = '',
          fileType = '',
          fileSize = 0,
          replyToStoryId = null,
          replyToStoryMedia = ''
        } = payload;

        if (!receiverId && !groupId) return;
        if (!isFile && !message) return;
        if (receiverId && !isValidObjectId(receiverId)) return;
        if (groupId && !isValidObjectId(groupId)) return;
        if (replyToStoryId && !isValidObjectId(replyToStoryId)) return;

        const saved = await Message.create({
          senderId: socket.userId,
          receiverId: receiverId || null,
          groupId: groupId || null,
          message: String(message || ''),
          iv: String(iv),
          hash: String(hash),
          selfDestruct: Boolean(selfDestruct),
          destructAfter:
            destructAfter === null || destructAfter === undefined
              ? null
              : Number(destructAfter),
          isFile: Boolean(isFile),
          fileUrl: String(fileUrl),
          fileName: String(fileName),
          fileType: String(fileType),
          fileSize: Number(fileSize),
          replyToStoryId: replyToStoryId || null,
          replyToStoryMedia: String(replyToStoryMedia || '')
        });

        const savedMessage = toMessageJSON(saved);

        // Attach sender info for avatar display
        const senderUser = await User.findById(socket.userId, 'name avatar');
        if (senderUser) {
          savedMessage.senderName = senderUser.name || null;
          savedMessage.senderAvatar = senderUser.avatar || null;
        }

        if (groupId) {
          io.to(`group_${groupId}`).emit('receiveMessage', savedMessage);
        } else if (receiverId) {
          const receiverSocketId = getSocketId(receiverId);
          if (receiverSocketId) {
            io.to(receiverSocketId).emit('receiveMessage', savedMessage);
          }
        }

        socket.emit('messageSent', savedMessage);
      } catch (err) {
        socket.emit('error', { message: 'Could not send message' });
        console.error('socket sendMessage error:', err);
      }
    });

    socket.on('typing', ({ receiverId, groupId } = {}) => {
      if (groupId) {
        socket.to(`group_${groupId}`).emit('userTyping', { senderId: socket.userId, groupId });
      } else if (receiverId) {
        const receiverSocketId = getSocketId(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('userTyping', { senderId: socket.userId });
        }
      }
    });

    socket.on('stopTyping', ({ receiverId, groupId } = {}) => {
      if (groupId) {
        socket.to(`group_${groupId}`).emit('userStopTyping', { senderId: socket.userId, groupId });
      } else if (receiverId) {
        const receiverSocketId = getSocketId(receiverId);
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('userStopTyping', { senderId: socket.userId });
        }
      }
    });

    socket.on('joinGroupRooms', (groupIds = []) => {
      if (!Array.isArray(groupIds)) return;
      groupIds.forEach(id => {
        if (isValidObjectId(id)) {
          socket.join(`group_${id}`);
        }
      });
    });

    socket.on('markRead', async ({ messageId, senderId } = {}) => {
      try {
        if (!messageId || !senderId || !isValidObjectId(messageId)) return;
        const readAt = new Date();

        await Message.findByIdAndUpdate(messageId, {
          isRead: true,
          readAt,
        });

        const senderSocketId = getSocketId(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit('messageRead', {
            messageId,
            readAt: readAt.toISOString(),
          });
        }
      } catch (err) {
        console.error('socket markRead error:', err);
      }
    });

    socket.on('viewStory', async ({ storyId } = {}) => {
      try {
        if (!storyId || !isValidObjectId(storyId)) return;
        
        const story = await Story.findById(storyId);
        if (!story) return;

        const hasViewed = story.viewers.some(v => String(v.userId) === socket.userId);
        if (!hasViewed) {
          const user = await User.findById(socket.userId).select('name');
          const newViewer = {
            userId: socket.userId,
            userName: user?.name || 'Unknown',
          };
          story.viewers.push(newViewer);
          await story.save();

          const ownerSocketId = getSocketId(story.userId);
          if (ownerSocketId) {
            io.to(ownerSocketId).emit('storyViewerUpdate', {
              storyId: story._id,
              viewerCount: story.viewers.length,
              viewers: story.viewers
            });
          }
        }
      } catch (err) {
        console.error('socket viewStory error:', err);
      }
    });

    // ── WebRTC Signaling ─────────────────────────────────────────────────
    socket.on('callUser', ({ userToCall, signalData, from, callerName, callType }) => {
      console.log('Call from', from, 'to', userToCall);
      const targetSocketId = getSocketId(userToCall);
      console.log('Target socket:', targetSocketId);
      if (targetSocketId) {
        io.to(targetSocketId).emit('incomingCall', {
          signal: signalData,
          from,
          callerName,
          callType,
        });
      } else {
        console.log('Call failed: target user not online, userId:', userToCall);
        socket.emit('callRejected');
      }
    });

    socket.on('answerCall', ({ signal, to }) => {
      const callerSocketId = getSocketId(to);
      if (callerSocketId) {
        io.to(callerSocketId).emit('callAccepted', { signal });
      }
    });

    socket.on('rejectCall', ({ to }) => {
      const callerSocketId = getSocketId(to);
      if (callerSocketId) {
        io.to(callerSocketId).emit('callRejected');
      }
    });

    socket.on('endCall', ({ to }) => {
      const targetSocketId = getSocketId(to);
      if (targetSocketId) {
        io.to(targetSocketId).emit('callEnded');
      }
    });

    socket.on('iceCandidate', ({ candidate, to }) => {
      const targetSocketId = getSocketId(to);
      if (targetSocketId) {
        io.to(targetSocketId).emit('iceCandidate', { candidate });
      }
    });

    socket.on('disconnect', () => {
      const disconnectedUserId = removeUser(socket.id);
      if (disconnectedUserId) {
        io.emit('userOffline', { userId: disconnectedUserId });
      }
      io.emit('onlineUsers', getOnlineUsers());
    });
  });
}

module.exports = socketHandler;
