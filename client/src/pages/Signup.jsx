import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import loginBg from '../assets/login-bg.jpg';
import logo from '../assets/lazo-logo.png';

function scorePassword(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^a-zA-Z0-9]/.test(pw)) score += 1;
  return Math.min(score, 3);
}

export default function Signup() {
  const navigate = useNavigate();
  const { signup, getErrorMessage } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const strength = useMemo(() => scorePassword(password), [password]);
  const strengthLabel = useMemo(() => {
    if (!password) return '';
    if (strength <= 1) return 'Weak';
    if (strength === 2) return 'Medium';
    return 'Strong';
  }, [password, strength]);

  const barClass =
    strength <= 1 ? 'sc-strength-bar--weak' : strength === 2 ? 'sc-strength-bar--medium' : 'sc-strength-bar--strong';
  const barWidth = password ? `${(strength / 3) * 100}%` : '0%';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await signup(name.trim(), email.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="lazo-auth-page page-enter" style={{ position: 'relative', backgroundImage: `url(${loginBg})`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(10, 10, 10, 0.78)', zIndex: 0, pointerEvents: 'none' }} />
      <div className="lazo-auth-container" style={{ position: 'relative', zIndex: 1 }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          borderRadius: '24px',
          padding: '12px',
          marginBottom: '16px',
          display: 'inline-block'
        }}>
          <img 
            src={logo} 
            alt="Lazo" 
            style={{ 
              width: '72px', 
              height: '72px',
              borderRadius: '12px',
              display: 'block'
            }} 
          />
        </div>
        <h1 className="lazo-auth-title">Lazo</h1>
        <p className="lazo-auth-subtitle">Create your account</p>

        <form onSubmit={handleSubmit} noValidate className="lazo-form">
          <div>
            <input
              id="signup-name"
              className="lazo-input"
              type="text"
              placeholder="Full Name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div>
            <input
              id="signup-email"
              className="lazo-input"
              type="email"
              placeholder="Email address"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div>
            <div style={{ position: 'relative' }}>
              <input
                id="signup-password"
                className="lazo-input"
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
                style={{ paddingRight: '60px' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                style={{
                  position: 'absolute', right: '16px', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', color: 'rgba(255, 255, 255, 0.45)', cursor: 'pointer', fontFamily: 'Inter'
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {password && (
              <div className="lazo-strength-bars">
                <div className={`lazo-strength-bar ${strength >= 1 ? 'active' : ''}`}></div>
                <div className={`lazo-strength-bar ${strength >= 2 ? 'active' : ''}`}></div>
                <div className={`lazo-strength-bar ${strength >= 3 ? 'active' : ''}`}></div>
                <div className={`lazo-strength-bar ${strength >= 4 ? 'active' : ''}`}></div>
              </div>
            )}
          </div>
          <div>
            <input
              id="signup-confirm"
              className="lazo-input"
              type={showPassword ? 'text' : 'password'}
              placeholder="Confirm password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <button type="submit" className="lazo-btn btn-press" disabled={loading}>
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '16px 0' }}>
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.10)' }}/>
          <span style={{ color: '#555555', fontSize: '13px', fontFamily: 'Inter, sans-serif' }}>or</span>
          <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.10)' }}/>
        </div>

        <button
          type="button"
          className="btn-press"
          onClick={() => window.location.href = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api/auth/google`}
          style={{
            width: '100%',
            height: '52px',
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: '16px',
            color: '#FFFFFF',
            fontSize: '15px',
            fontWeight: '500',
            fontFamily: 'Inter, sans-serif',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            cursor: 'pointer'
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

        {error && (
          <div style={{ color: '#ef4444', marginTop: '16px', fontSize: '14px', fontFamily: 'Inter' }} role="alert">
            {error}
          </div>
        )}

        <p className="lazo-auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
