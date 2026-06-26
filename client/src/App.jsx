import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Chat from './pages/Chat.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import GroupChat from './pages/GroupChat.jsx';
import AuthCallback from './pages/AuthCallback.jsx';
import Profile from './pages/Profile.jsx';
import Settings from './pages/Settings.jsx';

function ProtectedRoute() {
  const { accessToken, loading } = useAuth();

  if (loading) {
    return (
      <div className="sc-spinner-wrap">
        <div className="sc-spinner sc-spinner--lg" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/chat/:userId" element={<Chat />} />
        <Route path="/group/:groupId" element={<GroupChat />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
