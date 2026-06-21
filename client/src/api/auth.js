import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
});

// Auto-refresh: intercept 401/403, refresh the access token, retry
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Only attempt refresh once per request, only on auth errors,
    // and NOT for auth endpoints themselves (login, signup, refresh, logout)
    const requestUrl = originalRequest.url || '';
    if (
      (error.response?.status === 401 || error.response?.status === 403) &&
      !originalRequest._retried &&
      !requestUrl.includes('/api/auth/')
    ) {
      originalRequest._retried = true;

      const storedRefresh = localStorage.getItem('sc_refresh_token');
      if (storedRefresh) {
        try {
          const refreshRes = await axios.post(
            `${api.defaults.baseURL}/api/auth/refresh`,
            { refreshToken: storedRefresh }
          );

          const newAccess = refreshRes.data?.data?.accessToken;
          const newRefresh = refreshRes.data?.data?.refreshToken;

          if (newAccess) {
            // Persist new tokens
            localStorage.setItem('sc_access_token', newAccess);
            if (newRefresh) {
              localStorage.setItem('sc_refresh_token', newRefresh);
            }

            // Dispatch a custom event so AuthContext can pick up the new token
            window.dispatchEvent(
              new CustomEvent('sc_token_refreshed', {
                detail: { accessToken: newAccess, refreshToken: newRefresh },
              })
            );

            // Retry the original request with the new token
            originalRequest.headers['Authorization'] = `Bearer ${newAccess}`;
            return api(originalRequest);
          }
        } catch {
          // Refresh failed — clear session and let error propagate
          localStorage.removeItem('sc_user');
          localStorage.removeItem('sc_access_token');
          localStorage.removeItem('sc_refresh_token');
        }
      }
    }

    return Promise.reject(error);
  }
);

/**
 * @param {string} name
 * @param {string} email
 * @param {string} password
 */
export function signup(name, email, password) {
  return api.post('/api/auth/signup', { name, email, password });
}

/**
 * @param {string} email
 * @param {string} password
 */
export function login(email, password) {
  return api.post('/api/auth/login', { email, password });
}

/**
 * @param {string} accessToken
 */
export function logout(accessToken) {
  return api.post(
    '/api/auth/logout',
    {},
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
}

/**
 * @param {string} token — refresh token
 */
export function refreshToken(token) {
  return api.post('/api/auth/refresh', { refreshToken: token });
}

export { api };
