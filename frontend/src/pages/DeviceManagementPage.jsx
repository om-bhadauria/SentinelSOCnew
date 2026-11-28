import React, { useState, useMemo, useCallback, useEffect } from 'react';
import useStore from '../store/useStore';
import { useSocket } from '../hooks/useSocket';
import { apiFetch } from '../lib/apiClient';
import {
  Search, Filter, X, ChevronDown, ChevronRight, ChevronLeft,
  AlertTriangle, ShieldCheck, Clock, User, Server, Download,
  RefreshCw, Loader2, FileText, Link2, Eye, ExternalLink,
  Trash2, Edit, Flag, ArrowLeft, ArrowRight, Layers, Target,
  Network, Zap, Calendar, Tag, Globe, Shield, Activity,
  Plus, Minus, Check, X as XIcon, Star, BookOpen,
  Terminal, Hash, Key, BarChart2, PieChart, TrendingUp,
  MessageSquare, Paperclip, FolderOpen, AlertCircle,
  CheckCircle, PauseCircle, PlayCircle, SkipForward,
  Lock, Unlock, ShieldAlert, Zap as ZapIcon,
  Users, LayoutDashboard, Settings, History, Brain,
  Monitor, Wifi, Cpu, HardDrive, Database
} from 'lucide-react';
import {
  Table, TableHeader, TableBody, TableRow, TableHead,
  TableCell, TableEmpty, TableSkeleton
} from '../shared/ui/Table';
import { Badge } from '../shared/ui/Badge';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';
import { Dropdown } from '../shared/ui/Dropdown';
import { Skeleton } from '../shared/ui/Skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../shared/ui/Card';
import { Tabs, TabList, Tab, TabPanel } from '../shared/ui/Tabs';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction } from '../shared/ui/Modal';
import { Progress } from '../shared/ui/Progress';
import { KPICard } from '../shared/ui/KPICard';
import { ConnectionStatus } from '../shared/ui/ConnectionStatus';

const STATUS_OPTIONS = [
  { value: 'online', label: 'Online', variant: 'success' },
  { value: 'offline', label: 'Offline', variant: 'danger' },
  { value: 'degraded', label: 'Degraded', variant: 'warning' },
  { value: 'unknown', label: 'Unknown', variant: 'medium' },
  { value: 'inactive', label: 'Inactive', variant: 'neutral' },
];

const HEALTH_OPTIONS = [
  { value: 'healthy', label: 'Healthy', variant: 'success' },
  { value: 'warning', label: 'Warning', variant: 'warning' },
  { value: 'critical', label: 'Critical', variant: 'danger' },
  { value: 'unknown', label: 'Unknown', variant: 'medium' },
];

const DEVICE_TYPE_OPTIONS = [
  { value: 'windows', label: 'Windows' },
  { value: 'linux', label: 'Linux' },
  { value: 'macos', label: 'macOS' },
  { value: 'server', label: 'Server' },
  { value: 'workstation', label: 'Workstation' },
  { value: 'vm', label: 'Virtual Machine' },
  { value: 'cloud', label: 'Cloud Instance' },
  { value: 'unknown', label: 'Unknown' },
];

const RISK_LEVELS = [
  { min: 0.7, label: 'Critical', variant: 'critical', color: 'text-danger' },
  { min: 0.5, label: 'High', variant: 'high', color: 'text-high' },
  { min: 0.3, label: 'Medium', variant: 'medium', color: 'text-warning' },
  { min: 0, label: 'Low', variant: 'low', color: 'text-accent' },
];

