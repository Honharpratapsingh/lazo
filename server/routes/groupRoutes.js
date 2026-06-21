const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const groupController = require('../controllers/groupController');

const router = express.Router();

router.use(authMiddleware);

router.post('/', groupController.createGroup);
router.get('/', groupController.getGroups);
router.post('/:groupId/members', groupController.addMember);
router.delete('/:groupId/members/:userId', groupController.removeMember);
router.delete('/:groupId', groupController.deleteGroup);

module.exports = router;
