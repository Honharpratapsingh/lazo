process.env.NODE_ENV = 'test';

const request = require('supertest');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const rootPath = 'c:/Users/User/OneDrive - SRM Institute of Science & Technology/Desktop/secure-chat';

// Load env
require('dotenv').config({ path: `${rootPath}/server/.env` });

const app = require(`${rootPath}/server/server`);
const User = require(`${rootPath}/server/models/User`);
const Message = require(`${rootPath}/server/models/Message`);

async function runVerification() {
  console.log('--- Starting Backend Integration Verification ---\n');

  // 1. Connect database
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/securechat';
  await mongoose.connect(uri);
  console.log('✅ Connected to MongoDB.');

  // Clear existing verify users to prevent duplication
  await User.deleteMany({ email: /verify_.*@example\.com/ });
  await Message.deleteMany({});
  console.log('✅ Cleared old verification data.');

  // 2. Register User A and User B
  const userAData = { name: 'Alice Smith', email: 'verify_alice@example.com', password: 'PasswordA123!' };
  const userBData = { name: 'Bob Jones', email: 'verify_bob@example.com', password: 'PasswordB123!' };

  const resSignupA = await request(app).post('/api/auth/signup').send(userAData);
  if (resSignupA.status !== 201) {
    throw new Error(`Signup A failed: ${JSON.stringify(resSignupA.body)}`);
  }
  const tokenA = resSignupA.body.data.accessToken;
  const userAId = resSignupA.body.data.user.id;
  console.log(`✅ Registered Alice (ID: ${userAId}).`);

  const resSignupB = await request(app).post('/api/auth/signup').send(userBData);
  if (resSignupB.status !== 201) {
    throw new Error(`Signup B failed: ${JSON.stringify(resSignupB.body)}`);
  }
  const userBId = resSignupB.body.data.user.id;
  console.log(`✅ Registered Bob (ID: ${userBId}).`);

  // 3. Verify getUsers (Dashboard load)
  const resGetUsers = await request(app)
    .get('/api/users')
    .set('Authorization', `Bearer ${tokenA}`);
  if (resGetUsers.status !== 200) {
    throw new Error(`getUsers failed: ${JSON.stringify(resGetUsers.body)}`);
  }
  console.log('✅ getUsers loaded contacts correctly.');
  const bobContact = resGetUsers.body.data.find(u => u.id === userBId);
  if (!bobContact || bobContact.name !== 'Bob Jones') {
    throw new Error('Bob Jones not found in contacts list');
  }
  console.log('✅ Bob Jones verified in contacts list.');

  // 4. Verify searchUsers
  const resSearch = await request(app)
    .get('/api/users/search?q=Bob')
    .set('Authorization', `Bearer ${tokenA}`);
  if (resSearch.status !== 200 || resSearch.body.data.length === 0) {
    throw new Error(`searchUsers failed: ${JSON.stringify(resSearch.body)}`);
  }
  console.log('✅ searchUsers works correctly.');

  // 5. Send a base message to react to
  const baseMessageRes = await request(app)
    .post('/api/messages/send')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      receiverId: userBId,
      message: 'Base message',
      selfDestruct: false
    });
  if (baseMessageRes.status !== 201) {
    throw new Error(`Sending base message failed: ${JSON.stringify(baseMessageRes.body)}`);
  }
  const messageId = baseMessageRes.body.data.id;
  console.log(`✅ Sent base message (ID: ${messageId}).`);

  // 6. Verify Reaction logs real name
  const reactRes = await request(app)
    .patch(`/api/messages/${messageId}/react`)
    .set('Authorization', `Bearer ${tokenA}`)
    .send({ emoji: '❤️' });
  if (reactRes.status !== 200) {
    throw new Error(`Reacting failed: ${JSON.stringify(reactRes.body)}`);
  }
  console.log('✅ React to message request completed.');

  // Retrieve message from DB and check reaction username
  const updatedMsg = await Message.findById(messageId);
  const reaction = updatedMsg.reactions.find(r => r.userId.toString() === userAId);
  if (!reaction) {
    throw new Error('Reaction not saved in database!');
  }
  console.log(`🔍 Reaction saved: { emoji: "${reaction.emoji}", userName: "${reaction.userName}" }`);
  if (reaction.userName !== 'Alice Smith') {
    throw new Error(`Expected reaction username to be "Alice Smith", but got "${reaction.userName}"`);
  }
  console.log('✅ Reaction username verified as real name ("Alice Smith") instead of generic "User".');

  // 7. Verify file upload
  // Create a temporary small file with .zip extension
  const testFilePath = path.join(__dirname, 'test_upload_file.zip');
  fs.writeFileSync(testFilePath, 'Hello World Secure Chat Upload Test File content.');
  
  const uploadRes = await request(app)
    .post('/api/messages/upload')
    .set('Authorization', `Bearer ${tokenA}`)
    .attach('file', testFilePath, { filename: 'test_upload_file.zip', contentType: 'application/zip' });
  
  // Clean up temp file
  fs.unlinkSync(testFilePath);

  if (uploadRes.status !== 201) {
    throw new Error(`File upload failed: ${JSON.stringify(uploadRes.body)}`);
  }
  const fileData = uploadRes.body.data;
  console.log('✅ File uploaded successfully. Metadata:', fileData);

  // Check upload file exists on server
  const serverUploadedPath = `${rootPath}/server/uploads/${path.basename(fileData.fileUrl)}`;
  if (!fs.existsSync(serverUploadedPath)) {
    throw new Error(`Uploaded file does not exist at ${serverUploadedPath}`);
  }
  console.log('✅ Verified file exists in server/uploads/ directory.');

  // 8. Verify sending a message with file details
  const fileSendRes = await request(app)
    .post('/api/messages/send')
    .set('Authorization', `Bearer ${tokenA}`)
    .send({
      receiverId: userBId,
      message: 'dummy_ciphertext', // non-empty dummy ciphertext to satisfy schema required constraint
      iv: 'dummy_iv',
      hash: 'dummy_hash',
      selfDestruct: false,
      isFile: true,
      fileUrl: fileData.fileUrl,
      fileName: fileData.fileName,
      fileType: fileData.fileType,
      fileSize: fileData.fileSize
    });
  if (fileSendRes.status !== 201) {
    throw new Error(`Sending message with file details failed: ${JSON.stringify(fileSendRes.body)}`);
  }
  const fileMessage = fileSendRes.body.data;
  console.log('✅ Message with file details sent successfully:', fileMessage);
  if (!fileMessage.isFile || fileMessage.fileUrl !== fileData.fileUrl || fileMessage.fileName !== fileData.fileName) {
    throw new Error('File message details not preserved in saved database message!');
  }
  console.log('✅ File message details verified in database schema.');

  // 9. Verify AI assistant modes (if GROQ_API_KEY is available)
  if (process.env.GROQ_API_KEY && !process.env.GROQ_API_KEY.includes('your_groq_key_here')) {
    console.log('\n--- Verifying AI assistant modes ---');
    const modes = ['rizz', 'savage', 'professional', 'soften', 'explain', 'emotion', 'reply'];
    for (const mode of modes) {
      console.log(`Testing AI mode: "${mode}"`);
      const aiRes = await request(app)
        .post('/api/ai/assist')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          message: 'Hello, what are you doing today?',
          mode
        });
      
      if (aiRes.status !== 200) {
        console.error(`❌ AI mode "${mode}" failed with status ${aiRes.status}:`, aiRes.body);
        throw new Error(`AI mode "${mode}" failed`);
      }
      console.log(`✅ AI mode "${mode}" succeeded. Result:`, JSON.stringify(aiRes.body.result));
    }
  } else {
    console.log('\n⚠️ Skipping AI assistant API tests: GROQ_API_KEY is not set or placeholder.');
  }

  // Close connection
  await mongoose.disconnect();
  console.log('\n--- Backend Verification Completed Successfully! ---');
  process.exit(0);
}

runVerification().catch(err => {
  console.error('\n❌ Verification Failed:', err);
  mongoose.disconnect().finally(() => {
    process.exit(1);
  });
});
