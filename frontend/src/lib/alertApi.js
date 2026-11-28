import { apiFetch } from './apiClient';

export const alertApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/alerts${query ? `?${query}` : ''}`);
  },

  create: async (data) => {
    return apiFetch('/alerts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};