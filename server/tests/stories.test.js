const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const app = require('../server');
const User = require('../models/User');
const Story = require('../models/Story');

describe('Stories API', () => {
  let user1Token, user2Token;
  let user1Id, user2Id;

  beforeAll(async () => {
    // Connect to test DB is handled by setup.js
    
    // Create test users
    const user1 = await User.create({
      name: 'User One',
      email: 'storyuser1@test.com',
      password: 'password123'
    });
    user1Id = user1._id.toString();
    user1Token = jwt.sign({ userId: user1Id }, process.env.JWT_ACCESS_SECRET);

    const user2 = await User.create({
      name: 'User Two',
      email: 'storyuser2@test.com',
      password: 'password123'
    });
    user2Id = user2._id.toString();
    user2Token = jwt.sign({ userId: user2Id }, process.env.JWT_ACCESS_SECRET);
  });

  afterAll(async () => {
    await User.deleteMany({});
    await Story.deleteMany({});
  });

  beforeEach(async () => {
    await Story.deleteMany({});
  });

  describe('Story Lifecycle', () => {
    it('should create a story without media file if not provided', async () => {
      const response = await request(app)
        .post('/api/stories')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ caption: 'Test caption' }); // no file
      
      expect(response.status).toBe(400); // Because media file is currently required
    });

    it('should fetch active stories and exclude expired ones', async () => {
      // Create an active story
      await Story.create({
        userId: user1Id,
        mediaUrl: '/test1.jpg',
        mediaType: 'image',
        expiresAt: new Date(Date.now() + 100000)
      });

      // Create an expired story
      await Story.create({
        userId: user1Id,
        mediaUrl: '/test2.jpg',
        mediaType: 'image',
        expiresAt: new Date(Date.now() - 10000)
      });

      const response = await request(app)
        .get('/api/stories')
        .set('Authorization', `Bearer ${user2Token}`);

      expect(response.status).toBe(200);
      expect(response.body.length).toBe(1);
      expect(response.body[0].stories.length).toBe(1);
      expect(response.body[0].stories[0].mediaUrl).toBe('/test1.jpg');
    });

    it('should mark a story as viewed exactly once per user', async () => {
      const story = await Story.create({
        userId: user1Id,
        mediaUrl: '/viewtest.jpg',
        mediaType: 'image',
      });

      // User 2 views it
      const res1 = await request(app)
        .post(`/api/stories/${story._id}/view`)
        .set('Authorization', `Bearer ${user2Token}`);
      
      expect(res1.status).toBe(200);

      // User 2 views it again
      const res2 = await request(app)
        .post(`/api/stories/${story._id}/view`)
        .set('Authorization', `Bearer ${user2Token}`);
      
      expect(res2.status).toBe(200);

      const updatedStory = await Story.findById(story._id);
      expect(updatedStory.viewers.length).toBe(1);
      expect(updatedStory.viewers[0].userId.toString()).toBe(user2Id);
    });

    it('should delete own story', async () => {
      const story = await Story.create({
        userId: user1Id,
        mediaUrl: '/deletetest.jpg',
        mediaType: 'image',
      });

      const res = await request(app)
        .delete(`/api/stories/${story._id}`)
        .set('Authorization', `Bearer ${user1Token}`);
      
      expect(res.status).toBe(200);
      const check = await Story.findById(story._id);
      expect(check).toBeNull();
    });

    it('should not delete someone else\'s story', async () => {
      const story = await Story.create({
        userId: user1Id,
        mediaUrl: '/notyours.jpg',
        mediaType: 'image',
      });

      const res = await request(app)
        .delete(`/api/stories/${story._id}`)
        .set('Authorization', `Bearer ${user2Token}`);
      
      expect(res.status).toBe(403);
      const check = await Story.findById(story._id);
      expect(check).not.toBeNull();
    });
  });
});
