import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');

  useEffect(() => {
    async function handleCallback() {
      const token = searchParams.get('token');
      const refreshToken = searchParams.get('refreshToken');
      const userId = searchParams.get('userId');

      if (!token || !refreshToken || !userId) {
        setError('Missing authentication data');
        setTimeout(() => navigate('/login', { replace: true }), 2000);
        return;
      }

      try {
        // Store tokens in localStorage
        localStorage.setItem('sc_access_token', token);
        localStorage.setItem('sc_refresh_token', refreshToken);

        // Fetch user profile
        const apiUrl = import.meta.env.VITE_API_URL || '';
        const res = await fetch(`${apiUrl}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        const userData = data?.data || { id: userId };
        localStorage.setItem('sc_user', JSON.stringify(userData));

        // Force full reload to let AuthContext pick up localStorage
        window.location.replace('/dashboard');
      } catch (err) {
        console.error('Auth callback error:', err);
        setError('Failed to complete sign in');
        setTimeout(() => navigate('/login', { replace: true }), 2000);
      }
    }

    handleCallback();
  }, [searchParams, navigate]);

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0A0A0A',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'Inter, sans-serif',
    }}>
      {error ? (
        <p style={{ color: '#ef4444', fontSize: '15px' }}>{error}</p>
      ) : (
        <>
          <div className="sc-spinner sc-spinner--lg" role="status" aria-label="Loading" />
          <p style={{ color: '#888888', fontSize: '15px', marginTop: '20px' }}>
            Signing you in...
          </p>
        </>
      )}
    </div>
  );
}
