import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/apiClient';

/**
 * Helper to handle intelligent polling:
 * - Stops polling immediately on HTTP 401 (prevents endless retry loop)
 * - Respects HTTP 429 Retry-After header with dynamic backoff
 */
function useSafePolling(fetchFn, defaultIntervalMs = 60000) {
  useEffect(() => {
    let isStopped = false;
    let timeoutId = null;

    const scheduleNext = (delayMs) => {
      if (isStopped) return;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(async () => {
        if (isStopped) return;
        try {
          await fetchFn();
          scheduleNext(defaultIntervalMs);
        } catch (err) {
          if (err.status === 401) {
            // Stop polling on authentication error
            isStopped = true;
            return;
          }
          if (err.status === 429) {
            // Back off for retryAfter seconds (minimum 60s)
            const backoffSec = Math.max(err.retryAfter || 60, 60);
            scheduleNext(backoffSec * 1000);
            return;
          }
          // General error: retry at regular interval
          scheduleNext(defaultIntervalMs);
        }
      }, delayMs);
    };

    // Initial fetch then start polling
    fetchFn().then(() => {
      scheduleNext(defaultIntervalMs);
    }).catch((err) => {
      if (err.status === 401) {
        isStopped = true;
      } else if (err.status === 429) {
        const backoffSec = Math.max(err.retryAfter || 60, 60);
        scheduleNext(backoffSec * 1000);
      } else {
        scheduleNext(defaultIntervalMs);
      }
    });

    return () => {
      isStopped = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [fetchFn, defaultIntervalMs]);
}

export function useDashboardSummary(timeWindow = 24) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryAfter, setRetryAfter] = useState(null);

  const fetchSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryAfter(null);
    try {
      const response = await apiFetch(`/dashboard/summary?hours=${timeWindow}`);
      if (response.success && response.data) {
        setSummary({
          metrics: response.data.metrics || null,
          alerts: response.data.recentAlerts || response.data.alerts || [],
          incidents: response.data.recentIncidents || response.data.incidents || [],
          userRisks: response.data.userRisks || [],
          severityDistribution: response.data.severityDistribution || { critical: 0, high: 0, medium: 0, low: 0 },
          scanStats: response.data.scanStats || null,
          incidentTrends: response.data.incidentTrends || [],
        });
      }
      return response;
    } catch (err) {
      setError(err.message);
      if (err.status === 429) {
        setRetryAfter(err.retryAfter || 60);
      }
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow]);

  useSafePolling(fetchSummary, 60000);

  return {
    summary,
    loading,
    error,
    isRateLimited: Boolean(retryAfter),
    retryAfter,
    refetch: fetchSummary
  };
}

export function useDashboardMetrics(timeWindow = 24) {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryAfter, setRetryAfter] = useState(null);

  const fetchMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryAfter(null);
    try {
      const response = await apiFetch(`/dashboard/metrics?hours=${timeWindow}`);
      if (response.success) {
        setMetrics(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      if (err.status === 429) setRetryAfter(err.retryAfter || 60);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow]);

  useSafePolling(fetchMetrics, 60000);

  return { metrics, loading, error, isRateLimited: Boolean(retryAfter), retryAfter, refetch: fetchMetrics };
}

export function useRecentAlerts(timeWindow = 24, limit = 20) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryAfter, setRetryAfter] = useState(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryAfter(null);
    try {
      const response = await apiFetch(`/dashboard/alerts?hours=${timeWindow}&limit=${limit}`);
      if (response.success) {
        setAlerts(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      if (err.status === 429) setRetryAfter(err.retryAfter || 60);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow, limit]);

  useSafePolling(fetchAlerts, 60000);

  return { alerts, loading, error, isRateLimited: Boolean(retryAfter), retryAfter, refetch: fetchAlerts };
}

export function useRecentIncidents(timeWindow = 24, limit = 20) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryAfter, setRetryAfter] = useState(null);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryAfter(null);
    try {
      const response = await apiFetch(`/dashboard/incidents?hours=${timeWindow}&limit=${limit}`);
      if (response.success) {
        setIncidents(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      if (err.status === 429) setRetryAfter(err.retryAfter || 60);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow, limit]);

  useSafePolling(fetchIncidents, 60000);

  return { incidents, loading, error, isRateLimited: Boolean(retryAfter), retryAfter, refetch: fetchIncidents };
}

export function useUserRisks(timeWindow = 24, limit = 20) {
  const [userRisks, setUserRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryAfter, setRetryAfter] = useState(null);

  const fetchUserRisks = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryAfter(null);
    try {
      const response = await apiFetch(`/dashboard/user-risks?hours=${timeWindow}&limit=${limit}`);
      if (response.success) {
        setUserRisks(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      if (err.status === 429) setRetryAfter(err.retryAfter || 60);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow, limit]);

  useSafePolling(fetchUserRisks, 60000);

  return { userRisks, loading, error, isRateLimited: Boolean(retryAfter), retryAfter, refetch: fetchUserRisks };
}

export function useActivityTimeline(timeWindow = 24, limit = 100) {
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`/dashboard/activity?hours=${timeWindow}&limit=${limit}`);
      if (response.success) {
        setActivity(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow, limit]);

  useSafePolling(fetchActivity, 60000);

  return { activity, loading, error, refetch: fetchActivity };
}

export function useSeverityDistribution(timeWindow = 24) {
  const [distribution, setDistribution] = useState({ critical: 0, high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDistribution = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`/dashboard/severity?hours=${timeWindow}`);
      if (response.success) {
        setDistribution(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow]);

  useSafePolling(fetchDistribution, 60000);

  return { distribution, loading, error, refetch: fetchDistribution };
}

export function useIncidentTrends(timeWindow = 24, buckets = 24) {
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTrends = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`/dashboard/incident-trends?hours=${timeWindow}&buckets=${buckets}`);
      if (response.success) {
        setTrends(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow, buckets]);

  useSafePolling(fetchTrends, 60000);

  return { trends, loading, error, refetch: fetchTrends };
}

export function useScanStats(timeWindow = 24) {
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0, failed: 0, malicious: 0, clean: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`/dashboard/scan-stats?hours=${timeWindow}`);
      if (response.success) {
        setStats(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow]);

  useSafePolling(fetchStats, 60000);

  return { stats, loading, error, refetch: fetchStats };
}

export function useRiskSummary(timeWindow = 24) {
  const [riskSummary, setRiskSummary] = useState({ totalUsers: 0, highRiskUsers: 0, avgRiskScore: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRiskSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(`/dashboard/risk-summary?hours=${timeWindow}`);
      if (response.success) {
        setRiskSummary(response.data);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [timeWindow]);

  useSafePolling(fetchRiskSummary, 60000);

  return { riskSummary, loading, error, refetch: fetchRiskSummary };
}
