import { useState, useEffect, useCallback } from 'react';
import { incidentApi } from '../lib/incidentApi';
import { alertApi } from '../lib/alertApi';
import { playbookApi } from '../lib/playbookApi';
import { responseRequestApi } from '../lib/responseRequestApi';

export function useIncidents(filters = {}) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });

  const fetchIncidents = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit: 20,
        ...filters,
      };
      const response = await incidentApi.list(params);
      if (response.success) {
        setIncidents(response.data);
        setPagination({
          page: response.page,
          limit: response.limit,
          total: response.total,
          totalPages: response.totalPages,
        });
      }
    } catch (err) {
      setError(err.message);
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchIncidents(1);
  }, [fetchIncidents]);

  const refetch = useCallback(() => fetchIncidents(pagination.page), [fetchIncidents, pagination.page]);

  return {
    incidents,
    loading,
    error,
    pagination,
    refetch,
    setPage: fetchIncidents,
  };
}

export function useIncidentStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.getStats();
      if (response.success) {
        setStats(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, refetch: fetchStats };
}

export function useIncident(id) {
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchIncident = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.get(id);
      if (response.success) {
        setIncident(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchIncident();
  }, [fetchIncident]);

  return { incident, loading, error, refetch: fetchIncident };
}

export function useIncidentTimeline(id) {
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTimeline = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.getTimeline(id);
      if (response.success) {
        setTimeline(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTimeline();
  }, [fetchTimeline]);

  return { timeline, loading, error, refetch: fetchTimeline };
}

export function useIncidentActions() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const updateIncident = async (id, data) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.update(id, data);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.updateStatus(id, status);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const assignIncident = async (id, assignedTo) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.assign(id, assignedTo);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const addNote = async (id, note, author) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.addNote(id, note, author);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updatePriority = async (id, priority) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.updatePriority(id, priority);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const resolveIncident = async (id, resolution_summary, closure_reason) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.resolve(id, resolution_summary, closure_reason);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const closeIncident = async (id, closure_reason) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.close(id, closure_reason);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const addEvidence = async (id, evidence) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.addEvidence(id, evidence);
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { updateIncident, updateStatus, assignIncident, addNote, updatePriority, resolveIncident, closeIncident, addEvidence, loading, error };
}

export function useIncidentEvidence(incidentId) {
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchEvidence = useCallback(async () => {
    if (!incidentId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.getEvidence(incidentId);
      if (response.success) {
        setEvidence(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    fetchEvidence();
  }, [fetchEvidence]);

  const addEvidence = async (data) => {
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.addEvidence(incidentId, data);
      if (response.success) {
        setEvidence(prev => [response.data.evidence?.[response.data.evidence.length - 1], ...prev].filter(Boolean));
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { evidence, loading, error, refetch: fetchEvidence, addEvidence };
}

export function useIncidentInvestigationStats(id) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await incidentApi.getInvestigationStats(id);
      if (response.success) {
        setStats(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, refetch: fetchStats };
}

export function useAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await alertApi.list();
      if (response.success) {
        setAlerts(response.data);
      }
    } catch (err) {
      setError(err.message);
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  return { alerts, loading, error, refetch: fetchAlerts };
}

export function usePlaybooks(filters = {}) {
  const [playbooks, setPlaybooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });

  const fetchPlaybooks = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 20, ...filters };
      const response = await playbookApi.list(params);
      if (response.success) {
        setPlaybooks(response.data);
        setPagination({
          page: response.page,
          limit: response.limit,
          total: response.total,
          totalPages: response.totalPages,
        });
      }
    } catch (err) {
      setError(err.message);
      setPlaybooks([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchPlaybooks(1);
  }, [fetchPlaybooks]);

  const refetch = useCallback(() => fetchPlaybooks(pagination.page), [fetchPlaybooks, pagination.page]);

  return { playbooks, loading, error, pagination, refetch };
}

export function usePlaybook(id) {
  const [playbook, setPlaybook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPlaybook = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await playbookApi.get(id);
      if (response.success) {
        setPlaybook(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPlaybook();
  }, [fetchPlaybook]);

  return { playbook, loading, error, refetch: fetchPlaybook };
}

export function usePlaybookCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await playbookApi.getCategories();
      if (response.success) {
        setCategories(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  return { categories, loading, error };
}

export function usePlaybookExecution(playbookId, incidentId) {
  const [execution, setExecution] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const startExecution = useCallback(async () => {
    if (!playbookId || !incidentId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await playbookApi.startExecution(playbookId, incidentId);
      if (response.success) {
        setExecution(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [playbookId, incidentId]);

  const executeStep = useCallback(async (stepIndex, stepResult) => {
    if (!execution) return;
    setLoading(true);
    setError(null);
    try {
      const response = await playbookApi.executeStep(execution.id, stepIndex, stepResult);
      if (response.success) {
        setExecution(prev => ({ ...prev, ...response.data }));
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [execution]);

  return { execution, loading, error, startExecution, executeStep };
}

export function usePlaybookExecutions(filters = {}) {
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchExecutions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await playbookApi.listExecutions(filters);
      if (response.success) {
        setExecutions(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchExecutions();
  }, [fetchExecutions]);

  return { executions, loading, error, refetch: fetchExecutions };
}

export function useResponseRequests(filters = {}) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await responseRequestApi.list(filters);
      if (response.success) {
        setRequests(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const createRequest = useCallback(async (data) => {
    setLoading(true);
    setError(null);
    try {
      const response = await responseRequestApi.create(data);
      if (response.success) {
        setRequests(prev => [response.data, ...prev]);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const approveRequest = useCallback(async (id, reviewNotes) => {
    setLoading(true);
    setError(null);
    try {
      const response = await responseRequestApi.approve(id, reviewNotes);
      if (response.success) {
        setRequests(prev => prev.map(r => r.id === id ? response.data : r));
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const rejectRequest = useCallback(async (id, reviewNotes) => {
    setLoading(true);
    setError(null);
    try {
      const response = await responseRequestApi.reject(id, reviewNotes);
      if (response.success) {
        setRequests(prev => prev.map(r => r.id === id ? response.data : r));
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const executeRequest = useCallback(async (id) => {
    setLoading(true);
    setError(null);
    try {
      const response = await responseRequestApi.execute(id);
      if (response.success) {
        setRequests(prev => prev.map(r => r.id === id ? response.data : r));
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { requests, loading, error, refetch: fetchRequests, createRequest, approveRequest, rejectRequest, executeRequest };
}