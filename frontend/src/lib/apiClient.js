import axios from 'axios';

export const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status = 500, retryAfter = null, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter;
    this.data = data;
    this.isAuthError = status === 401;
    this.isRateLimit = status === 429;
  }
}

export const getAuthToken = () => {
  try {
    return localStorage.getItem('sentinel_auth_token');
  } catch {
    return null;
  }
};

export const setAuthToken = (token) => {
  try {
    if (token) {
      localStorage.setItem('sentinel_auth_token', token);
    } else {
      localStorage.removeItem('sentinel_auth_token');
    }
  } catch (err) {
    console.warn('Could not persist auth token:', err);
  }
};

export const clearAuthToken = () => {
  try {
    localStorage.removeItem('sentinel_auth_token');
  } catch (err) {
    console.warn('Could not remove auth token:', err);
  }
};

export const authHeaders = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export async function apiFetch(path, options = {}) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...authHeaders(),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      // If unauthorized on protected route, notify application
      if (path !== '/login' && path !== '/register') {
        clearAuthToken();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('sentinel:unauthorized', { detail: { path } }));
        }
      }
      throw new ApiError(data.error || 'Unauthorized: Please log in again', 401, null, data);
    }

    if (response.status === 429) {
      const retryAfterVal = response.headers.get('Retry-After') || 
                            response.headers.get('RateLimit-Reset') || 
                            data.retryAfter || 60;
      const retryAfter = parseInt(retryAfterVal, 10) || 60;
      throw new ApiError(data.error || `Too many requests. Please wait ${retryAfter}s before retrying.`, 429, retryAfter, data);
    }

    throw new ApiError(data.error || data.errors?.[0]?.msg || 'API request failed', response.status, null, data);
  }

  return data;
}

const api = axios.create({
  baseURL: API_BASE,
  timeout: 8000,
});

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearAuthToken();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sentinel:unauthorized', { detail: { url: error.config?.url } }));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
