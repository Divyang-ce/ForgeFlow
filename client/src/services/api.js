import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Attach JWT token automatically to every API request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('forgeflow_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Handle authentication errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      const isAuthRequest =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/auth/forgot-password') ||
        requestUrl.includes('/auth/reset-password');

      if (!isAuthRequest) {
        localStorage.removeItem('forgeflow_token');
        localStorage.removeItem('forgeflow_user');

        // Redirect only if the user is currently outside the public auth pages.
        const path = window.location.pathname;
        const isPublicPath =
          path === '/login' ||
          path === '/register' ||
          path === '/signup' ||
          path === '/forgot-password' ||
          path.startsWith('/reset-password/');

        if (!isPublicPath) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;