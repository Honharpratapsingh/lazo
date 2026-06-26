import { api } from './auth.js';

function authHeaders(accessToken) {
  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

/**
 * Fetch all users except the logged-in user.
 * @param {string} accessToken
 */
export function getUsers(accessToken) {
  return api.get('/api/users', {
    headers: authHeaders(accessToken),
  });
}

/**
 * Search users by name or email.
 * @param {string} accessToken
 * @param {string} query
 */
export function searchUsers(accessToken, query) {
  return api.get('/api/users/search', {
    params: { q: query },
    headers: authHeaders(accessToken),
  });
}

/**
 * Fetch current user profile.
 * @param {string} accessToken
 */
export function getMe(accessToken) {
  return api.get('/api/users/me', {
    headers: authHeaders(accessToken),
  });
}

/**
 * Upload avatar image.
 * @param {FormData} formData - must contain 'avatar' file
 * @param {string} accessToken
 * @param {function} onUploadProgress
 */
export function uploadAvatar(formData, accessToken, onUploadProgress) {
  return api.post('/api/users/upload-avatar', formData, {
    headers: {
      ...authHeaders(accessToken),
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress,
  });
}

/**
 * Update user profile (name).
 * @param {{ name: string }} data
 * @param {string} accessToken
 */
export function updateProfile(data, accessToken) {
  return api.put('/api/users/profile', data, {
    headers: authHeaders(accessToken),
  });
}

/**
 * Update user settings.
 * @param {object} settings
 * @param {string} accessToken
 */
export function updateSettings(settings, accessToken) {
  return api.put('/api/users/settings', settings, {
    headers: authHeaders(accessToken),
  });
}

/**
 * Change user password.
 * @param {{ currentPassword: string, newPassword: string }} data
 * @param {string} accessToken
 */
export function changePassword(data, accessToken) {
  return api.put('/api/users/change-password', data, {
    headers: authHeaders(accessToken),
  });
}
