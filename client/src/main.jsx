import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/variables.css';
import './styles/global.css';
import './styles/lazo-corrections.css';
import './styles/lazo-chat.css';
import './styles/profile.css';
import { AuthProvider } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { SettingsProvider } from './context/SettingsContext.jsx';
import { CallProvider } from './context/CallContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <SocketProvider>
        <SettingsProvider>
          <CallProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </CallProvider>
        </SettingsProvider>
      </SocketProvider>
    </AuthProvider>
  </StrictMode>
);
