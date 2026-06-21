const request = require('supertest');
const app = require('../server');
const User = require('../models/User');
const Message = require('../models/Message');

describe('Messages Tests', () => {
  let user1, user2, user1Token, user2Token, user1Id, user2Id;

  // Setup: create two test users and get their tokens
  beforeEach(async () => {
    // Create first user
    const user1Data = {
      name: 'User One',
      email: 'user1@example.com',
      password: 'User1Pass123!'
    };

    const user1Response = await request(app)
      .post('/api/auth/signup')
      .send(user1Data);

    user1Token = user1Response.body.data.accessToken;
    user1Id = user1Response.body.data.user.id;

    // Create second user
    const user2Data = {
      name: 'User Two',
      email: 'user2@example.com',
      password: 'User2Pass123!'
    };

    const user2Response = await request(app)
      .post('/api/auth/signup')
      .send(user2Data);

    user2Token = user2Response.body.data.accessToken;
    user2Id = user2Response.body.data.user.id;
  });

  describe('POST /api/messages/send', () => {
    it('should send message successfully', async () => {
      const messageData = {
        receiverId: user2Id,
        message: 'Hello from user1 to user2',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(messageData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toBe(messageData.message);
      expect(response.body.data.senderId).toBe(user1Id);
      expect(response.body.data.receiverId).toBe(user2Id);
      expect(response.body.data.selfDestruct).toBe(messageData.selfDestruct);
    });

    it('should fail without authentication', async () => {
      const messageData = {
        receiverId: user2Id,
        message: 'Hello without auth',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .send(messageData)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Access token required');
    });

    it('should fail with empty message', async () => {
      const messageData = {
        receiverId: user2Id,
        message: '',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(messageData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('message is required');
    });

    it('should fail with missing receiverId', async () => {
      const messageData = {
        message: 'Hello without receiver',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(messageData)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('receiverId or groupId is required');
    });
  });

  describe('GET /api/messages/:userId', () => {
    beforeEach(async () => {
      // Create some test messages
      const messages = [
        { receiverId: user2Id, message: 'Message 1', selfDestruct: false },
        { receiverId: user2Id, message: 'Message 2', selfDestruct: false },
        { receiverId: user2Id, message: 'Message 3', selfDestruct: false }
      ];

      for (const msg of messages) {
        await request(app)
          .post('/api/messages/send')
          .set('Authorization', `Bearer ${user1Token}`)
          .send(msg);
      }
    });

    it('should return messages array successfully', async () => {
      const response = await request(app)
        .get(`/api/messages/${user1Id}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data.messages)).toBe(true);
      expect(response.body.data.messages.length).toBe(3);
      expect(response.body.data.messages[0].senderId).toBe(user1Id);
      expect(response.body.data.messages[0].receiverId).toBe(user2Id);
    });

    it('should return pagination data', async () => {
      const response = await request(app)
        .get(`/api/messages/${user1Id}?page=1&limit=2`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalCount).toBe(3);
      expect(response.body.data.currentPage).toBe(1);
      expect(response.body.data.totalPages).toBe(2);
    });

    it('should fail without authentication', async () => {
      const response = await request(app)
        .get(`/api/messages/${user1Id}`)
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Access token required');
    });
  });

  describe('DELETE /api/messages/:messageId', () => {
    let messageId;

    beforeEach(async () => {
      // Create a test message
      const messageData = {
        receiverId: user2Id,
        message: 'Message to delete',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(messageData);

      messageId = response.body.data.id;
    });

    it('should soft delete message successfully as sender', async () => {
      const response = await request(app)
        .delete(`/api/messages/${messageId}`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Deleted');
    });

    it('should fail if not sender', async () => {
      const response = await request(app)
        .delete(`/api/messages/${messageId}`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Only the sender can delete this message');
    });
  });

  describe('PATCH /api/messages/:messageId/read', () => {
    let messageId;

    beforeEach(async () => {
      // Create a test message
      const messageData = {
        receiverId: user2Id,
        message: 'Message to mark as read',
        selfDestruct: false
      };

      const response = await request(app)
        .post('/api/messages/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send(messageData);

      messageId = response.body.data.id;
    });

    it('should mark message as read successfully as receiver', async () => {
      const response = await request(app)
        .patch(`/api/messages/${messageId}/read`)
        .set('Authorization', `Bearer ${user2Token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isRead).toBe(true);
    });

    it('should fail if not receiver', async () => {
      const response = await request(app)
        .patch(`/api/messages/${messageId}/read`)
        .set('Authorization', `Bearer ${user1Token}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Only the receiver can mark this message as read');
    });
  });
});
