const Message = require('../models/Message');

function startDestructionJob() {
  setInterval(async () => {
    try {
      const now = Date.now();
      const candidates = await Message.find({
        selfDestruct: true,
        readAt: { $ne: null },
        isDeleted: false,
      }).select('_id readAt destructAfter');

      const expiredIds = candidates
        .filter((msg) => {
          const ttlSeconds = Number(msg.destructAfter);
          if (!ttlSeconds || ttlSeconds <= 0) return false;
          const readAtMs = new Date(msg.readAt).getTime();
          return now - readAtMs > ttlSeconds * 1000;
        })
        .map((msg) => msg._id);

      let cleanedCount = 0;
      if (expiredIds.length > 0) {
        const result = await Message.deleteMany({ _id: { $in: expiredIds } });
        cleanedCount = result.deletedCount || 0;
      }

      console.log(`Cleaned up ${cleanedCount} self-destruct messages`);
    } catch (err) {
      console.error('destructionJob error:', err);
    }
  }, 60000);
}

module.exports = {
  startDestructionJob,
};
