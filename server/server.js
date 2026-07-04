if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}
const express = require('express');
const http = require('http');
const helmet = require('helmet');
const cors = require('cors');
const { Server } = require('socket.io');
const { connectDB } = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const messageRoutes = require('./routes/messageRoutes');
const aiRoutes = require('./routes/aiRoutes');
const usersRoutes = require('./routes/usersRoutes');
const groupRoutes = require('./routes/groupRoutes');
const storyRoutes = require('./routes/storyRoutes');
const socketHandler = require('./socket/socketHandler');
const { setIO } = require('./socket/ioInstance');
const { startDestructionJob } = require('./utils/destructionJob');
const { startStoryCleanupJob } = require('./utils/storyCleanup');

const path = require('path');
const fs = require('fs');

const app = express();

const httpServer = http.createServer(app);
const PORT = process.env.PORT || 5000;

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false, // CSP blocks cross-origin img/media loading in dev; disable for now
}));
const allowedOrigins = [
  'http://localhost:5173',
  'https://lazo-ruddy.vercel.app',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  })
);
app.use(express.json());

// Serve uploaded files (stories, etc.) — placed after CORS so cross-origin requests work
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const passport = require('passport');
require('./config/passport');
app.use(passport.initialize());

app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/stories', storyRoutes);

const authMiddleware = require('./middleware/authMiddleware');

app.get('/api/uploads/:filename', authMiddleware, (req, res) => {
  const filename = req.params.filename;
  // Basic path traversal protection
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).send('Invalid filename');
  }
  const filePath = path.join(__dirname, 'uploads', filename);
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).send('File not found');
  }
});

// Socket.io attached to same HTTP server
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

setIO(io);
socketHandler(io);

async function start() {
  try {
    await connectDB();
    // Background job for self-destruct cleanup
    startDestructionJob();
    // Background job for stories cleanup
    startStoryCleanupJob();

    // Log uploads folder path on startup
    const uploadsPath = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsPath)) {
      fs.mkdirSync(uploadsPath, { recursive: true });
    }
    console.log(`Uploads folder path: ${uploadsPath}`);

    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log('MongoDB connected');
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== 'test') {
  start();
}

module.exports = app;
