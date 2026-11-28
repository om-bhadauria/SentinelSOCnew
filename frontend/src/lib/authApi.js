import { apiFetch, setAuthToken, clearAuthToken } from './apiClient';

async function requestAuth(path, payload) {
  const data = await apiFetch(path, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (data.token) {
    setAuthToken(data.token);
  }

  return data.user;
}

export const authApi = {
  login: ({ email, password }) => requestAuth('/login', { email, password }),
  register: ({ name, email, password }) => requestAuth('/register', { name, email, password }),
  logout: () => {
    clearAuthToken();
    try {
      localStorage.removeItem('sentinel_current_user');
    } catch {
      // ignore storage errors
    }
  },
};
