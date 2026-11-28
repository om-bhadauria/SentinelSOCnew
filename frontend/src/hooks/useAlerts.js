import { useState, useEffect, useCallback } from 'react';
import { alertApi } from '../lib/alertApi';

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

  const createAlert = async (data) => {
    setLoading(true);
    setError(null);
    try {
      const response = await alertApi.create(data);
      if (response.success) {
        setAlerts(prev => [response.data, ...prev]);
      }
      return response;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { alerts, loading, error, refetch: fetchAlerts, createAlert };
}