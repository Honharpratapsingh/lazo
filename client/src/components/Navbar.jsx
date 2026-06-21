import { useAuth } from '../context/AuthContext.jsx';
import logo from '../assets/lazo-logo.png';

export default function Navbar() {
  const { user, logout } = useAuth();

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
        <span className="lazo-navbar-user">{user?.name || user?.email || 'User'}</span>
        <button type="button" className="lazo-logout-btn btn-press" onClick={() => logout()}>
          Log out
        </button>
      </div>
    </header>
  );
}
