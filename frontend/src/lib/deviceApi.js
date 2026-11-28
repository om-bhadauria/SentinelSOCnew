import { apiFetch } from './apiClient';

export const deviceApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/devices${query ? `?${query}` : ''}`);
  },

  getStats: async () => {
    return apiFetch('/devices/stats');
  },

  getTypes: async () => {
    return apiFetch('/devices/types');
  },

  get: async (id) => {
    return apiFetch(`/devices/${id}`);
  },

  update: async (id, data) => {
    return apiFetch(`/devices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deactivate: async (id) => {
    return apiFetch(`/devices/${id}/deactivate`, {
      method: 'POST',
    });
  },

  getAlerts: async (id) => {
    return apiFetch(`/devices/${id}/alerts`);
  },

  getIncidents: async (id) => {
    return apiFetch(`/devices/${id}/incidents`);
  },

  getScans: async (id) => {
    return apiFetch(`/devices/${id}/scans`);
  },

  getRisk: async (id) => {
    return apiFetch(`/devices/${id}/risk`);
  },

  heartbeat: async (id, ip, metadata) => {
    return apiFetch(`/device/heartbeat/${id}`, {
      method: 'POST',
      body: JSON.stringify({ ip, metadata }),
    });
  },

  register: async (userId, deviceId, deviceMetadata, ip) => {
    return apiFetch('/device/register', {
      method: 'POST',
      body: JSON.stringify({ userId, deviceId, deviceMetadata, ip }),
    });
  },
};