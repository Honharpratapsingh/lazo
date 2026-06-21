const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
  upload,
  uploadFileHandler,
  sendMessage,
  getMessages,
  deleteMessage,
  markAsRead,
  destructMessage,
  reactToMessage,
} = require('../controllers/messageController');

const router = express.Router();

router.use(authMiddleware);

router.post('/upload', upload.single('file'), uploadFileHandler);
router.post('/send', sendMessage);
router.patch('/:messageId/read', markAsRead);
router.patch('/:messageId/react', reactToMessage);
router.delete('/:messageId/destruct', destructMessage);
router.delete('/:messageId', deleteMessage);
router.get('/:userId', getMessages);

module.exports = router;
