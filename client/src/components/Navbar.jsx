import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import logo from '../assets/lazo-logo.png';

function initialFromName(name) {
  if (!name || typeof name !== 'string') return '?';
  return name.charAt(0).toUpperCase();
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const avatarSrc = user?.avatar
    ? (user.avatar.startsWith('http') ? user.avatar : `${backendUrl}${user.avatar}`)
    : null;

  return (
    <header className="lazo-navbar stagger-1">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <img 
          src={logo} 
          alt="Lazo" 
          style={{ 
            width: '36px', 
            height: '36px',
            borderRadius: '8px'
          }} 
        />
        <span className="lazo-navbar-brand">Lazo</span>
      </div>
      <div className="lazo-navbar-right">
        {/* Settings gear */}
        <button
          type="button"
          className="navbar-icon-btn"
          onClick={() => navigate('/settings')}
          aria-label="Settings"
          title="Settings"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </button>

        {/* User avatar */}
        <button
          type="button"
          className="navbar-avatar-btn"
          onClick={() => navigate('/profile')}
          aria-label="Profile"
          title="Profile"
        >
          {avatarSrc ? (
            <img src={avatarSrc} alt="Avatar" className="navbar-avatar-img" style={{ width: '32px', height: '32px', maxWidth: '32px', maxHeight: '32px', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div className="navbar-avatar-initial">
              {initialFromName(user?.name)}
            </div>
          )}
        </button>

        <button type="button" className="lazo-logout-btn btn-press" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
