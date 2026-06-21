const mongoose = require('mongoose');
const Group = require('../models/Group');
const User = require('../models/User');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

exports.createGroup = async (req, res) => {
  try {
    const { name, description, avatar, memberIds = [] } = req.body;
    const me = req.user.id;

    if (!name || name.trim() === '') {
      return res.status(400).json({ success: false, message: 'Group name is required' });
    }

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ success: false, message: 'At least 1 member must be added to create a group' });
    }

    const userDoc = await User.findById(me);
    
    const membersList = [{
      userId: me,
      userName: userDoc.name,
      role: 'admin',
      joinedAt: new Date()
    }];

    for (const memberId of memberIds) {
      if (isValidObjectId(memberId) && memberId !== me) {
        const u = await User.findById(memberId);
        if (u) {
          membersList.push({
            userId: u._id,
            userName: u.name,
            role: 'member',
            joinedAt: new Date()
          });
        }
      }
    }

    const group = await Group.create({
      name,
      description,
      avatar: avatar || '💬',
      createdBy: me,
      members: membersList
    });

    res.status(201).json({ success: true, data: group });
  } catch (err) {
    console.error('createGroup error:', err);
    res.status(500).json({ success: false, message: 'Could not create group' });
  }
};

exports.getGroups = async (req, res) => {
  try {
    const me = req.user.id;
    const groups = await Group.find({ 'members.userId': me }).sort({ updatedAt: -1 });
    
    res.json({ success: true, data: groups });
  } catch (err) {
    console.error('getGroups error:', err);
    res.status(500).json({ success: false, message: 'Could not fetch groups' });
  }
};

exports.addMember = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { userId } = req.body;
    const me = req.user.id;

    if (!isValidObjectId(groupId) || !isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });

    const myMember = group.members.find(m => m.userId.toString() === me);
    if (!myMember || myMember.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only admins can add members' });
    }

    if (group.members.some(m => m.userId.toString() === userId)) {
      return res.status(400).json({ success: false, message: 'User already in group' });
    }

    const userToAdd = await User.findById(userId);
    if (!userToAdd) return res.status(404).json({ success: false, message: 'User to add not found' });

    group.members.push({
      userId: userToAdd._id,
      userName: userToAdd.name,
      role: 'member',
      joinedAt: new Date()
    });

    await group.save();
    res.json({ success: true, data: group });
  } catch (err) {
    console.error('addMember error:', err);
    res.status(500).json({ success: false, message: 'Could not add member' });
  }
};

exports.removeMember = async (req, res) => {
  try {
    const { groupId, userId } = req.params;
    const me = req.user.id;

    if (!isValidObjectId(groupId) || !isValidObjectId(userId)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });

    const myMember = group.members.find(m => m.userId.toString() === me);
    if (!myMember) {
      return res.status(403).json({ success: false, message: 'Not a member of this group' });
    }

    if (myMember.role !== 'admin' && me !== userId) {
      return res.status(403).json({ success: false, message: 'Only admins can remove other members' });
    }

    group.members = group.members.filter(m => m.userId.toString() !== userId);
    
    if (group.members.length === 0) {
      await Group.deleteOne({ _id: group._id });
      return res.json({ success: true, message: 'Group deleted as last member left' });
    }

    await group.save();
    res.json({ success: true, data: group });
  } catch (err) {
    console.error('removeMember error:', err);
    res.status(500).json({ success: false, message: 'Could not remove member' });
  }
};

exports.deleteGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const me = req.user.id;

    if (!isValidObjectId(groupId)) {
      return res.status(400).json({ success: false, message: 'Invalid ID' });
    }

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ success: false, message: 'Group not found' });

    const myMember = group.members.find(m => m.userId.toString() === me);
    if (!myMember || myMember.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only admins can delete group' });
    }

    await Group.deleteOne({ _id: group._id });
    res.json({ success: true, message: 'Group deleted' });
  } catch (err) {
    console.error('deleteGroup error:', err);
    res.status(500).json({ success: false, message: 'Could not delete group' });
  }
};
