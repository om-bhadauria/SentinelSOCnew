import { apiFetch } from './apiClient';

export const responseRequestApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/response-requests${query ? `?${query}` : ''}`);
  },

  get: async (id) => {
    return apiFetch(`/response-requests/${id}`);
  },

  create: async (data) => {
    return apiFetch('/response-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  approve: async (id, reviewNotes) => {
    return apiFetch(`/response-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  },

  reject: async (id, reviewNotes) => {
    return apiFetch(`/response-requests/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reviewNotes }),
    });
  },

  execute: async (id) => {
    return apiFetch(`/response-requests/${id}/execute`, {
      method: 'POST',
    });
  },

  getActionTypes: async () => {
    return apiFetch('/response-requests/types/actions');
  },

  getTargetTypes: async () => {
    return apiFetch('/response-requests/types/targets');
  },
};