import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { changePassword } from '../api/users.js';
import dashboardBg from '../assets/dashboard-bg.jpg';

const FONT_SIZES = [
  { key: 'small', label: 'Small', px: '13px' },
  { key: 'medium', label: 'Medium', px: '15px' },
  { key: 'large', label: 'Large', px: '17px' },
  { key: 'xlarge', label: 'XL', px: '19px' },
];

const FONT_FAMILIES = [
  { key: 'inter', label: 'Inter', family: "'Inter', sans-serif" },
  { key: 'system', label: 'System', family: 'system-ui, sans-serif' },
  { key: 'mono', label: 'Mono', family: "'SF Mono', 'Fira Code', monospace" },
  { key: 'serif', label: 'Serif', family: "'Georgia', 'Times New Roman', serif" },
];

const THEMES = [
  { key: 'dark', label: 'Dark', icon: '🌙' },
  { key: 'light', label: 'Light', icon: '☀️' },
  { key: 'system', label: 'System', icon: '💻' },
];

export default function Settings() {
  const navigate = useNavigate();
  const { user, accessToken } = useAuth();
  const { settings, updateSetting } = useSettings();

  // Password modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Delete modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleChangePassword = async () => {
    setPwError('');
    if (!currentPw || !newPw) {
      setPwError('All fields are required');
      return;
    }
    if (newPw.length < 8) {
      setPwError('New password must be at least 8 characters');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('Passwords do not match');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword({ currentPassword: currentPw, newPassword: newPw }, accessToken);
      setShowPasswordModal(false);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      showToast('Password changed successfully!');
    } catch (err) {
      setPwError(err?.response?.data?.message || 'Failed to change password');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="settings-page page-enter" style={{ backgroundImage: `url(${dashboardBg})` }}>
      <div className="profile-overlay" />
      <div className="settings-container">
        {/* Back button */}
        <button className="profile-back-btn" onClick={() => navigate(-1)} aria-label="Go back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          Back
        </button>

        <h1 className="profile-title">Settings</h1>

        {/* ── APPEARANCE ── */}
        <div className="settings-section-header">APPEARANCE</div>
        <div className="settings-card">
          {/* Theme */}
          <div className="settings-row">
            <span className="settings-label">Theme</span>
            <div className="settings-pill-group">
              {THEMES.map((t) => (
                <button
                  key={t.key}
                  className={`settings-theme-card ${settings.theme === t.key ? 'active' : ''}`}
                  onClick={() => updateSetting('theme', t.key)}
                >
                  <span className="settings-theme-icon">{t.icon}</span>
                  <span className="settings-theme-label">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Font Size */}
          <div className="settings-row">
            <span className="settings-label">Font Size</span>
            <div className="settings-pill-group">
              {FONT_SIZES.map((f) => (
                <button
                  key={f.key}
                  className={`settings-pill ${settings.fontSize === f.key ? 'active' : ''}`}
                  onClick={() => updateSetting('fontSize', f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font Family */}
          <div className="settings-row">
            <span className="settings-label">Font</span>
            <div className="settings-pill-group">
              {FONT_FAMILIES.map((f) => (
                <button
                  key={f.key}
                  className={`settings-pill ${settings.fontFamily === f.key ? 'active' : ''}`}
                  onClick={() => updateSetting('fontFamily', f.key)}
                  style={{ fontFamily: f.family }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font preview */}
          <div className="settings-font-preview">
            The quick brown fox jumps over the lazy dog.
          </div>
        </div>

        {/* ── NOTIFICATIONS ── */}
        <div className="settings-section-header">NOTIFICATIONS</div>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-label">Enable notifications</span>
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => updateSetting('notificationsEnabled', e.target.checked)}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
          <div className="settings-row">
            <span className="settings-label">Message sounds</span>
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={settings.messageSound}
                onChange={(e) => updateSetting('messageSound', e.target.checked)}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
        </div>

        {/* ── MESSAGING ── */}
        <div className="settings-section-header">MESSAGING</div>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-label">Press Enter to send</span>
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={settings.enterToSend}
                onChange={(e) => updateSetting('enterToSend', e.target.checked)}
              />
              <span className="settings-toggle-slider" />
            </label>
          </div>
        </div>

        {/* ── PRIVACY & SECURITY ── */}
        <div className="settings-section-header">PRIVACY & SECURITY</div>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-label">Account created</span>
            <span className="settings-value">
              {user?.createdAt
                ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
                : '—'}
            </span>
          </div>
          <div className="settings-row">
            <span className="settings-label">Change Password</span>
            <button className="settings-action-btn" onClick={() => setShowPasswordModal(true)}>
              Change
            </button>
          </div>
          <div className="settings-row" style={{ borderBottom: 'none' }}>
            <span className="settings-label" style={{ color: '#ef4444' }}>Delete Account</span>
            <button
              className="settings-action-btn settings-action-btn--danger"
              onClick={() => setShowDeleteModal(true)}
            >
              Delete
            </button>
          </div>
        </div>

        {/* ── ABOUT ── */}
        <div className="settings-section-header">ABOUT</div>
        <div className="settings-card">
          <div className="settings-row">
            <span className="settings-label">App version</span>
            <span className="settings-value">1.0.0</span>
          </div>
          <div className="settings-row" style={{ borderBottom: 'none' }}>
            <span className="settings-label">Made with ❤️</span>
            <span className="settings-value">Lazo Team</span>
          </div>
        </div>

        <div style={{ height: '40px' }} />
      </div>

      {/* ── Password Modal ── */}
      {showPasswordModal && (
        <div className="settings-modal-overlay" onClick={() => setShowPasswordModal(false)}>
          <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="settings-modal-title">Change Password</h2>
            {pwError && <div className="settings-modal-error">{pwError}</div>}
            <input
              className="settings-modal-input"
              type="password"
              placeholder="Current password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
            />
            <input
              className="settings-modal-input"
              type="password"
              placeholder="New password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
            />
            <input
              className="settings-modal-input"
              type="password"
              placeholder="Confirm new password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
            />
            <div className="settings-modal-actions">
              <button className="settings-modal-cancel" onClick={() => setShowPasswordModal(false)}>
                Cancel
              </button>
              <button className="settings-modal-confirm" onClick={handleChangePassword} disabled={pwSaving}>
                {pwSaving ? 'Saving…' : 'Change Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete Account Modal ── */}
      {showDeleteModal && (
        <div className="settings-modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="settings-modal-title" style={{ color: '#ef4444' }}>Delete Account</h2>
            <p style={{ color: '#888', fontSize: '14px', margin: '0 0 20px' }}>
              This action is permanent and cannot be undone. All your data, messages, and settings will be deleted.
            </p>
            <div className="settings-modal-actions">
              <button className="settings-modal-cancel" onClick={() => setShowDeleteModal(false)}>
                Cancel
              </button>
              <button
                className="settings-modal-confirm settings-modal-confirm--danger"
                onClick={() => {
                  setShowDeleteModal(false);
                  showToast('Account deletion is not yet supported');
                }}
              >
                Delete My Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && <div className="profile-toast">{toast}</div>}
    </div>
  );
}
