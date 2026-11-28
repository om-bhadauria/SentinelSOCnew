import { apiFetch } from './apiClient';

export const playbookApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/playbooks${query ? `?${query}` : ''}`);
  },

  getCategories: async () => {
    return apiFetch('/playbooks/categories');
  },

  get: async (id) => {
    return apiFetch(`/playbooks/${id}`);
  },

  create: async (data) => {
    return apiFetch('/playbooks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  update: async (id, data) => {
    return apiFetch(`/playbooks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  delete: async (id) => {
    return apiFetch(`/playbooks/${id}`, {
      method: 'DELETE',
    });
  },

  startExecution: async (playbookId, incidentId) => {
    return apiFetch(`/playbooks/${playbookId}/execute`, {
      method: 'POST',
      body: JSON.stringify({ incidentId }),
    });
  },

  executeStep: async (executionId, stepIndex, stepResult) => {
    return apiFetch(`/playbook-executions/${executionId}/step`, {
      method: 'POST',
      body: JSON.stringify({ stepIndex, stepResult }),
    });
  },

  listExecutions: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/playbook-executions${query ? `?${query}` : ''}`);
  },

  getExecution: async (id) => {
    return apiFetch(`/playbook-executions/${id}`);
  },
};