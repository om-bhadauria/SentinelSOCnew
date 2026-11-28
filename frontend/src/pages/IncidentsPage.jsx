import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  Activity,
  AlertTriangle,
  ShieldCheck,
  Clock,
  User,
  Server,
  Download,
  RefreshCw,
  Loader2,
  FileText,
  Link2,
  Eye,
  ExternalLink,
  Trash2,
  Edit,
  Flag,
  ArrowLeft,
  ArrowRight,
  Layers,
  Target,
  Network,
  Zap,
  Calendar,
  Tag,
} from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
  TableSkeleton,
} from '../shared/ui/Table';
import { Badge } from '../shared/ui/Badge';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';
import { Dropdown } from '../shared/ui/Dropdown';
import { Skeleton } from '../shared/ui/Skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../shared/ui/Card';
import { Tabs, TabList, Tab, TabPanel } from '../shared/ui/Tabs';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction } from '../shared/ui/Modal';
import { useIncidents, useIncidentStats, useIncidentActions, useAlerts, useIncidentTimeline } from '../hooks/useIncidents';
import useStore from '../store/useStore';
import { responseApi } from '../lib/responseApi';

const STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ESCALATED', label: 'Escalated' },
];

const SEVERITY_OPTIONS = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const TIME_RANGE_OPTIONS = [
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'all', label: 'All Time' },
];

const MITRE_TACTICS = [
  { id: 'initial-access', name: 'Initial Access', color: '#ff6b35' },
  { id: 'execution', name: 'Execution', color: '#ffaa00' },
  { id: 'persistence', name: 'Persistence', color: '#ffaa00' },
  { id: 'privilege-escalation', name: 'Privilege Escalation', color: '#ff8800' },
  { id: 'defense-evasion', name: 'Defense Evasion', color: '#ff6b35' },
  { id: 'credential-access', name: 'Credential Access', color: '#ff4d4d' },
  { id: 'discovery', name: 'Discovery', color: '#ffaa00' },
  { id: 'lateral-movement', name: 'Lateral Movement', color: '#ff6b35' },
  { id: 'collection', name: 'Collection', color: '#ff8800' },
  { id: 'command-and-control', name: 'Command & Control', color: '#ff4d4d' },
  { id: 'exfiltration', name: 'Exfiltration', color: '#ff4d4d' },
  { id: 'impact', name: 'Impact', color: '#ff4d4d' },
];

