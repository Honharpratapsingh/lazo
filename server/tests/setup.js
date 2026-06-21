const mongoose = require('mongoose');

// Connect to test database before all tests
beforeAll(async () => {
  const testDbUri = 'mongodb://127.0.0.1:27017/securechat_test';
  
  await mongoose.connect(testDbUri);
  
  console.log('Test database connected');
});

// Clear collections before each test
beforeEach(async () => {
  const collections = mongoose.connection.collections;
  
  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany({});
  }
});

// Disconnect after all tests
afterAll(async () => {
  await mongoose.disconnect();
  console.log('Test database disconnected');
});

// Global timeout for async operations
jest.setTimeout(30000);
