const userToSocketMap = new Map();

function addUser(userId, socketId) {
  userToSocketMap.set(String(userId), socketId);
}

function removeUser(socketId) {
  let removedUserId = null;
  for (const [userId, mappedSocketId] of userToSocketMap.entries()) {
    if (mappedSocketId === socketId) {
      removedUserId = userId;
      userToSocketMap.delete(userId);
      break;
    }
  }
  return removedUserId;
}

function getSocketId(userId) {
  return userToSocketMap.get(String(userId));
}

function getOnlineUsers() {
  return Array.from(userToSocketMap.keys());
}

module.exports = {
  userToSocketMap,
  addUser,
  removeUser,
  getSocketId,
  getOnlineUsers,
};
