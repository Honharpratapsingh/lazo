const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Story = require('../models/Story');
const authMiddleware = require('../middleware/authMiddleware');
const { storyLimiter } = require('../middleware/rateLimiter');

const uploadsDir = path.join(__dirname, '../uploads/stories');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    cb(null, crypto.randomUUID() + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'];
    if (allowedMimeTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only jpg, png, webp, mp4, mov are allowed.'));
    }
  }
});

const { generatePresignedUrl } = require('../utils/aws');

// GET /api/stories/presign -> get S3 presigned URL
router.get('/presign', authMiddleware, storyLimiter, async (req, res) => {
  try {
    const { fileName, fileType } = req.query;
    if (!fileName || !fileType) {
      return res.status(400).json({ message: 'fileName and fileType are required' });
    }
    const { url, key } = await generatePresignedUrl(fileName, fileType);
    res.json({ url, key, mediaUrl: `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}` });
  } catch (error) {
    console.error('Presign error:', error);
    res.status(500).json({ message: 'Could not generate presigned URL' });
  }
});

// POST /api/stories -> upload and create story
router.post('/', authMiddleware, storyLimiter, upload.single('media'), async (req, res) => {
  try {
    console.log('[StoryRoutes] POST /api/stories hit, userId:', req.user.id);
    console.log('[StoryRoutes] req.file:', req.file ? req.file.filename : 'NO FILE');

    const isText = req.body.isText === 'true' || req.body.isText === true;
    const clientMediaUrl = req.body.mediaUrl;
    
    if (!req.file && !isText && !clientMediaUrl) {
      return res.status(400).json({ message: 'Media file is required unless isText or mediaUrl is provided' });
    }

    const { caption, backgroundStyle, mediaType: clientMediaType } = req.body;
    let mediaType = 'text';
    let mediaUrl = '';
    
    if (req.file) {
      mediaType = req.file.mimetype.startsWith('video') ? 'video' : 'image';
      mediaUrl = `/uploads/stories/${req.file.filename}`;
    } else if (clientMediaUrl) {
      mediaType = clientMediaType || 'image';
      mediaUrl = clientMediaUrl;
    }

    // Fetch user from DB since authMiddleware only provides req.user.id
    const User = require('../models/User');
    const user = await User.findById(req.user.id).select('name avatar');

    const newStory = new Story({
      userId: req.user.id,
      userName: user?.name || '',
      userAvatar: user?.avatar || '',
      mediaUrl,
      mediaType,
      caption: caption || '',
      backgroundStyle: backgroundStyle || 'linear-gradient(135deg, #FF6B6B, #556270)',
    });

    await newStory.save();
    console.log('[StoryRoutes] Story created:', newStory._id);
    res.status(201).json(newStory);
  } catch (error) {
    console.error('Error creating story:', error);
    res.status(500).json({ message: 'Failed to create story', error: error.message });
  }
});

// POST /api/stories/batch -> upload multiple files, each becomes its own story
router.post('/batch', authMiddleware, storyLimiter, upload.array('media', 10), async (req, res) => {
  try {
    console.log('[StoryRoutes] POST /api/stories/batch hit, userId:', req.user.id);
    console.log('[StoryRoutes] files count:', req.files?.length || 0);

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'At least one media file is required' });
    }

    const { caption } = req.body;
    const User = require('../models/User');
    const user = await User.findById(req.user.id).select('name avatar');

    const stories = [];
    for (const file of req.files) {
      const mediaType = file.mimetype.startsWith('video') ? 'video' : 'image';
      const mediaUrl = `/uploads/stories/${file.filename}`;

      const newStory = new Story({
        userId: req.user.id,
        userName: user?.name || '',
        userAvatar: user?.avatar || '',
        mediaUrl,
        mediaType,
        caption: caption || '',
      });

      await newStory.save();
      stories.push(newStory);
    }

    console.log('[StoryRoutes] Batch created:', stories.length, 'stories');
    res.status(201).json(stories);
  } catch (error) {
    console.error('Error creating batch stories:', error);
    res.status(500).json({ message: 'Failed to create stories', error: error.message });
  }
});

