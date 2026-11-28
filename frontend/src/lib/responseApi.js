import { apiFetch } from './apiClient';

export const responseApi = {
  execute: async (action, payload) => {
    return apiFetch('/response/execute', {
      method: 'POST',
      body: JSON.stringify({ action, payload }),
    });
  },

  getConfig: async () => {
    return apiFetch('/response/config');
  },

  updateConfig: async (config) => {
    return apiFetch('/response/config', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  getAuditLogs: async () => {
    return apiFetch('/response/audit');
  },
};