import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { uploadAvatar, updateProfile } from '../api/users.js';
import dashboardBg from '../assets/dashboard-bg.jpg';

export default function Profile() {
  const { user, accessToken, updateUser } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);
  const [toast, setToast] = useState('');

  const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const avatarSrc = previewUrl
    || (user?.avatar ? (user.avatar.startsWith('http') ? user.avatar : `${backendUrl}${user.avatar}`) : null);

  const initial = (user?.name || 'U').charAt(0).toUpperCase();

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Only JPG, PNG, or WebP images are allowed');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image must be smaller than 5MB');
      return;
    }

    // Show instant preview
    const preview = URL.createObjectURL(file);
    setPreviewUrl(preview);

    // Upload
    setUploading(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await uploadAvatar(formData, accessToken, (evt) => {
        const p = Math.round((evt.loaded * 100) / (evt.total || 1));
        setUploadProgress(p);
      });
      const avatarUrl = res.data?.avatarUrl;
      if (avatarUrl) {
        updateUser({ avatar: avatarUrl });
        showToast('Avatar updated successfully!');
      }
    } catch (err) {
      showToast('Failed to upload avatar');
      setPreviewUrl(null);
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSaveName = async () => {
    const trimmed = nameValue.trim();
    if (!trimmed || trimmed.length < 2) {
      showToast('Name must be at least 2 characters');
      return;
    }
    setSavingName(true);
    try {
      await updateProfile({ name: trimmed }, accessToken);
      updateUser({ name: trimmed });
      setEditingName(false);
      showToast('Name updated successfully!');
    } catch {
      showToast('Failed to update name');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="profile-page page-enter" style={{ backgroundImage: `url(${dashboardBg})` }}>
      <div className="profile-overlay" />
      <div className="profile-container">
        {/* Back button */}
        <button
          className="profile-back-btn"
          onClick={() => navigate(-1)}
          aria-label="Go back"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"></polyline>
          </svg>
          Back
        </button>

        <h1 className="profile-title">Profile</h1>

        {/* Avatar section */}
        <div className="profile-avatar-section">
          <div
            className="profile-avatar-wrap"
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            aria-label="Change avatar"
          >
            {avatarSrc ? (
              <img src={avatarSrc} alt="Avatar" className="profile-avatar-img" />
            ) : (
              <div className="profile-avatar-initial">{initial}</div>
            )}
            <div className="profile-avatar-hover-overlay">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
              </svg>
            </div>
            {uploading && (
              <div className="profile-avatar-progress">
                <div className="profile-avatar-progress-ring">
                  <svg viewBox="0 0 36 36">
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="3"
                    />
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="#fff"
                      strokeWidth="3"
                      strokeDasharray={`${uploadProgress}, 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            style={{ display: 'none' }}
          />
          <p className="profile-avatar-hint">Tap to change photo</p>
        </div>

        {/* User info */}
        <div className="profile-info-card">
          <div className="profile-info-row">
            <div className="profile-info-label">Name</div>
            <div className="profile-info-value-row">
              {editingName ? (
                <>
                  <input
                    className="profile-name-input"
                    type="text"
                    value={nameValue}
                    onChange={(e) => setNameValue(e.target.value)}
                    maxLength={50}
                    autoFocus
                  />
                  <button
                    className="profile-save-btn"
                    onClick={handleSaveName}
                    disabled={savingName}
                  >
                    {savingName ? '…' : 'Save'}
                  </button>
                  <button
                    className="profile-cancel-btn"
                    onClick={() => {
                      setEditingName(false);
                      setNameValue(user?.name || '');
                    }}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <span className="profile-info-value">{user?.name || 'Unknown'}</span>
                  <button
                    className="profile-edit-btn"
                    onClick={() => setEditingName(true)}
                    aria-label="Edit name"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="profile-info-row">
            <div className="profile-info-label">Email</div>
            <div className="profile-info-value-row">
              <span className="profile-info-value">{user?.email || ''}</span>
            </div>
          </div>

          <div className="profile-info-row" style={{ borderBottom: 'none' }}>
            <div className="profile-info-label">Member since</div>
            <div className="profile-info-value-row">
              <span className="profile-info-value">
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
                  : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="profile-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
