import { apiFetch } from './apiClient';

export const scanApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/scans${query ? `?${query}` : ''}`);
  },

  getStats: async () => {
    return apiFetch('/scans/stats');
  },

  getTypes: async () => {
    return apiFetch('/scans/types');
  },

  create: async (data) => {
    return apiFetch('/scans', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  get: async (id) => {
    return apiFetch(`/scans/${id}`);
  },

  getResults: async (id) => {
    return apiFetch(`/scans/${id}/results`);
  },

  cancel: async (id) => {
    return apiFetch(`/scans/${id}/cancel`, {
      method: 'POST',
    });
  },

  // Findings
  listFindings: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/scan-findings${query ? `?${query}` : ''}`);
  },

  updateFindingStatus: async (id, status) => {
    return apiFetch(`/scan-findings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  // Schedules
  listSchedules: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/scan-schedules${query ? `?${query}` : ''}`);
  },

  getSchedule: async (id) => {
    return apiFetch(`/scan-schedules/${id}`);
  },

  createSchedule: async (data) => {
    return apiFetch('/scan-schedules', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateSchedule: async (id, data) => {
    return apiFetch(`/scan-schedules/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteSchedule: async (id) => {
    return apiFetch(`/scan-schedules/${id}`, {
      method: 'DELETE',
    });
  },

  // Device-Scan linkage
  linkDeviceScan: async (deviceId, scanJobId, scanType) => {
    return apiFetch('/device-scans', {
      method: 'POST',
      body: JSON.stringify({ deviceId, scanJobId, scanType }),
    });
  },
};