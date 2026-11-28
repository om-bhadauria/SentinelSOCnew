import { apiFetch } from './apiClient';

export const analyticsApi = {
  getExecutiveOverview: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/executive${query ? `?${query}` : ''}`);
  },

  getSecurityEvents: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/events${query ? `?${query}` : ''}`);
  },

  getAlertAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/alerts${query ? `?${query}` : ''}`);
  },

  getIncidentAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/incidents${query ? `?${query}` : ''}`);
  },

  getThreatIntelAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/threat-intel${query ? `?${query}` : ''}`);
  },

  getDeviceAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/devices${query ? `?${query}` : ''}`);
  },

  getScanAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/scans${query ? `?${query}` : ''}`);
  },

  getResponseInvestigationAnalytics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/response-investigation${query ? `?${query}` : ''}`);
  },

  getRiskSummary: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/risk-summary${query ? `?${query}` : ''}`);
  },

  getTimeRangePresets: async () => {
    return apiFetch('/analytics/time-ranges');
  },

  getTrendComparison: async (currentRange, comparisonRange) => {
    const query = new URLSearchParams({ currentRange, comparisonRange }).toString();
    return apiFetch(`/analytics/trend-comparison?${query}`);
  },

  getTopMetrics: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiFetch(`/analytics/top-metrics${query ? `?${query}` : ''}`);
  },

  exportCSV: async (type, params = {}) => {
    const query = new URLSearchParams({ type, ...params }).toString();
    return apiFetch(`/analytics/export/csv?${query}`);
  },

  exportReport: async (reportType, params = {}) => {
    const query = new URLSearchParams({ reportType, ...params }).toString();
    return apiFetch(`/analytics/export/report?${query}`);
  },

  downloadCSV: async (type, params = {}) => {
    const query = new URLSearchParams({ type, ...params }).toString();
    const response = await fetch(`/api/analytics/export/csv?${query}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('sentinel_token')}` },
    });
    if (!response.ok) throw new Error('Export failed');
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics_${type}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  downloadReport: async (reportType, params = {}) => {
    const query = new URLSearchParams({ reportType, ...params }).toString();
    const response = await fetch(`/api/analytics/export/report?${query}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('sentinel_token')}` },
    });
    if (!response.ok) throw new Error('Export failed');
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}_report_${new Date().toISOString().split('T')[0]}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },
};