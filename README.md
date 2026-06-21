<p align="center">
  <img src="https://via.placeholder.com/150x150.png?text=Lazo+Logo" alt="Lazo Logo" width="150" height="150" />
</p>

<h1 align="center">Lazo</h1>

<p align="center">
  <strong>A full-stack real-time encrypted chat application featuring an AI assistant, Instagram-style stories, and premium monochrome UI.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Socket.io-black?style=for-the-badge&logo=socket.io&badgeColor=010101" alt="Socket.io" />
  <img src="https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge" alt="License MIT" />
</p>

## 🌐 Live Demo
[Live Demo](your-url-here)

## 📸 Screenshots
*(Placeholder for screenshots - Add images of your app here)*
<!--
![Login Screen](./docs/login.png)
![Chat Interface](./docs/chat.png)
![Stories](./docs/stories.png)
-->

## ✨ Features

### 🔒 Security & Privacy
*   **End-to-End Encryption:** Messages are secured using AES-256-CBC encryption via the Web Crypto API.
*   **Data Integrity:** SHA-256 message integrity verification ensures messages haven't been tampered with.
*   **Self-Destruct Messages:** Send messages that automatically disappear after being read.

### 💬 Real-Time Communication
*   **Instant Messaging:** Lightning-fast, real-time message delivery powered by Socket.io.
*   **Group Chats:** Create and manage group conversations with dedicated admin controls.
*   **Rich Media Sharing:** Seamlessly share files and images within chats.
*   **Interactive Reactions:** React to messages instantly with emojis.

### 🤖 AI Assistant (Powered by Groq Llama 3.3 70b)
Transform your messaging experience with 7 specialized AI modes:
*   **Rizz:** Enhance your charm.
*   **Savage:** Deliver sharp, witty comebacks.
*   **Professional:** Keep it formal and polite.
*   **Soften:** Tone down harsh messages.
*   **Emotion:** Add emotional depth to your texts.
*   **Explain:** Get complex messages simplified.
*   **Reply:** Automatically draft context-aware responses.

### 📱 Social Features
*   **Instagram-Style Stories:** Share image and text updates with a 24-hour expiry, reactions, replies, and a live viewer count.
*   **User Profiles:** Customize your identity with profile pictures.

### 🎨 Design & Quality
*   **Premium Monochrome UI:** A sleek, modern, and aesthetically pleasing pure CSS design.
*   **Robust Testing:** Backed by 43 automated tests ensuring stability and reliability.
*   **Authentication:** Secure login with JWT (access + refresh tokens) and Google OAuth integration.

## 🛠️ Tech Stack

| Category | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, Pure CSS |
| **Backend** | Node.js, Express.js v5 |
| **Database** | MongoDB, Mongoose |
| **Real-time** | Socket.io v4 |
| **Authentication** | JWT (Access & Refresh Tokens), Google OAuth |
| **Encryption** | AES-256-CBC (Web Crypto API) |
| **AI Integration** | Groq API (Llama 3.3 70b model) |

## 🚀 Getting Started

### Prerequisites
Make sure you have the following installed:
*   Node.js (v18 or higher recommended)
*   npm or yarn
*   MongoDB instance (local or Atlas)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/yourusername/secure-chat.git
    cd secure-chat
    ```

2.  **Install dependencies:**
    
    For the backend:
    ```bash
    # (Assuming server is in the root or a separate folder, adjust if necessary)
    npm install
    # or if separated:
    # cd server && npm install
    ```
    
    For the frontend:
    ```bash
    # cd client && npm install
    ```

3.  **Environment Variables:**
    Create a `.env` file in your server directory and add the required variables listed in the section below.

4.  **Run the application locally:**
    
    Start the backend server:
    ```bash
    npm run dev
    ```
    
    Start the frontend development server:
    ```bash
    # In the client directory
    npm run dev
    ```

## 🔐 Environment Variables

The following environment variables are required to run the backend securely. Create a `.env` file in the root of your server project:

| Variable | Description |
| :--- | :--- |
| `PORT` | Port for the backend server to run on (e.g., 5000) |
| `MONGO_URI` | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Secret key for signing JWT access tokens |
| `JWT_REFRESH_SECRET` | Secret key for signing JWT refresh tokens |
| `JWT_ACCESS_EXPIRES` | Expiration time for access tokens (e.g., `15m`) |
| `JWT_REFRESH_EXPIRES` | Expiration time for refresh tokens (e.g., `7d`) |
| `BCRYPT_SALT_ROUNDS` | Salt rounds for bcrypt password hashing (e.g., `10`) |
| `FRONTEND_URL` | URL of the frontend application (e.g., `http://localhost:5173`) |
| `GROQ_API_KEY` | API key from Groq for the AI Assistant |
| `GOOGLE_CLIENT_ID` | Client ID from Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Client Secret from Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | Callback URL for Google OAuth |

## 📂 Project Structure

```text
secure-chat/
├── client/                 # React frontend application
│   ├── public/             # Static assets
│   ├── src/                # Frontend source code
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Application pages/views
│   │   ├── context/        # React context providers
│   │   ├── utils/          # Helper functions (encryption, etc.)
│   │   └── ...
│   └── package.json
├── server/                 # Node.js backend application
│   ├── controllers/        # Route controllers/handlers
│   ├── models/             # Mongoose database models
│   ├── routes/             # Express API routes
│   ├── middleware/         # Custom middlewares (auth, errors)
│   ├── utils/              # Helper functions (AI, etc.)
│   └── package.json
└── README.md               # Project documentation
```

## 🛣️ API Endpoints Overview

*   **Auth:** `/api/auth/register`, `/api/auth/login`, `/api/auth/google`, `/api/auth/refresh`
*   **Users:** `/api/users/profile`, `/api/users/search`
*   **Chats:** `/api/chats`, `/api/chats/:id`, `/api/chats/group`
*   **Messages:** `/api/messages/:chatId`, `/api/messages/send`, `/api/messages/react`
*   **Stories:** `/api/stories`, `/api/stories/upload`, `/api/stories/react`
*   **AI Assistant:** `/api/ai/transform`

## 🛡️ Security Features
*   **Password Hashing:** Passwords are never stored in plain text; bcrypt is used for hashing.
*   **XSS Protection:** React mitigates cross-site scripting attacks by default.
*   **CSRF Protection:** Managed via secure, HTTP-only cookies and CORS configuration.
*   **Rate Limiting:** Protects authentication routes from brute-force attacks.

## 🤝 Contributing
Contributions, issues, and feature requests are welcome!
Feel free to check the issues page.

## 📄 License
This project is licensed under the MIT License - see the LICENSE file for details.
