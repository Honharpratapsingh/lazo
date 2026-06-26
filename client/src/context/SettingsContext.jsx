import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getMe, updateSettings as updateSettingsApi } from '../api/users.js';

const SettingsContext = createContext(null);

const STORAGE_KEY = 'sc_settings';

const DEFAULTS = {
  theme: 'dark',
  fontSize: 'medium',
  fontFamily: 'inter',
  messageSound: true,
  notificationsEnabled: true,
  enterToSend: true,
  language: 'en',
};

const FONT_SIZE_MAP = {
  small: '13px',
  medium: '15px',
  large: '17px',
  xlarge: '19px',
};

const FONT_FAMILY_MAP = {
  inter: "'Inter', sans-serif",
  system: 'system-ui, -apple-system, sans-serif',
  mono: "'SF Mono', 'Fira Code', 'Consolas', monospace",
  serif: "'Georgia', 'Times New Roman', serif",
};

function applySettingsToDOM(settings) {
  const root = document.documentElement;

  // Font size
  root.style.setProperty('--font-size-base', FONT_SIZE_MAP[settings.fontSize] || '15px');

  // Font family
  root.style.setProperty('--font-family-base', FONT_FAMILY_MAP[settings.fontFamily] || "'Inter', sans-serif");
  document.body.style.fontFamily = 'var(--font-family-base)';

  // Theme
  const effectiveTheme = settings.theme === 'system'
    ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : settings.theme;

  if (effectiveTheme === 'light') {
    root.setAttribute('data-theme', 'light');
  } else {
    root.removeAttribute('data-theme');
  }
}

function loadCachedSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULTS };
}

export function SettingsProvider({ children }) {
  const { accessToken } = useAuth();
  const [settings, setSettings] = useState(() => {
    const cached = loadCachedSettings();
    applySettingsToDOM(cached);
    return cached;
  });

  // Load from API on mount / when accessToken changes
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    getMe(accessToken)
      .then((res) => {
        if (cancelled) return;
        const serverSettings = res.data?.data?.settings;
        if (serverSettings) {
          const merged = { ...DEFAULTS, ...serverSettings };
          setSettings(merged);
          applySettingsToDOM(merged);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        }
      })
      .catch(() => { /* use cached */ });

    return () => { cancelled = true; };
  }, [accessToken]);

  // Listen for OS theme changes when set to 'system'
  useEffect(() => {
    if (settings.theme !== 'system') return;

    const mql = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => applySettingsToDOM(settings);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [settings.theme, settings]);

  const updateSetting = useCallback(
    async (key, value) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        applySettingsToDOM(next);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        return next;
      });

      // Persist to backend (fire-and-forget)
      if (accessToken) {
        try {
          await updateSettingsApi({ [key]: value }, accessToken);
        } catch {
          /* silently ignore — local state is authoritative */
        }
      }
    },
    [accessToken]
  );

  const value = useMemo(
    () => ({ settings, updateSetting }),
    [settings, updateSetting]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}
