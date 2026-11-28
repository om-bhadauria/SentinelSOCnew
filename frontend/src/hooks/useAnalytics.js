import { useState, useEffect, useCallback } from 'react';
import { analyticsApi } from '../lib/analyticsApi';

export function useExecutiveOverview(params = {}) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getExecutiveOverview(params);
      if (response.success) {
        setOverview(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(fetchOverview, 60000);
    return () => clearInterval(interval);
  }, [fetchOverview]);

  return { overview, loading, error, refetch: fetchOverview };
}

export function useSecurityEventsAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getSecurityEvents(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useAlertAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getAlertAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useIncidentAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getIncidentAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useThreatIntelAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getThreatIntelAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useDeviceAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getDeviceAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useScanAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getScanAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useResponseInvestigationAnalytics(params = {}) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getResponseInvestigationAnalytics(params);
      if (response.success) {
        setAnalytics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 60000);
    return () => clearInterval(interval);
  }, [fetchAnalytics]);

  return { analytics, loading, error, refetch: fetchAnalytics };
}

export function useRiskSummary(params = {}) {
  const [riskSummary, setRiskSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchRiskSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getRiskSummary(params);
      if (response.success) {
        setRiskSummary(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchRiskSummary();
    const interval = setInterval(fetchRiskSummary, 60000);
    return () => clearInterval(interval);
  }, [fetchRiskSummary]);

  return { riskSummary, loading, error, refetch: fetchRiskSummary };
}

export function useTimeRangePresets() {
  const [presets, setPresets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPresets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getTimeRangePresets();
      if (response.success) {
        setPresets(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPresets();
  }, [fetchPresets]);

  return { presets, loading, error, refetch: fetchPresets };
}

export function useTrendComparison(currentRange, comparisonRange) {
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchComparison = useCallback(async () => {
    if (!currentRange || !comparisonRange) return;
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getTrendComparison(currentRange, comparisonRange);
      if (response.success) {
        setComparison(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [currentRange, comparisonRange]);

  useEffect(() => {
    fetchComparison();
  }, [fetchComparison]);

  return { comparison, loading, error, refetch: fetchComparison };
}

export function useTopMetrics(params = {}) {
  const [topMetrics, setTopMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchTopMetrics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await analyticsApi.getTopMetrics(params);
      if (response.success) {
        setTopMetrics(response.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    fetchTopMetrics();
    const interval = setInterval(fetchTopMetrics, 60000);
    return () => clearInterval(interval);
  }, [fetchTopMetrics]);

  return { topMetrics, loading, error, refetch: fetchTopMetrics };
}

export function useAnalyticsExport() {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(null);

  const downloadCSV = useCallback(async (type, params = {}) => {
    setExporting(true);
    setError(null);
    try {
      await analyticsApi.downloadCSV(type, params);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }, []);

  const downloadReport = useCallback(async (reportType, params = {}) => {
    setExporting(true);
    setError(null);
    try {
      await analyticsApi.downloadReport(reportType, params);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }, []);

  return { exporting, error, downloadCSV, downloadReport };
}