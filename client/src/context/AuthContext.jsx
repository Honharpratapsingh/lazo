import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import * as authApi from '../api/auth.js';

const AuthContext = createContext(null);

const STORAGE_KEYS = {
  USER: 'sc_user',
  ACCESS_TOKEN: 'sc_access_token',
  REFRESH_TOKEN: 'sc_refresh_token',
};

function getErrorMessage(err) {
  const msg = err?.response?.data?.message;
  return typeof msg === 'string' ? msg : err?.message || 'Something went wrong';
}

function loadFromStorage() {
  try {
    const userRaw = localStorage.getItem(STORAGE_KEYS.USER);
    const at = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const rt = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    if (userRaw && at) {
      return { user: JSON.parse(userRaw), accessToken: at, refreshToken: rt || null };
    }
  } catch {
    /* corrupted storage — start fresh */
  }
  return { user: null, accessToken: null, refreshToken: null };
}

function persistToStorage(user, accessToken, refreshToken) {
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  if (refreshToken) {
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  } else {
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  }
}

function clearStorage() {
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
}

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [refreshTokenValue, setRefreshTokenValue] = useState(null);

  // Initialize state from localStorage on mount
  useEffect(() => {
    const stored = loadFromStorage();
    if (stored.user && stored.accessToken) {
      setUser(stored.user);
      setAccessToken(stored.accessToken);
      setRefreshTokenValue(stored.refreshToken);
    }
    setLoading(false);
  }, []);

  // Sync state when the axios interceptor auto-refreshes the token
  useEffect(() => {
    function handleTokenRefreshed(e) {
      const { accessToken: newAt, refreshToken: newRt } = e.detail || {};
      if (newAt) setAccessToken(newAt);
      if (newRt) setRefreshTokenValue(newRt);
    }
    window.addEventListener('sc_token_refreshed', handleTokenRefreshed);
    return () => window.removeEventListener('sc_token_refreshed', handleTokenRefreshed);
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await authApi.login(email, password);
    if (!res.data?.success || !res.data?.data) {
      throw new Error(res.data?.message || 'Login failed');
    }
    const { user: u, accessToken: at, refreshToken: rt } = res.data.data;
    setUser(u);
    setAccessToken(at);
    setRefreshTokenValue(rt ?? null);
    persistToStorage(u, at, rt ?? null);
    return u;
  }, []);

  const signup = useCallback(async (name, email, password) => {
    const res = await authApi.signup(name, email, password);
    if (!res.data?.success || !res.data?.data) {
      throw new Error(res.data?.message || 'Signup failed');
    }
    const { user: u, accessToken: at, refreshToken: rt } = res.data.data;
    setUser(u);
    setAccessToken(at);
    setRefreshTokenValue(rt ?? null);
    persistToStorage(u, at, rt ?? null);
    return u;
  }, []);

  const logout = useCallback(async () => {
    if (accessToken) {
      try {
        await authApi.logout(accessToken);
      } catch {
        /* still clear local session */
      }
    }
    setUser(null);
    setAccessToken(null);
    setRefreshTokenValue(null);
    clearStorage();
  }, [accessToken]);

  const updateUser = useCallback((updates) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next));
      } catch { /* ignore */ }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      refreshToken: refreshTokenValue,
      loading,
      login,
      logout,
      signup,
      updateUser,
      getErrorMessage,
    }),
    [
      user,
      accessToken,
      refreshTokenValue,
      loading,
      login,
      logout,
      signup,
      updateUser,
    ]
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