const formatTimestamp = (timestamp) => {
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatRelativeTime = (timestamp) => {
  const diff = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const TIME_RANGE_MS = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  all: null,
};

const IncidentsPage = () => {
  const [filters, setFilters] = useState({
    search: '',
    statuses: ['OPEN', 'IN_PROGRESS'],
    severities: [],
    timeRange: '7d',
  });
  const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [detailTab, setDetailTab] = useState('overview');
  const [density] = useState('comfortable');
  const [isExporting, setIsExporting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const { incidents: apiIncidents, loading, error, refetch } = useIncidents(filters);
  const storeIncidents = useStore(state => state.incidents);
  const { refetch: refetchStats } = useIncidentStats();
  const { updateStatus, assignIncident, loading: actionLoading } = useIncidentActions();
  const { alerts, refetch: refetchAlerts } = useAlerts();
  const { timeline, loading: timelineLoading } = useIncidentTimeline(selectedIncident?.id);

  // Merge API incidents with store incidents (store takes precedence for real-time updates)
  const mergedIncidents = useMemo(() => {
    if (apiIncidents.length > 0) {
      const merged = [...storeIncidents];
      apiIncidents.forEach(apiIncident => {
        if (!merged.some(s => s.id === apiIncident.id)) {
          merged.push(apiIncident);
        }
      });
      return merged;
    }
    return storeIncidents;
  }, [apiIncidents, storeIncidents]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const filteredIncidents = useMemo(() => {
    let result = mergedIncidents;

    if (filters.statuses.length > 0) {
      result = result.filter((i) => filters.statuses.includes(i.status));
    }

    if (filters.severities.length > 0) {
      result = result.filter((i) => filters.severities.includes(i.severity));
    }

    if (filters.timeRange && TIME_RANGE_MS[filters.timeRange]) {
      const cutoff = now - TIME_RANGE_MS[filters.timeRange];
      result = result.filter((i) => new Date(i.timestamp).getTime() >= cutoff);
    }

    if (filters.search) {
      const search = filters.search.toLowerCase();
      result = result.filter(
        (i) =>
          i.title?.toLowerCase().includes(search) ||
          i.targetUser?.toLowerCase().includes(search) ||
          i.system?.toLowerCase().includes(search) ||
          i.id?.toLowerCase().includes(search) ||
          i.relatedAlerts?.some((a) => a.toLowerCase().includes(search))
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
  }, [mergedIncidents, filters, sortConfig, now]);

  const activeIncidents = filteredIncidents.filter((i) => i.status === 'OPEN' || i.status === 'IN_PROGRESS');
  const criticalCount = activeIncidents.filter((i) => i.severity === 'CRITICAL').length;
  const highCount = activeIncidents.filter((i) => i.severity === 'HIGH').length;

  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  const clearFilters = () => {
    setFilters({
      search: '',
      statuses: ['OPEN', 'IN_PROGRESS'],
      severities: [],
      timeRange: '7d',
    });
  };

  const hasActiveFilters =
    filters.search ||
    filters.statuses.length !== 2 ||
    filters.severities.length > 0 ||
    filters.timeRange !== '7d';

  const getIncidentAlerts = (incident) => {
    return alerts.filter((a) => incident.relatedAlerts?.includes(a.id));
  };

  const getTacticsForIncident = (incident) => {
    return incident.tactics?.map((t) => {
      const tactic = MITRE_TACTICS.find((mt) => mt.name.toLowerCase() === t.toLowerCase());
      return tactic || { name: t, color: '#8b949e' };
    }) || [];
  };

  const exportIncidents = async () => {
    setIsExporting(true);
    try {
      const csv = [
        ['ID', 'Title', 'Severity', 'Status', 'Target User', 'System', 'Tactics', 'Related Alerts', 'Created', 'Assigned To'],
        ...filteredIncidents.map((i) => [
          i.id,
          i.title,
          i.severity,
          i.status,
          i.targetUser,
          i.system,
          i.tactics?.join('; ') || '',
          i.relatedAlerts?.length || 0,
          formatTimestamp(i.timestamp),
          i.assignedTo,
        ]),
      ]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `incidents_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    } finally {
      setIsExporting(false);
    }
  };

  const handleResolve = async (id) => {
    try {
      await updateStatus(id, 'RESOLVED');
      refetch();
      refetchStats();
      setSelectedIncident(null);
    } catch (err) {
      console.error('Failed to resolve incident:', err);
    }
  };

  const handleEscalate = async (id) => {
    try {
      await updateStatus(id, 'ESCALATED');
      refetch();
      refetchStats();
    } catch (err) {
      console.error('Failed to escalate incident:', err);
    }
  };

  const handleAssign = async (id, assignedTo) => {
    try {
      await assignIncident(id, assignedTo);
      refetch();
    } catch (err) {
      console.error('Failed to assign incident:', err);
    }
  };

  const handleQuarantine = async (system) => {
    try {
      await responseApi.execute('quarantine_device', { deviceId: system, reason: 'Manual quarantine from incident response' });
    } catch (err) {
      console.error('Failed to quarantine device:', err);
    }
  };

  const handleBlockIp = async (ip) => {
    try {
      await responseApi.execute('block_login', { userId: ip, reason: 'Manual IP block from incident response' });
    } catch (err) {
      console.error('Failed to block IP:', err);
    }
  };

  const handleRequireMfa = async (user) => {
    try {
      await responseApi.execute('warn_user', { userId: user, reason: 'Manual MFA enforcement from incident response' });
    } catch (err) {
      console.error('Failed to enforce MFA:', err);
    }
  };

  return (
    <div className="flex flex-col gap-6 h-full pb-20">
      <div className="mb-2 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-1">Incident Management</h1>
            <p className="text-sm text-textMuted">Correlated alerts and complex multi-stage attacks requiring analyst response.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={() => { refetch(); refetchStats(); refetchAlerts(); }} disabled={loading}>
              Refresh
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportIncidents} disabled={isExporting}>
              {isExporting ? <Loader2 size={14} className="animate-spin" /> : 'Export CSV'}
            </Button>
          </div>
        </div>

        <Card variant="outlined">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <Input
                  placeholder="Search incidents by ID, title, user, system, alerts..."
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  leftIcon={<Search size={16} />}
                  className="max-w-xs lg:max-w-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Dropdown
                  placeholder="Status"
                  value={filters.statuses.length > 0 ? filters.statuses.join(',') : ''}
                  items={STATUS_OPTIONS.map((s) => ({
                    value: s.value,
                    label: s.label,
                    icon: <Badge variant={s.value === 'OPEN' ? 'critical' : s.value === 'RESOLVED' ? 'success' : 'medium'} size="xs" dot>{s.label}</Badge>,
                  }))}
                  onChange={(values) => setFilters((prev) => ({ ...prev, statuses: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Severity"
                  value={filters.severities.length > 0 ? filters.severities.join(',') : ''}
                  items={SEVERITY_OPTIONS.map((s) => ({
                    value: s.value,
                    label: s.label,
                    icon: <Badge variant={s.value.toLowerCase()} size="xs" dot>{s.label}</Badge>,
                  }))}
                  onChange={(values) => setFilters((prev) => ({ ...prev, severities: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Time Range"
                  value={filters.timeRange}
                  items={TIME_RANGE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setFilters((prev) => ({ ...prev, timeRange: value }))}
                  searchable={false}
                />
                {hasActiveFilters && (
                  <Button variant="ghost" size="xs" onClick={clearFilters} leftIcon={<X size={12} />}>
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 flex flex-wrap gap-3">
          <Badge variant="critical" dot>{criticalCount} Critical</Badge>
          <Badge variant="high" dot>{highCount} High</Badge>
          <Badge variant="medium" dot>{activeIncidents.filter((i) => i.severity === 'MEDIUM').length} Medium</Badge>
          <Badge variant="low" dot>{activeIncidents.filter((i) => i.severity === 'LOW').length} Low</Badge>
          <Badge size="sm" className="bg-white/5 text-white border-white/10">{filteredIncidents.length} Total</Badge>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex">
        <div className="w-full lg:w-3/5 flex flex-col min-h-0">
          <Card variant="outlined" className="flex-1 flex flex-col min-h-0">
            <CardContent className="p-0 flex-1 overflow-hidden">
              {loading ? (
                <div className="flex flex-col items-center justify-center h-full">
                  <Loader2 size={32} className="animate-spin text-accent" />
                  <p className="mt-2 text-textMuted">Loading incidents...</p>
                </div>
              ) : error ? (
                <div className="flex flex-col items-center justify-center h-full text-textMuted gap-4">
                  <AlertTriangle size={48} className="text-danger/50" />
                  <p className="text-lg">Failed to load incidents</p>
                  <p className="text-sm">{error}</p>
                  <Button variant="secondary" onClick={refetch}>Retry</Button>
                </div>
              ) : filteredIncidents.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-textMuted gap-4">
                  <Activity size={48} className="text-accent/50" />
                  <p className="text-lg">No incidents match current filters</p>
                  <p className="text-sm">Adjust your filters or wait for new correlations</p>
                </div>
              ) : (
                <Table density={density} striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'severity' ? sortConfig.direction : null}
                        onSort={() => handleSort('severity')}
                        className="w-24"
                      >
                        Severity
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'status' ? sortConfig.direction : null}
                        onSort={() => handleSort('status')}
                        className="w-28"
                      >
                        Status
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'title' ? sortConfig.direction : null}
                        onSort={() => handleSort('title')}
                      >
                        Title
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'targetUser' ? sortConfig.direction : null}
                        onSort={() => handleSort('targetUser')}
                        className="w-40 hidden md:table-cell"
                      >
                        Target User
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'system' ? sortConfig.direction : null}
                        onSort={() => handleSort('system')}
                        className="w-36 hidden lg:table-cell"
                      >
                        System
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'timestamp' ? sortConfig.direction : null}
                        onSort={() => handleSort('timestamp')}
                        className="w-36"
                      >
                        Created
                      </TableHead>
                      <TableHead align="right" className="w-24">
                        Alerts
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIncidents.map((incident) => (
                      <TableRow
                        key={incident.id}
                        clickable
                        selected={selectedIncident?.id === incident.id}
                        onClick={() => {
                          setSelectedIncident(selectedIncident?.id === incident.id ? null : incident);
                          setDetailTab('overview');
                        }}
                      >
                        <TableCell align="left">
                          <Badge variant={incident.severity.toLowerCase()} size="xs" dot className="capitalize">
                            {incident.severity}
                          </Badge>
                        </TableCell>
                        <TableCell align="left">
                          <Badge variant={incident.status === 'OPEN' ? 'critical' : incident.status === 'RESOLVED' ? 'success' : 'medium'} size="xs" dot>
                            {incident.status}
                          </Badge>
                        </TableCell>
                        <TableCell align="left" className="font-medium text-white truncate max-w-[300px]">
                          {incident.title}
                        </TableCell>
                        <TableCell align="left" className="hidden md:table-cell">
                          <span className="font-mono text-sm text-gray-300 truncate block max-w-[140px]">{incident.targetUser}</span>
                        </TableCell>
                        <TableCell align="left" className="hidden lg:table-cell">
                          <span className="text-sm text-gray-300 truncate block max-w-[120px]">{incident.system}</span>
                        </TableCell>
                        <TableCell align="left" className="font-mono text-xs text-textMuted">
                          {formatTimestamp(incident.timestamp)}
                        </TableCell>
                        <TableCell align="right">
                          <Badge variant="medium" size="xs" dot>
                            {incident.relatedAlerts?.length || 0}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {selectedIncident && (
          <IncidentDetailPanel
            incident={selectedIncident}
            alerts={getIncidentAlerts(selectedIncident)}
            tactics={getTacticsForIncident(selectedIncident)}
            timeline={timeline}
            timelineLoading={timelineLoading}
            activeTab={detailTab}
            onTabChange={setDetailTab}
            onClose={() => setSelectedIncident(null)}
            onResolve={() => handleResolve(selectedIncident.id)}
            onEscalate={() => handleEscalate(selectedIncident.id)}
            onAssign={() => handleAssign(selectedIncident.id, 'Analyst John')}
            onQuarantine={handleQuarantine}
            onBlockIp={handleBlockIp}
            onRequireMfa={handleRequireMfa}
            actionLoading={actionLoading}
          />
        )}
      </div>
    </div>
  );
};

const IncidentDetailPanel = ({
  incident,
  alerts,
  tactics,
  timeline,
  timelineLoading,
  activeTab,
  onTabChange,
  onClose,
  onResolve,
  onEscalate,
  onAssign,
  onQuarantine,
  onBlockIp,
  onRequireMfa,
  actionLoading,
}) => {
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isClosing) {
      const timer = setTimeout(() => onClose(), 200);
      return () => clearTimeout(timer);
    }
  }, [isClosing, onClose]);

  const handleClose = () => {
    setIsClosing(true);
  };

  const getIncidentAlerts = (incident) => {
    return alerts.filter((a) => incident.relatedAlerts?.includes(a.id));
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end animate-slide-in ${isClosing ? 'animate-fade-out' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-detail-title"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        className="w-full max-w-3xl h-full max-h-[95vh] glass-panel-elevated flex flex-col overflow-hidden animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-4 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                incident.severity === 'CRITICAL'
                  ? 'bg-danger/20 text-danger'
                  : incident.severity === 'HIGH'
                  ? 'bg-high/20 text-high'
                  : incident.severity === 'MEDIUM'
                  ? 'bg-warning/20 text-warning'
                  : 'bg-accent/20 text-accent'
              }`}
            >
              <Layers size={20} />
            </div>
            <div className="min-w-0">
              <h2 id="incident-detail-title" className="font-semibold text-white truncate">
                {incident.title}
              </h2>
              <p className="text-xs text-textMuted font-mono">{incident.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={incident.status === 'OPEN' ? 'critical' : incident.status === 'RESOLVED' ? 'success' : 'medium'} size="sm" dot>
              {incident.status}
            </Badge>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label="Close incident details"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs defaultValue={activeTab} onChange={onTabChange} variant="enclosed" className="border-b border-border-subtle flex-shrink-0">
            <TabList>
              <Tab value="overview">Overview</Tab>
              <Tab value="timeline">Timeline</Tab>
              <Tab value="evidence">Evidence</Tab>
              <Tab value="alerts">Alerts ({getIncidentAlerts(incident).length})</Tab>
              <Tab value="mitre">MITRE ATT&CK</Tab>
              <Tab value="actions">Actions</Tab>
            </TabList>
          </Tabs>

          <div className="flex-1 overflow-y-auto p-4">
            <TabPanel value="overview" className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <DetailField label="Severity">
                  <Badge variant={incident.severity.toLowerCase()} dot className="capitalize">{incident.severity}</Badge>
                </DetailField>
                <DetailField label="Status">
                  <Badge variant={incident.status === 'OPEN' ? 'critical' : incident.status === 'RESOLVED' ? 'success' : 'medium'} dot>
                    {incident.status}
                  </Badge>
                </DetailField>
                <DetailField label="Created">
                  <span className="text-sm font-mono text-textMuted">{formatTimestamp(incident.timestamp)}</span>
                </DetailField>
                <DetailField label="Assigned To">
                  <span className="text-sm text-gray-300">{incident.assignedTo}</span>
                </DetailField>
              </div>

              <div className="border-t border-border-subtle pt-4 space-y-3">
                <DetailField label="Target User">
                  <span className="font-mono text-sm text-white">{incident.targetUser}</span>
                </DetailField>
                <DetailField label="System">
                  <span className="text-sm text-gray-300">{incident.system}</span>
                </DetailField>
                <DetailField label="Related Alerts">
                  <span className="text-sm font-mono text-accent">{incident.relatedAlerts?.length || 0} alerts</span>
                </DetailField>
                <DetailField label="Entities">
                  <span className="text-sm text-gray-300">{incident.entities?.join(', ') || 'None'}</span>
                </DetailField>
              </div>

              {incident.nextBestAction && (
                <div className="border-t border-border-subtle pt-4 bg-accent/5 rounded-lg p-4 border border-accent/20">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-accent mb-2 flex items-center gap-2">
                    <Target size={14} /> Recommended Next Action
                  </h3>
                  <p className="text-sm text-gray-300">{incident.nextBestAction}</p>
                </div>
              )}
            </TabPanel>

            <TabPanel value="timeline" className="space-y-4 animate-fade-in">
              <div className="relative">
                <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-panel-border/50" />
                {timelineLoading ? (
                  <div className="flex items-center justify-center h-64">
                    <Loader2 size={32} className="animate-spin text-accent" />
                  </div>
                ) : timeline.length > 0 ? (
                  timeline.map((event, idx) => (
                    <div key={event.id} className="relative pl-14 mb-6 animate-slide-in" style={{ animationDelay: `${idx * 80}ms` }}>
                      <div className={`absolute left-[2px] w-8 h-8 rounded-full bg-darkBg border-2 flex items-center justify-center ${
                        event.severity === 'CRITICAL' ? 'border-danger' :
                        event.severity === 'HIGH' ? 'border-[#ff4d4d]' :
                        event.severity === 'MEDIUM' ? 'border-warning' : 'border-accent'
                      }`}>
                        <div className={`w-2.5 h-2.5 rounded-full ${
                          event.severity === 'CRITICAL' ? 'bg-danger' :
                          event.severity === 'HIGH' ? 'bg-[#ff4d4d]' :
                          event.severity === 'MEDIUM' ? 'bg-warning' : 'bg-accent'
                        }`} />
                      </div>
                      <div className="bg-panel border border-[#ffffff10] rounded-lg p-3 hover:bg-white/5 transition-colors">
                        <div className="flex justify-between items-center mb-1">
                          <h4 className={`text-sm font-semibold uppercase ${event.severity === 'CRITICAL' ? 'text-danger' : 'text-white'}`}>
                            {event.type?.replace(/_/g, ' ') || 'Event'}
                          </h4>
                          <span className="text-[10px] text-gray-500 font-mono">{formatTimestamp(event.timestamp)}</span>
                        </div>
                        <p className="text-xs text-gray-400 font-mono mt-1">{event.description || 'No description'}</p>
                        <div className="mt-2 flex items-center gap-2 text-xs text-textMuted">
                          <span className="flex items-center gap-1"><User size={10} /> {event.user || 'Unknown'}</span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <Activity size={32} className="text-accent/30" />
                    <p className="text-sm">No timeline events for this incident</p>
                  </div>
                )}
              </div>
            </TabPanel>

            <TabPanel value="evidence" className="space-y-4 animate-fade-in">
              <div className="grid gap-4 md:grid-cols-2">
                <EvidenceCard title="Network Logs" description="PCAP and flow records" icon={<Network />} count={3} />
                <EvidenceCard title="Endpoint Artifacts" description="Memory dumps, registry" icon={<Server />} count={2} />
                <EvidenceCard title="Authentication Logs" description="Login attempts, MFA events" icon={<ShieldCheck />} count={5} />
                <EvidenceCard title="File Samples" description="Suspicious binaries, scripts" icon={<FileText />} count={1} />
              </div>
              <div className="border-t border-border-subtle pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted mb-3">Artifacts</h3>
                <div className="space-y-2">
                  {incident.relatedAlerts?.slice(0, 3).map((alertId) => (
                    <div key={alertId} className="flex items-center justify-between p-3 bg-black/30 border border-white/5 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-panel border border-white/10 flex items-center justify-center">
                          <FileText size={16} className="text-textMuted" />
                        </div>
                        <div>
                          <p className="font-mono text-sm text-white">alert_{alertId}.json</p>
                          <p className="text-xs text-textMuted">Alert artifact • {formatRelativeTime(incident.timestamp)}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="xs" leftIcon={<Download size={12} />}>Download</Button>
                    </div>
                  ))}
                </div>
              </div>
            </TabPanel>

            <TabPanel value="alerts" className="animate-fade-in">
              {(() => {
                const incidentAlerts = getIncidentAlerts(incident);
                return incidentAlerts.length > 0 ? (
                <div className="space-y-2">
                  {incidentAlerts.map((alert) => (
                    <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-3 hover:bg-white/5 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant={alert.severity?.toLowerCase()} size="xs" dot className="capitalize">{alert.severity}</Badge>
                            <h4 className="font-semibold text-white">{alert.title}</h4>
                          </div>
                          <p className="text-xs text-textMuted font-mono">{formatTimestamp(alert.timestamp)}</p>
                        </div>
                        <Button variant="ghost" size="xs" onClick={() => {}}>View</Button>
                      </div>
                      <p className="mt-2 text-sm text-gray-300 font-mono">{alert.description || alert.recommendedResponse}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                  <AlertTriangle size={32} className="text-accent/30" />
                  <p className="text-sm">No related alerts found</p>
                </div>
              );
            })()}
            </TabPanel>

            <TabPanel value="mitre" className="space-y-4 animate-fade-in">
              <div className="flex flex-wrap gap-2">
                {tactics.length > 0 ? (
                  tactics.map((tactic) => (
                    <Badge key={tactic.name} variant="medium" className="text-base" style={{ backgroundColor: `${tactic.color}20`, borderColor: `${tactic.color}50`, color: tactic.color }}>
                      {tactic.name}
                    </Badge>
                  ))
                ) : (
                  <Badge variant="neutral" size="sm">No MITRE tactics mapped</Badge>
                )}
              </div>
              {tactics.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {tactics.map((tactic) => (
                    <div key={tactic.name} className="bg-black/30 border border-white/5 rounded-lg p-4 border-l-4" style={{ borderLeftColor: tactic.color }}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tactic.color }} />
                        <h4 className="font-semibold text-white">{tactic.name}</h4>
                      </div>
                      <p className="text-sm text-textMuted">Techniques associated with this tactic would be listed here with procedure examples.</p>
                    </div>
                  ))}
                </div>
              )}
            </TabPanel>

            <TabPanel value="actions" className="space-y-4 animate-fade-in">
              <div className="grid gap-3 sm:grid-cols-2">
                <ActionCard
                  title="Resolve Incident"
                  description="Mark incident as resolved and close all related alerts"
                  icon={<ShieldCheck />}
                  variant="success"
                  onClick={onResolve}
                  disabled={incident.status === 'RESOLVED' || actionLoading}
                />
                <ActionCard
                  title="Escalate to Critical"
                  description="Increase severity to critical and assign to Security Lead"
                  icon={<AlertTriangle />}
                  variant="danger"
                  onClick={onEscalate}
                  disabled={incident.severity === 'CRITICAL' || actionLoading}
                />
                <ActionCard
                  title="Assign Analyst"
                  description="Assign incident to specific analyst"
                  icon={<User />}
                  variant="warning"
                  onClick={onAssign}
                  disabled={actionLoading}
                />
                <ActionCard
                  title="Quarantine Device"
                  description="Isolate host from internal network"
                  icon={<Server />}
                  variant="danger"
                  onClick={onQuarantine}
                  disabled={actionLoading}
                />
                <ActionCard
                  title="Block Source IP"
                  description="Null route external IP at firewall"
                  icon={<Network />}
                  variant="danger"
                  onClick={onBlockIp}
                  disabled={actionLoading}
                />
                <ActionCard
                  title="Enforce MFA"
                  description="Force MFA re-enrollment for target user"
                  icon={<ShieldCheck />}
                  variant="warning"
                  onClick={onRequireMfa}
                  disabled={actionLoading}
                />
                <ActionCard
                  title="Add to Blacklist"
                  description="Add indicators to global blocklist"
                  icon={<Link2 />}
                  variant="secondary"
                  onClick={() => {}}
                  disabled={actionLoading}
                />
              </div>
            </TabPanel>
          </div>

          <div className="p-4 border-t border-border-subtle flex justify-end gap-3 flex-shrink-0">
            <Button variant="secondary" onClick={handleClose} className="w-24 sm:w-auto">
              Close
            </Button>
            {incident.status !== 'RESOLVED' && (
              <Button variant="success" onClick={onResolve} leftIcon={<ShieldCheck size={14} />} disabled={actionLoading}>
                Resolve Incident
              </Button>
            )}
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

const EvidenceCard = ({ title, description, icon, count }) => {
  const IconComponent = icon;
  return (
    <div className="bg-black/30 border border-white/5 rounded-lg p-4 hover:bg-white/5 transition-colors">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-panel border border-white/10 flex items-center justify-center">
          <IconComponent size={20} className="text-accent" />
        </div>
        <div>
          <h4 className="font-semibold text-white">{title}</h4>
          <p className="text-xs text-textMuted">{description}</p>
        </div>
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-white/5">
        <Badge variant="medium" size="xs" dot>{count} artifacts</Badge>
        <Button variant="ghost" size="xs">View</Button>
      </div>
    </div>
  );
};

const ActionCard = ({ title, description, icon, variant, onClick, disabled }) => {
  const IconComponent = icon;
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`p-4 rounded-lg flex flex-col items-start gap-2 text-left transition-all duration-300 hover:-translate-y-0.5 group ${
        variant === 'danger'
          ? 'bg-danger/10 border border-danger/20 text-danger hover:bg-danger/20'
          : variant === 'success'
          ? 'bg-success/10 border border-success/20 text-success hover:bg-success/20'
          : variant === 'warning'
          ? 'bg-warning/10 border border-warning/20 text-warning hover:bg-warning/20'
          : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <div className="flex items-center gap-2 font-bold text-sm">
        <IconComponent size={16} className="text-current" />
        <span>{title}</span>
      </div>
      <span className="text-[10px] uppercase font-mono tracking-wider opacity-75 group-hover:opacity-95">{description}</span>
    </button>
  );
};

export default IncidentsPage;