router.get('/', authMiddleware, async (req, res) => {
  try {
    const activeStories = await Story.find({ expiresAt: { $gt: Date.now() } })
      .sort({ createdAt: 1 })
      .lean();

    // Group by userId
    const groupedStories = {};
    activeStories.forEach(story => {
      const uid = story.userId.toString();
      if (!groupedStories[uid]) {
        groupedStories[uid] = {
          userId: uid,
          userName: story.userName,
          userAvatar: story.userAvatar,
          stories: [],
          hasUnviewed: false,
        };
      }
      
      const hasViewed = story.viewers.some(v => v.userId.toString() === req.user.id);
      
      groupedStories[uid].stories.push({
        ...story,
        hasViewed
      });

      if (!hasViewed && uid !== req.user.id) {
        groupedStories[uid].hasUnviewed = true;
      }
    });

    const result = Object.values(groupedStories);
    
    // Move current user to first position
    const currentUserIndex = result.findIndex(g => g.userId === req.user.id);
    if (currentUserIndex > -1) {
      const [currentUserGroup] = result.splice(currentUserIndex, 1);
      result.unshift(currentUserGroup);
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching stories:', error);
    res.status(500).json({ message: 'Failed to fetch stories' });
  }
});

// POST /api/stories/:storyId/view -> mark as viewed
router.post('/:storyId/view', authMiddleware, async (req, res) => {
  try {
    const storyId = req.params.storyId;
    const story = await Story.findById(storyId);
    
    if (!story) {
      return res.status(404).json({ message: 'Story not found' });
    }

    const hasViewed = story.viewers.some(v => v.userId.toString() === req.user.id);
    
    if (!hasViewed) {
      const newViewer = {
        userId: req.user.id,
        userName: req.user.name,
      };
      story.viewers.push(newViewer);
      await story.save();

      // Emit to story owner
      const { getIO } = require('../socket/ioInstance');
      const { getSocketId } = require('../socket/userSocketMap');
      const io = getIO();
      if (io) {
        const ownerSocketId = getSocketId(story.userId);
        if (ownerSocketId) {
          io.to(ownerSocketId).emit('storyViewerUpdate', {
            storyId: story._id,
            viewerCount: story.viewers.length,
            viewers: story.viewers
          });
        }
      }
    }

    res.json({ message: 'Story marked as viewed' });
  } catch (error) {
    console.error('Error viewing story:', error);
    res.status(500).json({ message: 'Failed to mark story as viewed' });
  }
});

// POST /api/stories/:storyId/react -> react to a story
router.post('/:storyId/react', authMiddleware, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji) return res.status(400).json({ message: 'Emoji is required' });

    const story = await Story.findById(req.params.storyId);
    if (!story) return res.status(404).json({ message: 'Story not found' });

    // Deduplicate same emoji from same user
    const hasReacted = story.reactions.some(
      r => r.userId.toString() === req.user.id && r.emoji === emoji
    );

    if (!hasReacted) {
      const newReaction = {
        userId: req.user.id,
        userName: req.user.name,
        emoji
      };
      story.reactions.push(newReaction);
      await story.save();

      // Emit to story owner
      const { getIO } = require('../socket/ioInstance');
      const { getSocketId } = require('../socket/userSocketMap');
      const io = getIO();
      if (io) {
        const ownerSocketId = getSocketId(story.userId);
        if (ownerSocketId) {
          io.to(ownerSocketId).emit('storyReaction', {
            storyId: story._id,
            reaction: newReaction,
            reactions: story.reactions
          });
        }
      }
    }

    res.json({ message: 'Reaction added' });
  } catch (error) {
    console.error('Error reacting to story:', error);
    res.status(500).json({ message: 'Failed to react to story' });
  }
});

// DELETE /api/stories/:storyId -> delete own story
router.delete('/:storyId', authMiddleware, async (req, res) => {
  try {
    const story = await Story.findById(req.params.storyId);
    
    if (!story) {
      return res.status(404).json({ message: 'Story not found' });
    }

    if (story.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this story' });
    }

    // Delete file
    const filename = path.basename(story.mediaUrl);
    const filePath = path.join(__dirname, '../uploads/stories', filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    await Story.findByIdAndDelete(req.params.storyId);
    
    res.json({ message: 'Story deleted successfully' });
  } catch (error) {
    console.error('Error deleting story:', error);
    res.status(500).json({ message: 'Failed to delete story' });
  }
});

module.exports = router;
