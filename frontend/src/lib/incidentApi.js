import { apiFetch } from './apiClient';

export const incidentApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/incidents${query ? `?${query}` : ''}`);
  },

  getStats: async () => {
    return apiFetch('/incidents/stats');
  },

  get: async (id) => {
    return apiFetch(`/incidents/${id}`);
  },

  create: async (data) => {
    return apiFetch('/incidents', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiFetch(`/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  updateStatus: async (id, status) => {
    return apiFetch(`/incidents/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  assign: async (id, assignedTo) => {
    return apiFetch(`/incidents/${id}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ assignedTo }),
    });
  },

  addNote: async (id, note, author) => {
    return apiFetch(`/incidents/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note, author }),
    });
  },

  getTimeline: async (id) => {
    return apiFetch(`/incidents/${id}/timeline`);
  },

  getAlerts: async (id) => {
    return apiFetch(`/incidents/${id}/alerts`);
  },

  getEvidence: async (id) => {
    return apiFetch(`/incidents/${id}/evidence`);
  },

  addEvidence: async (id, evidence) => {
    return apiFetch(`/incidents/${id}/evidence`, {
      method: 'POST',
      body: JSON.stringify(evidence),
    });
  },

  updatePriority: async (id, priority) => {
    return apiFetch(`/incidents/${id}/priority`, {
      method: 'PATCH',
      body: JSON.stringify({ priority }),
    });
  },

  resolve: async (id, resolution_summary, closure_reason) => {
    return apiFetch(`/incidents/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution_summary, closure_reason }),
    });
  },

  close: async (id, closure_reason) => {
    return apiFetch(`/incidents/${id}/close`, {
      method: 'POST',
      body: JSON.stringify({ closure_reason }),
    });
  },

  getInvestigationStats: async (id) => {
    return apiFetch(`/incidents/${id}/investigation-stats`);
  },
};