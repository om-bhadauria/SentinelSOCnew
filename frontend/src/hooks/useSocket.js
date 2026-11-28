import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { API_BASE } from '../lib/apiClient';
import { getAuthToken } from '../lib/apiClient';
import useStore from '../store/useStore';

export function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  const [reconnecting, setReconnecting] = useState(false);
  const reconnectTimeoutRef = useRef(null);
  const listenersRef = useRef(new Map());

  const addAlert = useStore(state => state.addAlert);
  const addEvent = useStore(state => state.addEvent);
  const createIncidentFromAlert = useStore(state => state.createIncidentFromAlert);
  const addDevice = useStore(state => state.addDevice);
  const updateDevice = useStore(state => state.updateDevice);
  const removeDevice = useStore(state => state.removeDevice);
  const addScanJob = useStore(state => state.addScanJob);
  const updateScanJob = useStore(state => state.updateScanJob);
  const addFinding = useStore(state => state.addFinding);
  const updateAnalytics = useStore(state => state.updateAnalytics);

  const handleNewAlert = useCallback((alert) => {
    console.log('[Socket] New alert received:', alert);
    addAlert(alert);
  }, [addAlert]);

  const handleAlertAcknowledged = useCallback((alert) => {
    console.log('[Socket] Alert acknowledged:', alert);
    useStore.getState().mitigateAlert(alert.id);
  }, []);

  const handleAlertResolved = useCallback((alert) => {
    console.log('[Socket] Alert resolved:', alert);
    useStore.getState().mitigateAlert(alert.id);
  }, []);

  const handleAlertDismissed = useCallback((alert) => {
    console.log('[Socket] Alert dismissed:', alert);
    useStore.getState().mitigateAlert(alert.id);
  }, []);

  const handleAlertCreated = useCallback((alert) => {
    console.log('[Socket] Alert created via API:', alert);
    addAlert(alert);
  }, [addAlert]);

  const handleNewIncident = useCallback((incident) => {
    console.log('[Socket] New incident received:', incident);
    createIncidentFromAlert({
      id: incident.id,
      type: incident.triggers?.[0]?.rule || 'correlated_event',
      title: incident.title,
      severity: incident.severity.toLowerCase(),
      source: incident.system || 'Correlator',
      targetUser: incident.user,
      timestamp: incident.timestamp,
      recommendedResponse: incident.recommended_actions?.[0] || 'Investigate',
      system: incident.system,
      resolved: false,
      description: incident.triggers?.map(t => t.rule).join(', '),
      user: incident.user,
    });
  }, [createIncidentFromAlert]);

  const handleIncidentCreated = useCallback((incident) => {
    console.log('[Socket] Incident created via API:', incident);
  }, []);

  const handleIncidentUpdated = useCallback((incident) => {
    console.log('[Socket] Incident updated:', incident);
  }, []);

  const handleIncidentStatusChanged = useCallback((incident) => {
    console.log('[Socket] Incident status changed:', incident);
    if (incident.newStatus === 'RESOLVED' || incident.newStatus === 'CLOSED') {
      useStore.getState().resolveIncident(incident.id);
    }
  }, []);

  const handleIncidentAssigned = useCallback((incident) => {
    console.log('[Socket] Incident assigned:', incident);
  }, []);

  const handleIncidentNoteAdded = useCallback((data) => {
    console.log('[Socket] Incident note added:', data);
  }, []);

  const handleRawEvent = useCallback((event) => {
    console.log('[Socket] Raw event received:', event);
    addEvent(event);
  }, [addEvent]);

  // Device events
  const handleDeviceRegistered = useCallback((data) => {
    console.log('[Socket] Device registered:', data);
    if (data.device) addDevice(data.device);
  }, [addDevice]);

  const handleDeviceUpdated = useCallback((data) => {
    console.log('[Socket] Device updated:', data);
    if (data.device) updateDevice(data.device);
  }, [updateDevice]);

  const handleDeviceDeactivated = useCallback((data) => {
    console.log('[Socket] Device deactivated:', data);
    if (data.deviceId) removeDevice(data.deviceId);
  }, [removeDevice]);

  const handleDeviceHeartbeat = useCallback((data) => {
    console.log('[Socket] Device heartbeat:', data);
    if (data.device) updateDevice(data.device);
  }, [updateDevice]);

  // Scan events
  const handleScanCreated = useCallback((data) => {
    console.log('[Socket] Scan created:', data);
    if (data.scanJob) addScanJob(data.scanJob);
  }, [addScanJob]);

  const handleScanQueued = useCallback((data) => {
    console.log('[Socket] Scan queued:', data);
    if (data.scanJob) updateScanJob(data.scanJob);
  }, [updateScanJob]);

  const handleScanStarted = useCallback((data) => {
    console.log('[Socket] Scan started:', data);
    if (data.scanJobId) updateScanJob({ id: data.scanJobId, status: 'running' });
  }, [updateScanJob]);

  const handleScanProgress = useCallback((data) => {
    console.log('[Socket] Scan progress:', data);
    // Could update progress in store
  }, []);

  const handleScanCompleted = useCallback((data) => {
    console.log('[Socket] Scan completed:', data);
    if (data.scanJobId) updateScanJob({ id: data.scanJobId, status: 'completed', ...data.result });
  }, [updateScanJob]);

  const handleScanFailed = useCallback((data) => {
    console.log('[Socket] Scan failed:', data);
    if (data.scanJobId) updateScanJob({ id: data.scanJobId, status: 'failed', error: data.error });
  }, [updateScanJob]);

  const handleScanCancelled = useCallback((data) => {
    console.log('[Socket] Scan cancelled:', data);
    if (data.scanJobId) updateScanJob({ id: data.scanJobId, status: 'cancelled' });
  }, [updateScanJob]);

  const handleFindingCreated = useCallback((data) => {
    console.log('[Socket] Finding created:', data);
    if (data.finding) addFinding(data.finding);
  }, [addFinding]);

  // Analytics events
  const handleAnalyticsOverviewUpdated = useCallback((data) => {
    console.log('[Socket] Analytics overview updated:', data);
    if (data.overview) updateAnalytics(data.overview);
  }, [updateAnalytics]);

  const handleAnalyticsMetricsUpdated = useCallback((data) => {
    console.log('[Socket] Analytics metrics updated:', data);
    if (data.metrics) updateAnalytics(data.metrics);
  }, [updateAnalytics]);

  const handleAnalyticsAlertsUpdated = useCallback((data) => {
    console.log('[Socket] Analytics alerts updated:', data);
    if (data.alerts) updateAnalytics(data.alerts);
  }, [updateAnalytics]);

  const handleAnalyticsIncidentsUpdated = useCallback((data) => {
    console.log('[Socket] Analytics incidents updated:', data);
    if (data.incidents) updateAnalytics(data.incidents);
  }, [updateAnalytics]);

  const handleAnalyticsThreatIntelUpdated = useCallback((data) => {
    console.log('[Socket] Analytics threat intel updated:', data);
    if (data.threatIntel) updateAnalytics(data.threatIntel);
  }, [updateAnalytics]);

  const handleAnalyticsDevicesUpdated = useCallback((data) => {
    console.log('[Socket] Analytics devices updated:', data);
    if (data.devices) updateAnalytics(data.devices);
  }, [updateAnalytics]);

  const handleAnalyticsScansUpdated = useCallback((data) => {
    console.log('[Socket] Analytics scans updated:', data);
    if (data.scans) updateAnalytics(data.scans);
  }, [updateAnalytics]);

  const handleAnalyticsResponseUpdated = useCallback((data) => {
    console.log('[Socket] Analytics response updated:', data);
    if (data.response) updateAnalytics(data.response);
  }, [updateAnalytics]);

  const registerListeners = useCallback((socket) => {
    // Remove any existing listeners to avoid duplicates
    listenersRef.current.forEach((handler, event) => {
      socket.off(event, handler);
    });
    listenersRef.current.clear();

    const events = {
      'new_alert': handleNewAlert,
      'alert:acknowledged': handleAlertAcknowledged,
      'alert:resolved': handleAlertResolved,
      'alert:dismissed': handleAlertDismissed,
      'alert:created': handleAlertCreated,
      'new_incident': handleNewIncident,
      'incident:created': handleIncidentCreated,
      'incident:updated': handleIncidentUpdated,
      'incident:status_changed': handleIncidentStatusChanged,
      'incident:assigned': handleIncidentAssigned,
      'incident:note_added': handleIncidentNoteAdded,
      'raw_event': handleRawEvent,
      // Device events
      'device:registered': handleDeviceRegistered,
      'device:updated': handleDeviceUpdated,
      'device:deactivated': handleDeviceDeactivated,
      'device:heartbeat': handleDeviceHeartbeat,
      // Scan events
      'scan:created': handleScanCreated,
      'scan:queued': handleScanQueued,
      'scan:started': handleScanStarted,
      'scan:progress': handleScanProgress,
      'scan:completed': handleScanCompleted,
      'scan:failed': handleScanFailed,
      'scan:cancelled': handleScanCancelled,
      'scan:finding_created': handleFindingCreated,
      // Analytics events
      'analytics:overview_updated': handleAnalyticsOverviewUpdated,
      'analytics:metrics_updated': handleAnalyticsMetricsUpdated,
      'analytics:alerts_updated': handleAnalyticsAlertsUpdated,
      'analytics:incidents_updated': handleAnalyticsIncidentsUpdated,
      'analytics:threat_intel_updated': handleAnalyticsThreatIntelUpdated,
      'analytics:devices_updated': handleAnalyticsDevicesUpdated,
      'analytics:scans_updated': handleAnalyticsScansUpdated,
      'analytics:response_updated': handleAnalyticsResponseUpdated,
    };

    Object.entries(events).forEach(([event, handler]) => {
      socket.on(event, handler);
      listenersRef.current.set(event, handler);
    });
  }, [handleNewAlert, handleAlertAcknowledged, handleAlertResolved, handleAlertDismissed, handleAlertCreated, handleNewIncident, handleIncidentCreated, handleIncidentUpdated, handleIncidentStatusChanged, handleIncidentAssigned, handleIncidentNoteAdded, handleRawEvent, handleDeviceRegistered, handleDeviceUpdated, handleDeviceDeactivated, handleDeviceHeartbeat, handleScanCreated, handleScanQueued, handleScanStarted, handleScanProgress, handleScanCompleted, handleScanFailed, handleScanCancelled, handleFindingCreated, handleAnalyticsOverviewUpdated, handleAnalyticsMetricsUpdated, handleAnalyticsAlertsUpdated, handleAnalyticsIncidentsUpdated, handleAnalyticsThreatIntelUpdated, handleAnalyticsDevicesUpdated, handleAnalyticsScansUpdated, handleAnalyticsResponseUpdated]);

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;

    const token = getAuthToken();
    if (!token) {
      console.warn('[Socket] No auth token available');
      return;
    }

    // Clear any pending reconnection timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    try {
      const socket = io(API_BASE, {
        auth: { token },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 10000,
      });

      socket.on('connect', () => {
        console.log('[Socket] Connected:', socket.id);
        setConnected(true);
        setReconnecting(false);
        setConnectionError(null);
      });

      socket.on('disconnect', (reason) => {
        console.log('[Socket] Disconnected:', reason);
        setConnected(false);
        if (reason === 'io server disconnect') {
          // Server initiated disconnect, don't reconnect automatically
          setConnectionError('Disconnected by server');
        } else {
          // Client-side disconnect, will reconnect automatically
          setReconnecting(true);
        }
      });

      socket.on('reconnect_attempt', (attemptNumber) => {
        console.log('[Socket] Reconnection attempt:', attemptNumber);
        setReconnecting(true);
      });

      socket.on('reconnect', (attemptNumber) => {
        console.log('[Socket] Reconnected after', attemptNumber, 'attempts');
        setReconnecting(false);
        setConnected(true);
        setConnectionError(null);
      });

      socket.on('reconnect_failed', () => {
        console.error('[Socket] Reconnection failed');
        setReconnecting(false);
        setConnectionError('Failed to reconnect after multiple attempts');
      });

      socket.on('connect_error', (error) => {
        console.error('[Socket] Connection error:', error.message);
        setConnectionError(error.message);
        setConnected(false);
      });

      socket.on('error', (error) => {
        console.error('[Socket] Socket error:', error.message);
      });

      registerListeners(socket);
      socketRef.current = socket;
    } catch (error) {
      console.error('[Socket] Failed to create socket:', error);
      setConnectionError(error.message);
    }
  }, [registerListeners]);

  const disconnect = useCallback(() => {
    if (socketRef.current) {
      // Clear any pending reconnection timeout
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      socketRef.current.disconnect();
      socketRef.current = null;
      setConnected(false);
      setReconnecting(false);
    }
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      connect();
    }

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    connected,
    reconnecting,
    connectionError,
    connect,
    disconnect,
  };
}

export default useSocket;