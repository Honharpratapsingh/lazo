const fs = require('fs');
const path = require('path');
const Story = require('../models/Story');

function startStoryCleanupJob() {
  // Run every 1 hour (3600000 ms)
  setInterval(async () => {
    try {
      console.log('Running story cleanup job...');
      const expiredStories = await Story.find({ expiresAt: { $lt: Date.now() } });
      
      for (const story of expiredStories) {
        // Delete file from disk
        if (story.mediaUrl) {
          const filename = path.basename(story.mediaUrl);
          const filePath = path.join(__dirname, '../uploads/stories', filename);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
        
        // Delete document from MongoDB
        await Story.findByIdAndDelete(story._id);
      }
      
      if (expiredStories.length > 0) {
        console.log(`Cleaned up ${expiredStories.length} expired stories.`);
      }
    } catch (error) {
      console.error('Error in story cleanup job:', error);
    }
  }, 60 * 60 * 1000);
}

module.exports = { startStoryCleanupJob };
