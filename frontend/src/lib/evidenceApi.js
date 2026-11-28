import { apiFetch } from './apiClient';

export const evidenceApi = {
  list: async (incidentId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/incidents/${incidentId}/evidence${query ? `?${query}` : ''}`);
  },

  get: async (id) => {
    return apiFetch(`/evidence/${id}`);
  },

  add: async (incidentId, data) => {
    return apiFetch(`/incidents/${incidentId}/evidence`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiFetch(`/evidence/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  delete: async (id) => {
    return apiFetch(`/evidence/${id}`, {
      method: 'DELETE',
    });
  },

  getTypes: async () => {
    return apiFetch('/evidence/types');
  },
};