<div align="center">
  <img src="client/src/assets/lazo-logo.png" 
       alt="Lazo Logo" width="100" height="100" 
       style="border-radius: 20px"/>
  
  # Lazo
  
  **A premium real-time encrypted chat application**
  
  [![Node.js](https://img.shields.io/badge/Node.js-v22-339933?style=flat&logo=node.js)](https://nodejs.org/)
  [![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react)](https://reactjs.org/)
  [![MongoDB](https://img.shields.io/badge/MongoDB-8-47A248?style=flat&logo=mongodb)](https://mongodb.com/)
  [![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?style=flat&logo=socket.io)](https://socket.io/)
  [![License](https://img.shields.io/badge/License-MIT-yellow?style=flat)](LICENSE)
  
  [🚀 Live Demo](#) • [📖 Documentation](#) • [🐛 Report Bug](#)
</div>

---

## 📸 Screenshots

| Login | Dashboard |
|-------|-----------|
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) |

| Chat | Group Chat |
|------|------------|
| ![Chat](docs/screenshots/chat.png) | ![Group Chat](docs/screenshots/groupchat.png) |

| Settings | Profile |
|----------|---------|
| ![Settings](docs/screenshots/settings.png) | ![Profile](docs/screenshots/profile.png) |

---

## ✨ Features

### 💬 Messaging
- Real-time 1:1 and group messaging via Socket.io
- AES-256-CBC end-to-end encryption
- SHA-256 message integrity verification ✅ Verified badge
- Self-destruct messages with countdown timer 🔥
- File and image sharing with inline previews
- Emoji reactions on messages
- Typing indicators
- Read receipts

### 🤖 AI Assistant
- 7 AI-powered modes powered by Groq (Llama 3.3 70b):
  - 🔥 Rizz — rewrites message to sound charming
  - 😠 Savage — makes message sharp and direct
  - 🤝 Professional — formal workplace tone
  - 💌 Soften — makes message kinder
  - 😢 Emotion — analyzes emotion as JSON
  - 💬 Explain — explains message subtext
  - 💡 Reply — suggests 3 reply options

### 📸 Stories
- Instagram-style Stories with 24-hour expiry
- Image and text-only stories
- 8 gradient backgrounds for text stories
- Auto-advance with progress bar
- Live viewer count via Socket.io
- Quick emoji reactions (❤️ 🔥 😂 😮 😢)
- Reply to stories (routes into DM)

### 👥 Groups
- Create group chats with custom emoji avatars
- Admin controls (add/remove members)
- Real-time group messaging
- All messaging features work in groups

### 🔐 Security
- AES-256-CBC encryption (Web Crypto API)
- PBKDF2 key derivation (100,000 iterations)
- JWT access + refresh token rotation
- bcrypt password hashing (12 rounds)
- Rate limiting on all sensitive endpoints
- SHA-256 integrity verification on every message

### 🎨 Design
- Premium dark monochrome UI
- Unique background per page
- Smooth page transitions and animations
- Message bubble spring animations
- Online status pulse animations
- Fully responsive design

### 📞 Communication
- WebRTC video calling
- WebRTC voice calling
- Real-time call signaling via Socket.io

### ⚙️ Settings
- Dark / Light / System theme
- Font size customization (Small → XL)
- Font family selection (Inter, System, Mono, Serif)
- Notification preferences
- Enter to send toggle
- Change password

### 🔑 Authentication
- Email + password signup/login
- Google OAuth 2.0
- JWT with refresh token rotation
- Persistent sessions via localStorage
- Profile photo upload
- Editable display name

---

## 🛠️ Tech Stack

| Category | Technology |
|----------|-----------|
| Frontend | React 18, Vite 8, React Router v6 |
| Styling | Pure CSS, CSS Variables |
| Backend | Node.js v22, Express.js v5 |
| Database | MongoDB 8, Mongoose v9 |
| Real-time | Socket.io v4 |
| Auth | JWT, bcryptjs, Passport.js (Google OAuth) |
| Encryption | Web Crypto API (AES-256-CBC, PBKDF2) |
| AI | Groq SDK (Llama 3.3 70b) |
| Video/Voice | WebRTC (native RTCPeerConnection) |
| File Upload | Multer |
| Testing | Jest, Supertest |

---

## 🚀 Getting Started

### Prerequisites
- Node.js v18+
- MongoDB (local) or MongoDB Atlas account
- Groq API key (free at console.groq.com)
- Google OAuth credentials (optional)

### Installation

```bash
# Clone the repository
git clone https://github.com/Honharpratapsingh/lazo.git
cd lazo

# Install root dependencies
npm install

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### Environment Variables

Create `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/lazo
JWT_ACCESS_SECRET=your_access_secret_here
JWT_REFRESH_SECRET=your_refresh_secret_here
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
BCRYPT_SALT_ROUNDS=12
FRONTEND_URL=http://localhost:5173
GROQ_API_KEY=your_groq_api_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
```

### Running Locally

```bash
# From root folder — runs both server and client
npm run dev

# Server runs on: http://localhost:5000
# Client runs on: http://localhost:5173
```

### Running Tests

```bash
cd server
npm test
# 43 tests across 4 test suites
```

---

## 📁 Project Structure

```
lazo/
├── client/                    # React frontend
│   └── src/
│       ├── api/               # Axios API functions
│       ├── components/        # Reusable components
│       │   ├── AIPanel.jsx
│       │   ├── CallModal.jsx
│       │   ├── MessageCard.jsx
│       │   ├── StoryBar.jsx
│       │   ├── StoryUpload.jsx
│       │   └── StoryViewer.jsx
│       ├── context/           # React Context providers
│       │   ├── AuthContext.jsx
│       │   ├── CallContext.jsx
│       │   ├── SettingsContext.jsx
│       │   └── SocketContext.jsx
│       ├── pages/             # Page components
│       │   ├── Chat.jsx
│       │   ├── Dashboard.jsx
│       │   ├── GroupChat.jsx
│       │   ├── Login.jsx
│       │   ├── Profile.jsx
│       │   ├── Settings.jsx
│       │   └── Signup.jsx
│       └── styles/            # CSS files
│
└── server/                    # Node.js backend
    ├── config/                # DB and Passport config
    ├── controllers/           # Business logic
    ├── middleware/            # Auth, rate limiting
    ├── models/                # MongoDB schemas
    │   ├── Group.js
    │   ├── Message.js
    │   ├── Story.js
    │   └── User.js
    ├── routes/                # API routes
    ├── socket/                # Socket.io handlers
    ├── tests/                 # Jest test suites
    └── utils/                 # Helper functions
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/signup | Register new user |
| POST | /api/auth/login | Login user |
| POST | /api/auth/logout | Logout user |
| GET | /api/auth/google | Google OAuth |
| GET | /api/users | Get all users |
| GET | /api/users/me | Get current user |
| POST | /api/users/upload-avatar | Upload profile photo |
| GET | /api/messages/:userId | Get messages |
| POST | /api/messages/send | Send message |
| POST | /api/messages/upload | Upload file |
| POST | /api/groups | Create group |
| GET | /api/groups | Get user groups |
| GET | /api/stories | Get active stories |
| POST | /api/stories | Create story |
| POST | /api/stories/:id/react | React to story |
| POST | /api/ai/assist | AI assistance |

---

## 🔒 Security Features

- **End-to-End Encryption**: AES-256-CBC with PBKDF2 key derivation
- **Zero Knowledge**: Backend never sees plaintext messages
- **Token Rotation**: Refresh tokens invalidated after use
- **Rate Limiting**: Login (5/15min), Signup (10/hr), AI (20/hr)
- **Input Validation**: express-validator on all inputs
- **Integrity Checks**: SHA-256 hash on every message

---

## 🧪 Testing

```bash
cd server && npm test
```

**Test Coverage:**
- Auth: 14 test cases
- Messages: 14 test cases  
- Encryption: 15 test cases
- Total: **43 tests passing** ✅

---

## 📄 License

MIT License — see [LICENSE](LICENSE) file

---

## 👨‍💻 Author

**Honhar Singh**
- GitHub: [@Honharpratapsingh](https://github.com/Honharpratapsingh)
- SRM Institute of Science & Technology

---

<div align="center">
  Built with ❤️ by Honhar Singh
</div>