const formatTimestamp = (timestamp) => {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatRelativeTime = (timestamp) => {
  if (!timestamp) return '—';
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const getRiskVariant = (score) => {
  for (const level of RISK_LEVELS) {
    if (score >= level.min) return level.variant;
  }
  return 'low';
};

const getRiskLabel = (score) => {
  for (const level of RISK_LEVELS) {
    if (score >= level.min) return level.label;
  }
  return 'Low';
};

const getStatusVariant = (status) => {
  switch (status) {
    case 'online': return 'success';
    case 'offline': return 'danger';
    case 'degraded': return 'warning';
    case 'inactive': return 'neutral';
    default: return 'medium';
  }
};

const getHealthVariant = (health) => {
  switch (health) {
    case 'healthy': return 'success';
    case 'warning': return 'warning';
    case 'critical': return 'danger';
    default: return 'medium';
  }
};

const getDeviceTypeIcon = (type) => {
  switch (type) {
    case 'windows': return <Monitor className="text-blue-400" size={16} />;
    case 'linux': return <Terminal className="text-green-400" size={16} />;
    case 'macos': return <Monitor className="text-gray-400" size={16} />;
    case 'server': return <Server className="text-purple-400" size={16} />;
    case 'workstation': return <Cpu className="text-orange-400" size={16} />;
    case 'vm': return <Database className="text-yellow-400" size={16} />;
    case 'cloud': return <Globe className="text-cyan-400" size={16} />;
    default: return <Monitor className="text-gray-400" size={16} />;
  }
};

const DeviceManagementPage = () => {
  const { connected, reconnecting, connectionError } = useSocket();
  const { devices: storeDevices } = useStore();

  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [density] = useState('comfortable');

  const [filters, setFilters] = useState({
    search: '',
    statuses: [],
    healthStatuses: [],
    deviceTypes: [],
    minRiskScore: '',
    maxRiskScore: '',
    timeRange: '7d',
  });
  const [sortConfig, setSortConfig] = useState({ key: 'last_seen', direction: 'desc' });

  const fetchDevices = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append('page', page);
      params.append('limit', pagination.limit);
      if (filters.statuses.length) params.append('status', filters.statuses.join(','));
      if (filters.healthStatuses.length) params.append('health_status', filters.healthStatuses.join(','));
      if (filters.deviceTypes.length) params.append('device_type', filters.deviceTypes.join(','));
      if (filters.minRiskScore) params.append('min_risk_score', filters.minRiskScore);
      if (filters.maxRiskScore) params.append('max_risk_score', filters.maxRiskScore);
      if (filters.search) params.append('search', filters.search);
      params.append('sort', sortConfig.key);
      params.append('order', sortConfig.direction);

      const response = await apiFetch(`/devices?${params.toString()}`);
      if (response.success) {
        setDevices(response.devices);
        setPagination(prev => ({ ...prev, total: response.total, totalPages: response.totalPages, page: response.page }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.limit, sortConfig]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const response = await apiFetch('/devices/stats');
      if (response.success) setStats(response.data);
    } catch (err) {
      console.error('Failed to fetch device stats:', err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
    fetchStats();
  }, [fetchDevices, fetchStats]);

  useEffect(() => {
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [filters]);

  // Merge store devices with API devices (store takes precedence for real-time updates)
  const mergedDevices = useMemo(() => {
    if (devices.length > 0) {
      const merged = [...storeDevices];
      devices.forEach(apiDevice => {
        if (!merged.some(s => s.id === apiDevice.id || s.device_id === apiDevice.device_id)) {
          merged.push(apiDevice);
        }
      });
      return merged;
    }
    return storeDevices;
  }, [devices, storeDevices]);

  const filteredDevices = useMemo(() => {
    let result = mergedDevices;

    if (filters.statuses.length > 0) {
      result = result.filter(d => filters.statuses.includes(d.status));
    }
    if (filters.healthStatuses.length > 0) {
      result = result.filter(d => filters.healthStatuses.includes(d.health_status));
    }
    if (filters.deviceTypes.length > 0) {
      result = result.filter(d => filters.deviceTypes.includes(d.device_type));
    }
    if (filters.minRiskScore) {
      result = result.filter(d => (d.risk_score || 0) >= parseFloat(filters.minRiskScore));
    }
    if (filters.maxRiskScore) {
      result = result.filter(d => (d.risk_score || 0) <= parseFloat(filters.maxRiskScore));
    }
    if (filters.search) {
      const search = filters.search.toLowerCase();
      result = result.filter(d =>
        d.device_id?.toLowerCase().includes(search) ||
        d.device_name?.toLowerCase().includes(search) ||
        d.user_id?.toLowerCase().includes(search) ||
        d.last_ip?.toLowerCase().includes(search) ||
        d.os?.toLowerCase().includes(search)
      );
    }

    result.sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [mergedDevices, filters, sortConfig]);

  const onlineCount = filteredDevices.filter(d => d.status === 'online').length;
  const criticalRiskCount = filteredDevices.filter(d => (d.risk_score || 0) >= 0.7).length;
  const highRiskCount = filteredDevices.filter(d => (d.risk_score || 0) >= 0.5 && (d.risk_score || 0) < 0.7).length;

  const handleSort = useCallback((key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  const handlePageChange = useCallback((page) => {
    setPagination(prev => ({ ...prev, page }));
  }, []);

  const clearFilters = () => {
    setFilters({
      search: '',
      statuses: [],
      healthStatuses: [],
      deviceTypes: [],
      minRiskScore: '',
      maxRiskScore: '',
      timeRange: '7d',
    });
  };

  const hasActiveFilters = 
    filters.search ||
    filters.statuses.length > 0 ||
    filters.healthStatuses.length > 0 ||
    filters.deviceTypes.length > 0 ||
    filters.minRiskScore ||
    filters.maxRiskScore;

  const handleDeactivateDevice = async (deviceId) => {
    if (!window.confirm('Deactivate this device? This will mark it as inactive.')) return;
    try {
      await apiFetch(`/devices/${deviceId}/deactivate`, { method: 'POST' });
      fetchDevices(pagination.page);
      fetchStats();
    } catch (err) {
      console.error('Failed to deactivate device:', err);
    }
  };

  const handleHeartbeat = async (deviceId) => {
    try {
      await apiFetch(`/device/heartbeat/${deviceId}`, { method: 'POST' });
      fetchDevices(pagination.page);
    } catch (err) {
      console.error('Failed to send heartbeat:', err);
    }
  };

  const exportDevices = () => {
    const csv = [
      ['Device ID', 'Name', 'Type', 'OS', 'Status', 'Health', 'Risk Score', 'Last Seen', 'Last IP', 'User'],
      ...filteredDevices.map((d) => [
        d.device_id,
        d.device_name,
        d.device_type,
        `${d.os} ${d.os_version || ''}`.trim(),
        d.status,
        d.health_status,
        Math.round((d.risk_score || 0) * 100),
        formatTimestamp(d.last_seen),
        d.last_ip,
        d.user_id,
      ]),
    ]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `devices_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="flex flex-col gap-6 h-full pb-8">
      <section className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] border-accent/40 bg-accent/10 text-accent">
                <Monitor size={14} />
                Device Management
              </span>
              <ConnectionStatus connected={connected} reconnecting={reconnecting} connectionError={connectionError} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl">
              Device Inventory
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted">
              Complete device inventory with health monitoring, risk assessment, and real-time status tracking.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KPICard
              icon={<Monitor size={18} />}
              title="Total Devices"
              value={filteredDevices.length}
              trend={`${mergedDevices.length} registered`}
              trendDirection="neutral"
              variant="info"
              staggerDelay={0}
              loading={loading}
            />
            <KPICard
              icon={<Wifi size={18} />}
              title="Online"
              value={onlineCount}
              trend={`${Math.round((onlineCount / Math.max(1, filteredDevices.length)) * 100)}%`}
              trendDirection="neutral"
              variant="success"
              staggerDelay={80}
              loading={loading}
            />
            <KPICard
              icon={<ShieldAlert size={18} />}
              title="Critical Risk"
              value={criticalRiskCount}
              trend={`${highRiskCount} high risk`}
              trendDirection="neutral"
              variant="danger"
              staggerDelay={160}
              loading={loading}
            />
            <KPICard
              icon={<Activity size={18} />}
              title="Avg Risk Score"
              value={`${Math.round((stats?.avgRiskScore || 0) * 100)}%`}
              trend="Device fleet risk"
              trendDirection="neutral"
              variant="warning"
              staggerDelay={240}
              loading={statsLoading}
            />
          </div>
        </div>
      </section>

      <section aria-label="Device Filters">
        <Card variant="outlined" className="mb-4">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <Input
                  placeholder="Search devices by ID, name, user, IP, OS..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  leftIcon={<Search size={16} />}
                  className="max-w-xs lg:max-w-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Dropdown
                  placeholder="Status"
                  value={filters.statuses.length > 0 ? filters.statuses.join(',') : ''}
                  items={STATUS_OPTIONS.map(s => ({ value: s.value, label: s.label, icon: <Badge variant={s.variant} size="xs" dot>{s.label}</Badge> }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, statuses: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Health"
                  value={filters.healthStatuses.length > 0 ? filters.healthStatuses.join(',') : ''}
                  items={HEALTH_OPTIONS.map(h => ({ value: h.value, label: h.label, icon: <Badge variant={h.variant} size="xs" dot>{h.label}</Badge> }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, healthStatuses: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Type"
                  value={filters.deviceTypes.length > 0 ? filters.deviceTypes.join(',') : ''}
                  items={DEVICE_TYPE_OPTIONS.map(t => ({ value: t.value, label: t.label }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, deviceTypes: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Min Risk"
                    value={filters.minRiskScore}
                    onChange={(e) => setFilters(prev => ({ ...prev, minRiskScore: e.target.value }))}
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    className="w-24"
                  />
                  <span className="text-textMuted">–</span>
                  <Input
                    placeholder="Max Risk"
                    value={filters.maxRiskScore}
                    onChange={(e) => setFilters(prev => ({ ...prev, maxRiskScore: e.target.value }))}
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    className="w-24"
                  />
                </div>
                {hasActiveFilters && (
                  <Button variant="ghost" size="xs" onClick={clearFilters} leftIcon={<X size={12} />}>
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportDevices} disabled={filteredDevices.length === 0}>
            Export CSV
          </Button>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={() => { fetchDevices(); fetchStats(); }} disabled={loading}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : 'Refresh'}
          </Button>
        </div>
      </section>

      <section aria-label="Device Inventory">
        <Card variant="outlined" className="flex-1 flex flex-col min-h-0">
          <CardContent className="p-0 flex-1 overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-[400px]">
                <Loader2 size={32} className="animate-spin text-accent" />
                <p className="mt-2 text-textMuted">Loading devices...</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <AlertTriangle size={48} className="text-danger/50" />
                <p className="text-lg">Failed to load devices</p>
                <p className="text-sm">{error}</p>
                <Button variant="secondary" onClick={fetchDevices}>Retry</Button>
              </div>
            ) : filteredDevices.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <Monitor size={48} className="text-accent/50" />
                <p className="text-lg">No devices match current filters</p>
                <p className="text-sm">Adjust your filters or register a new device</p>
              </div>
            ) : (
              <div className="overflow-hidden">
                <Table density={density} striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead align="left" className="w-10">
                        <span className="flex items-center gap-1">
                          <Monitor size={12} />
                        </span>
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'device_name' ? sortConfig.direction : null} onSort={() => handleSort('device_name')}>
                        Name
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'device_type' ? sortConfig.direction : null} onSort={() => handleSort('device_type')} className="w-28">
                        Type
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'os' ? sortConfig.direction : null} onSort={() => handleSort('os')} className="w-36 hidden md:table-cell">
                        OS
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'status' ? sortConfig.direction : null} onSort={() => handleSort('status')} className="w-24">
                        Status
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'health_status' ? sortConfig.direction : null} onSort={() => handleSort('health_status')} className="w-24">
                        Health
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'risk_score' ? sortConfig.direction : null} onSort={() => handleSort('risk_score')} className="w-28">
                        Risk
                      </TableHead>
                      <TableHead align="left" sortable sortDirection={sortConfig.key === 'last_seen' ? sortConfig.direction : null} onSort={() => handleSort('last_seen')} className="w-36">
                        Last Seen
                      </TableHead>
                      <TableHead align="left" className="w-24 hidden lg:table-cell">
                        Last IP
                      </TableHead>
                      <TableHead align="right" className="w-32">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDevices.map((device) => (
                      <TableRow
                        key={device.id || device.device_id}
                        clickable
                        selected={selectedDevice?.id === device.id || selectedDevice?.device_id === device.device_id}
                        onClick={() => setSelectedDevice(selectedDevice?.id === device.id || selectedDevice?.device_id === device.device_id ? null : device)}
                      >
                        <TableCell align="left">
                          {getDeviceTypeIcon(device.device_type)}
                        </TableCell>
                        <TableCell align="left" className="font-medium text-white truncate max-w-[200px]">
                          {device.device_name || device.device_id}
                        </TableCell>
                        <TableCell align="left">
                          <Badge variant={device.device_type === 'server' ? 'info' : device.device_type === 'cloud' ? 'warning' : 'medium'} size="xs" dot className="capitalize">
                            {device.device_type}
                          </Badge>
                        </TableCell>
                        <TableCell align="left" className="hidden md:table-cell">
                          <span className="text-xs font-mono text-textMuted truncate block max-w-[120px]">{device.os} {device.os_version || ''}</span>
                        </TableCell>
                        <TableCell align="left">
                          <Badge variant={getStatusVariant(device.status)} size="xs" dot className="capitalize">
                            {device.status}
                          </Badge>
                        </TableCell>
                        <TableCell align="left">
                          <Badge variant={getHealthVariant(device.health_status)} size="xs" dot className="capitalize">
                            {device.health_status}
                          </Badge>
                        </TableCell>
                        <TableCell align="left">
                          <div className="flex items-center gap-2">
                            <div className="w-20 bg-gray-700 rounded-full h-1.5">
                              <div 
                                className={`h-1.5 rounded-full ${getRiskVariant(device.risk_score || 0) === 'critical' ? 'bg-danger' : getRiskVariant(device.risk_score || 0) === 'high' ? 'bg-high' : getRiskVariant(device.risk_score || 0) === 'medium' ? 'bg-warning' : 'bg-accent'}`} 
                                style={{ width: `${Math.round((device.risk_score || 0) * 100)}%` }}
                              ></div>
                            </div>
                            <span className="font-mono text-xs font-bold text-white">{Math.round((device.risk_score || 0) * 100)}%</span>
                          </div>
                        </TableCell>
                        <TableCell align="left" className="font-mono text-xs text-textMuted">
                          {formatRelativeTime(device.last_seen)}
                        </TableCell>
                        <TableCell align="left" className="hidden lg:table-cell font-mono text-xs text-textMuted">
                          {device.last_ip}
                        </TableCell>
                        <TableCell align="right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleHeartbeat(device.id || device.device_id); }} aria-label="Send heartbeat">
                              <Activity size={14} className="text-green-400" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDeactivateDevice(device.id || device.device_id); }} aria-label="Deactivate device" className="text-danger hover:text-red-400">
                              <Trash2 size={14} />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setSelectedDevice(selectedDevice?.id === device.id || selectedDevice?.device_id === device.device_id ? null : device); }} aria-label={selectedDevice?.id === device.id || selectedDevice?.device_id === device.device_id ? 'Close details' : 'View details'}>
                              <ChevronRight size={14} className={selectedDevice?.id === device.id || selectedDevice?.device_id === device.device_id ? 'rotate-90' : ''} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <select
                      value={pagination.limit}
                      onChange={(e) => setPagination(prev => ({ ...prev, limit: parseInt(e.target.value), page: 1 }))}
                      className="bg-surface-panel border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <option value="25">25 per page</option>
                      <option value="50">50 per page</option>
                      <option value="100">100 per page</option>
                    </select>
                    <span className="text-xs text-textMuted">
                      Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handlePageChange(1)} disabled={pagination.page === 1} aria-label="First page"><ChevronLeft size={14} /><ChevronLeft size={14} /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handlePageChange(pagination.page - 1)} disabled={pagination.page === 1} aria-label="Previous page"><ChevronLeft size={14} /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handlePageChange(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} aria-label="Next page"><ChevronRight size={14} /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handlePageChange(pagination.totalPages)} disabled={pagination.page >= pagination.totalPages} aria-label="Last page"><ChevronRight size={14} /><ChevronRight size={14} /></Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {selectedDevice && (
        <DeviceDetailDrawer
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
          onDeactivate={handleDeactivateDevice}
          onHeartbeat={handleHeartbeat}
        />
      )}
    </div>
  );
};

const DeviceDetailDrawer = ({ device, onClose, onDeactivate, onHeartbeat }) => {
  const [isClosing, setIsClosing] = useState(false);
  const [detailTab, setDetailTab] = useState('overview');
  const [alerts, setAlerts] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [scans, setScans] = useState([]);
  const [riskDetails, setRiskDetails] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isClosing) {
      const timer = setTimeout(() => onClose(), 200);
      return () => clearTimeout(timer);
    }
  }, [isClosing, onClose]);

  const fetchDetails = useCallback(async () => {
    if (!device.id && !device.device_id) return;
    setLoading(true);
    try {
      const [alertsRes, incidentsRes, scansRes, riskRes] = await Promise.all([
        apiFetch(`/devices/${device.id || device.device_id}/alerts`),
        apiFetch(`/devices/${device.id || device.device_id}/incidents`),
        apiFetch(`/devices/${device.id || device.device_id}/scans`),
        apiFetch(`/devices/${device.id || device.device_id}/risk`),
      ]);
      if (alertsRes.success) setAlerts(alertsRes.data);
      if (incidentsRes.success) setIncidents(incidentsRes.data);
      if (scansRes.success) setScans(scansRes.data);
      if (riskRes.success) setRiskDetails(riskRes.data);
    } catch (err) {
      console.error('Failed to fetch device details:', err);
    } finally {
      setLoading(false);
    }
  }, [device.id, device.device_id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleClose = () => {
    setIsClosing(true);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end animate-slide-in ${isClosing ? 'animate-fade-out' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-detail-title"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        className="w-full max-w-4xl h-full max-h-[95vh] glass-panel-elevated flex flex-col overflow-hidden animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-4 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${getHealthVariant(device.health_status)}`}>
              {getDeviceTypeIcon(device.device_type)}
            </div>
            <div className="min-w-0">
              <h2 id="device-detail-title" className="font-semibold text-white truncate">
                {device.device_name || device.device_id}
              </h2>
              <p className="text-xs text-textMuted font-mono">{device.device_id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={getStatusVariant(device.status)} size="sm" dot>
              {device.status}
            </Badge>
            <Badge variant={getHealthVariant(device.health_status)} size="sm" dot>
              {device.health_status}
            </Badge>
            <Badge variant={getRiskVariant(device.risk_score || 0)} size="sm">
              Risk: {Math.round((device.risk_score || 0) * 100)}%
            </Badge>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label="Close device details"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs defaultValue={detailTab} onChange={setDetailTab} variant="enclosed" className="border-b border-border-subtle flex-shrink-0">
            <TabList>
              <Tab value="overview">Overview</Tab>
              <Tab value="risk">Risk Assessment ({riskDetails?.factors?.length || 0})</Tab>
              <Tab value="alerts">Alerts ({alerts.length})</Tab>
              <Tab value="incidents">Incidents ({incidents.length})</Tab>
              <Tab value="scans">Scans ({scans.length})</Tab>
              <Tab value="heartbeats">Heartbeats</Tab>
            </TabList>

            <div className="flex-1 overflow-y-auto p-4">
              <TabPanel value="overview" className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <DetailField label="Device ID">
                    <span className="font-mono text-sm text-white">{device.device_id}</span>
                  </DetailField>
                  <DetailField label="Type">
                    <Badge variant={device.device_type === 'server' ? 'info' : device.device_type === 'cloud' ? 'warning' : 'medium'} dot className="capitalize">
                      {device.device_type}
                    </Badge>
                  </DetailField>
                  <DetailField label="OS">
                    <span className="text-sm font-mono text-gray-300">{device.os} {device.os_version || ''}</span>
                  </DetailField>
                  <DetailField label="Agent Version">
                    <span className="text-sm font-mono text-gray-300">{device.agent_version || 'Unknown'}</span>
                  </DetailField>
                  <DetailField label="Registered">
                    <span className="text-sm font-mono text-textMuted">{formatTimestamp(device.registered_at)}</span>
                  </DetailField>
                  <DetailField label="Last Seen">
                    <span className="text-sm font-mono text-textMuted">{formatRelativeTime(device.last_seen)}</span>
                  </DetailField>
                  <DetailField label="Last Heartbeat">
                    <span className="text-sm font-mono text-textMuted">{formatRelativeTime(device.last_heartbeat)}</span>
                  </DetailField>
                  <DetailField label="Last IP">
                    <span className="font-mono text-sm text-white">{device.last_ip}</span>
                  </DetailField>
                </div>

                <div className="border-t border-border-subtle pt-4 space-y-3">
                  <DetailField label="Timezone">
                    <span className="text-sm font-mono text-textMuted">{device.timezone}</span>
                  </DetailField>
                  <DetailField label="User ID">
                    <span className="font-mono text-sm text-white">{device.user_id}</span>
                  </DetailField>
                  <DetailField label="IP Addresses">
                    <div className="flex flex-wrap gap-1">
                      {device.ip_addresses?.map((ip, i) => (
                        <Badge key={i} variant="medium" size="xs" className="font-mono text-xs">{ip}</Badge>
                      ))}
                    </div>
                  </DetailField>
                  <DetailField label="User Agents">
                    <div className="flex flex-wrap gap-1">
                      {device.user_agents?.map((ua, i) => (
                        <Badge key={i} variant="medium" size="xs" className="font-mono text-[10px] truncate max-w-[150px]">{ua}</Badge>
                      ))}
                    </div>
                  </DetailField>
                  <DetailField label="Labels">
                    <div className="flex flex-wrap gap-1">
                      {device.labels?.map((label, i) => (
                        <Badge key={i} variant="medium" size="xs">{label}</Badge>
                      ))}
                    </div>
                  </DetailField>
                </div>

                {device.metadata && Object.keys(device.metadata).length > 0 && (
                  <div className="border-t border-border-subtle pt-4">
                    <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3">Metadata</h3>
                    <pre className="overflow-x-auto rounded-lg bg-black/40 p-3 text-[10px] text-gray-300 max-h-64">
                      {JSON.stringify(device.metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </TabPanel>

              <TabPanel value="risk" className="space-y-4 animate-fade-in">
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <Loader2 size={32} className="animate-spin text-accent" />
                  </div>
                ) : riskDetails ? (
                  <div className="space-y-4">
                    <div className="bg-black/30 border border-white/5 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-white">Risk Score</h4>
                        <div className={`text-2xl font-mono font-bold ${getRiskVariant(riskDetails.risk_score)}`}>
                          {Math.round((riskDetails.risk_score || 0) * 100)}%
                        </div>
                      </div>
                      <div className="w-full bg-gray-700 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${getRiskVariant(riskDetails.risk_score)}`} 
                          style={{ width: `${Math.round((riskDetails.risk_score || 0) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                    <div className="bg-black/30 border border-white/5 rounded-lg p-4">
                      <h4 className="font-semibold text-white mb-3">Risk Level</h4>
                      <Badge variant={getRiskVariant(riskDetails.risk_score || 0)} size="lg" dot className="capitalize">
                        {getRiskLabel(riskDetails.risk_score || 0)}
                      </Badge>
                    </div>
                    <div className="bg-black/30 border border-white/5 rounded-lg p-4">
                      <h4 className="font-semibold text-white mb-3">Risk Factors</h4>
                      <ul className="space-y-2">
                        {riskDetails.factors?.map((factor, i) => (
                          <li key={i} className="flex items-center gap-2 text-sm text-gray-300">
                            <AlertCircle size={14} className="text-warning" />
                            {factor}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <ShieldAlert size={32} className="text-accent/50" />
                    <p className="text-sm">Risk assessment not available</p>
                  </div>
                )}
              </TabPanel>

              <TabPanel value="alerts" className="animate-fade-in">
                {alerts.length > 0 ? (
                  <div className="space-y-2">
                    {alerts.map((alert) => (
                      <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant={alert.severity} size="xs" dot className="capitalize">{alert.severity}</Badge>
                              <h4 className="font-semibold text-white">{alert.title}</h4>
                            </div>
                            <p className="text-xs text-textMuted font-mono">{formatTimestamp(alert.timestamp)}</p>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-300 font-mono">{alert.description}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <AlertTriangle size={32} className="text-accent/30" />
                    <p className="text-sm">No related alerts</p>
                  </div>
                )}
              </TabPanel>

              <TabPanel value="incidents" className="animate-fade-in">
                {incidents.length > 0 ? (
                  <div className="space-y-2">
                    {incidents.map((incident) => (
                      <div key={incident.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Badge variant={incident.severity} size="xs" dot className="capitalize">{incident.severity}</Badge>
                              <h4 className="font-semibold text-white">{incident.title}</h4>
                            </div>
                            <p className="text-xs text-textMuted font-mono">{formatTimestamp(incident.timestamp)}</p>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-300">{incident.description || 'No description'}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <Layers size={32} className="text-accent/30" />
                    <p className="text-sm">No related incidents</p>
                  </div>
                )}
              </TabPanel>

              <TabPanel value="scans" className="animate-fade-in">
                {scans.length > 0 ? (
                  <Table density="comfortable" striped>
                    <TableHeader>
                      <TableRow>
                        <TableHead align="left">Scan ID</TableHead>
                        <TableHead align="left">Type</TableHead>
                        <TableHead align="left">Status</TableHead>
                        <TableHead align="left">Started</TableHead>
                        <TableHead align="left">Completed</TableHead>
                        <TableHead align="left">Duration</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scans.map((scan) => (
                        <TableRow key={scan.id}>
                          <TableCell align="left" className="font-mono text-xs text-white">{scan.id}</TableCell>
                          <TableCell align="left"><Badge variant="medium" size="xs">{scan.scan_type || 'unknown'}</Badge></TableCell>
                          <TableCell align="left"><Badge variant={scan.status === 'completed' ? 'success' : scan.status === 'failed' ? 'critical' : 'warning'} size="xs" dot>{scan.status}</Badge></TableCell>
                          <TableCell align="left" className="font-mono text-xs text-textMuted">{formatRelativeTime(scan.started_at)}</TableCell>
                          <TableCell align="left" className="font-mono text-xs text-textMuted">{scan.completed_at ? formatRelativeTime(scan.completed_at) : '—'}</TableCell>
                          <TableCell align="left" className="font-mono text-xs text-textMuted">{scan.duration_ms ? `${Math.round(scan.duration_ms / 1000)}s` : '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <Database size={32} className="text-accent/30" />
                    <p className="text-sm">No scan history</p>
                  </div>
                )}
              </TabPanel>

              <TabPanel value="heartbeats" className="animate-fade-in">
                <div className="bg-black/30 border border-white/5 rounded-lg p-4">
                  <p className="text-sm text-textMuted">Heartbeat history will be displayed here when device heartbeats are received.</p>
                  <Button variant="secondary" size="sm" leftIcon={<Activity size={14} />} onClick={() => onHeartbeat(device.id || device.device_id)}>
                    Send Test Heartbeat
                  </Button>
                </div>
              </TabPanel>
            </div>
          </Tabs>

          <div className="p-4 border-t border-border-subtle flex justify-end gap-3 flex-shrink-0">
            <Button variant="secondary" onClick={handleClose} className="w-24 sm:w-auto">
              Close
            </Button>
            <Button variant="danger" onClick={() => onDeactivate(device.id || device.device_id)} leftIcon={<Trash2 size={14} />} disabled={device.status === 'inactive'}>
              Deactivate
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

const DetailField = ({ label, children }) => (
  <div>
    <p className="text-[10px] font-bold uppercase tracking-wider text-textMuted mb-1">{label}</p>
    <div>{children}</div>
  </div>
);

export default DeviceManagementPage;