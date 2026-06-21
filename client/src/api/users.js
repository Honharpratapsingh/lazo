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
