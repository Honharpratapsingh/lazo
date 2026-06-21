import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { accessToken } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!accessToken) {
      setOnlineUsers([]);
      setIsConnected(false);
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      return;
    }

    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    const nextSocket = io(baseUrl, {
      transports: ['websocket', 'polling'],
      auth: { token: accessToken },
    });

    nextSocket.on('connect', () => setIsConnected(true));
    nextSocket.on('disconnect', () => setIsConnected(false));
    nextSocket.on('onlineUsers', (users) => {
      setOnlineUsers(Array.isArray(users) ? users.map(String) : []);
    });

    setSocket(nextSocket);

    return () => {
      nextSocket.disconnect();
      setIsConnected(false);
      setOnlineUsers([]);
      setSocket(null);
    };
  }, [accessToken]);

  const value = useMemo(
    () => ({
      socket,
      onlineUsers,
      isConnected,
    }),
    [socket, onlineUsers, isConnected]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return ctx;
}
