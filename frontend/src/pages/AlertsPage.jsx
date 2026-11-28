import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useAlerts } from '../hooks/useAlerts';
import useStore from '../store/useStore';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ShieldCheck,
  Clock,
  User,
  Server,
  Download,
  RefreshCw,
  Loader2,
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

const SEVERITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const TYPE_OPTIONS = [
  { value: 'credential_stuffing', label: 'Credential Stuffing' },
  { value: 'phishing_attempt', label: 'Phishing Attempt' },
  { value: 'anomalous_login', label: 'Anomalous Login' },
  { value: 'malware_callback', label: 'Malware Callback' },
  { value: 'ransomware_behavior', label: 'Ransomware Behavior' },
  { value: 'ddos_activity', label: 'DDoS Activity' },
  { value: 'api_abuse', label: 'API Abuse' },
];

const TIME_RANGE_OPTIONS = [
  { value: '1h', label: 'Last Hour' },
  { value: '6h', label: 'Last 6 Hours' },
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
];

const formatTimestamp = (timestamp) => {
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const formatType = (type) => type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const TIME_RANGE_MS = {
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

const AlertsPage = () => {
  const { alerts: apiAlerts, loading, error, refetch } = useAlerts();
  const storeAlerts = useStore(state => state.alerts);

  const [filters, setFilters] = useState({
    search: '',
    severities: [],
    types: [],
    timeRange: '24h',
    showResolved: false,
  });
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: 'timestamp', direction: 'desc' });
  const [density] = useState('comfortable');
  const [now, setNow] = useState(() => Date.now());

  // Merge API alerts with store alerts (store takes precedence for real-time updates)
  const mergedAlerts = useMemo(() => {
    if (apiAlerts.length > 0) {
      // Start with store alerts (real-time updates)
      const merged = [...storeAlerts];
      // Add API alerts that aren't in store
      apiAlerts.forEach(apiAlert => {
        if (!merged.some(s => s.id === apiAlert.id)) {
          merged.push(apiAlert);
        }
      });
      return merged;
    }
    return storeAlerts;
  }, [apiAlerts, storeAlerts]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const filteredAlerts = useMemo(() => {
    let result = mergedAlerts;

    if (!filters.showResolved) {
      result = result.filter((a) => !a.resolved);
    }

    if (filters.severities.length > 0) {
      result = result.filter((a) => filters.severities.includes(a.severity));
    }

    if (filters.types.length > 0) {
      result = result.filter((a) => filters.types.includes(a.type));
    }

    if (filters.timeRange && TIME_RANGE_MS[filters.timeRange]) {
      const cutoff = now - TIME_RANGE_MS[filters.timeRange];
      result = result.filter((a) => new Date(a.timestamp).getTime() >= cutoff);
    }

    if (filters.search) {
      const search = filters.search.toLowerCase();
      result = result.filter(
        (a) =>
          a.title?.toLowerCase().includes(search) ||
          a.targetUser?.toLowerCase().includes(search) ||
          a.source?.toLowerCase().includes(search) ||
          a.system?.toLowerCase().includes(search) ||
          a.id?.toLowerCase().includes(search)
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
  }, [mergedAlerts, filters, sortConfig, now]);

  const activeAlerts = filteredAlerts.filter((a) => !a.resolved);
  const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length;
  const highCount = activeAlerts.filter((a) => a.severity === 'high').length;
  const mediumCount = activeAlerts.filter((a) => a.severity === 'medium').length;

  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  const clearFilters = () => {
    setFilters({
      search: '',
      severities: [],
      types: [],
      timeRange: '24h',
      showResolved: false,
    });
  };

  const hasActiveFilters =
    filters.search ||
    filters.severities.length > 0 ||
    filters.types.length > 0 ||
    filters.timeRange !== '24h' ||
    filters.showResolved;

  const exportAlerts = () => {
    const csv = [
      ['ID', 'Severity', 'Type', 'Title', 'Target User', 'Source', 'System', 'Timestamp', 'Status'],
      ...filteredAlerts.map((a) => [
        a.id,
        a.severity,
        a.type,
        a.title,
        a.targetUser,
        a.source,
        a.system,
        formatTimestamp(a.timestamp),
        a.resolved ? 'Resolved' : 'Active',
      ]),
    ]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `alerts_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleMitigate = async () => {
    try {
      // For now, we'll just update the alert locally since the backend doesn't have a mitigate endpoint
      // In a real implementation, this would call an API endpoint
      setSelectedAlert(null);
    } catch (err) {
      console.error('Failed to mitigate alert:', err);
    }
  };

  return (
    <div className="flex flex-col gap-6 h-full pb-20">
      <div className="mb-2 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-1">Threat Alerts</h1>
            <p className="text-sm text-textMuted">Live stream of all detected security events across the organization.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={refetch} disabled={loading}>
              Refresh
            </Button>
            <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportAlerts}>
              Export CSV
            </Button>
          </div>
        </div>

        <Card variant="outlined">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <Input
                  placeholder="Search alerts by ID, user, source, system, title..."
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  leftIcon={<Search size={16} />}
                  className="max-w-xs lg:max-w-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Dropdown
                  placeholder="Severity"
                  value={filters.severities.length > 0 ? filters.severities.join(',') : ''}
                  items={SEVERITY_OPTIONS.map((s) => ({
                    value: s.value,
                    label: s.label,
                    icon: (
                      <Badge variant={s.value} size="xs" dot>
                        {s.label}
                      </Badge>
                    ),
                  }))}
                  onChange={(values) => setFilters((prev) => ({ ...prev, severities: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Type"
                  value={filters.types.length > 0 ? filters.types.join(',') : ''}
                  items={TYPE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
                  onChange={(values) => setFilters((prev) => ({ ...prev, types: Array.isArray(values) ? values : [values].filter(Boolean) }))}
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
                <label className="flex items-center gap-2 text-sm text-textMuted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.showResolved}
                    onChange={(e) => setFilters((prev) => ({ ...prev, showResolved: e.target.checked }))}
                    className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent"
                  />
                  Show Resolved
                </label>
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
          <Badge variant="medium" dot>{mediumCount} Medium</Badge>
          <Badge variant="low" dot>{filteredAlerts.filter((a) => a.severity === 'low' && !a.resolved).length} Low</Badge>
          <Badge size="sm" className="bg-white/5 text-white border-white/10">{filteredAlerts.length} Total</Badge>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <Card variant="outlined">
          <CardContent className="p-0">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-[400px]">
                <Loader2 size={32} className="animate-spin text-accent" />
                <p className="mt-2 text-textMuted">Loading alerts...</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <AlertTriangle size={48} className="text-danger/50" />
                <p className="text-lg">Failed to load alerts</p>
                <p className="text-sm">{error}</p>
                <Button variant="secondary" onClick={refetch}>Retry</Button>
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <ShieldCheck size={48} className="text-accent/50" />
                <p className="text-lg">No alerts match current filters</p>
                <p className="text-sm">Adjust your filters or wait for new events</p>
              </div>
            ) : (
              <div className="overflow-hidden">
                <Table density={density} striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'severity' ? sortConfig.direction : null}
                        onSort={() => handleSort('severity')}
                        className="w-28"
                      >
                        Severity
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'type' ? sortConfig.direction : null}
                        onSort={() => handleSort('type')}
                        className="w-40"
                      >
                        Type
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
                        className="w-48 hidden md:table-cell"
                      >
                        Target User
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'source' ? sortConfig.direction : null}
                        onSort={() => handleSort('source')}
                        className="w-48 hidden lg:table-cell"
                      >
                        Source
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'system' ? sortConfig.direction : null}
                        onSort={() => handleSort('system')}
                        className="w-40 hidden xl:table-cell"
                      >
                        System
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'timestamp' ? sortConfig.direction : null}
                        onSort={() => handleSort('timestamp')}
                        className="w-44"
                      >
                        Time
                      </TableHead>
                      <TableHead align="right" className="w-32">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAlerts.map((alert) => (
                      <TableRow
                        key={alert.id}
                        clickable
                        selected={selectedAlert?.id === alert.id}
                        onClick={() => setSelectedAlert(selectedAlert?.id === alert.id ? null : alert)}
                      >
                        <TableCell align="left">
                          <Badge variant={alert.severity} size="xs" dot className="capitalize">
                            {alert.severity}
                          </Badge>
                        </TableCell>
                        <TableCell align="left">
                          <span className="text-xs font-mono text-textMuted capitalize">{formatType(alert.type)}</span>
                        </TableCell>
                        <TableCell align="left" className="font-medium text-white truncate max-w-[300px]">
                          {alert.title}
                        </TableCell>
                        <TableCell align="left" className="hidden md:table-cell">
                          <span className="font-mono text-sm text-gray-300 truncate block max-w-[160px]">{alert.targetUser}</span>
                        </TableCell>
                        <TableCell align="left" className="hidden lg:table-cell">
                          <span className="font-mono text-sm text-gray-400 truncate block max-w-[160px]">{alert.source}</span>
                        </TableCell>
                        <TableCell align="left" className="hidden xl:table-cell">
                          <span className="text-sm text-gray-300 truncate block max-w-[140px]">{alert.system}</span>
                        </TableCell>
                        <TableCell align="left" className="font-mono text-xs text-textMuted">
                          {formatTimestamp(alert.timestamp)}
                        </TableCell>
                        <TableCell align="right">
                          <div className="flex items-center justify-end gap-1">
                            {alert.resolved ? (
                              <Badge variant="success" size="xs" dot>
                                Resolved
                              </Badge>
                            ) : (
                              <>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMitigate(alert.id);
                                  }}
                                  leftIcon={<ShieldCheck size={12} />}
                                  className="text-accent hover:text-white"
                                >
                                  Mitigate
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedAlert(selectedAlert?.id === alert.id ? null : alert);
                                  }}
                                  aria-label={selectedAlert?.id === alert.id ? 'Close details' : 'View details'}
                                >
                                  <ChevronRight size={14} className={selectedAlert?.id === alert.id ? 'rotate-90' : ''} />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {selectedAlert && (
                  <AlertDetailDrawer
                    alert={selectedAlert}
                    onClose={() => setSelectedAlert(null)}
                    onMitigate={() => handleMitigate(selectedAlert.id)}
                  />
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const AlertDetailDrawer = ({ alert, onClose, onMitigate }) => {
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

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end animate-slide-in ${isClosing ? 'animate-fade-out' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="alert-detail-title"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        className="w-full max-w-2xl h-full max-h-[90vh] glass-panel-elevated flex flex-col overflow-hidden animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-4 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                alert.severity === 'critical'
                  ? 'bg-danger/20 text-danger'
                  : alert.severity === 'high'
                  ? 'bg-high/20 text-high'
                  : alert.severity === 'medium'
                  ? 'bg-warning/20 text-warning'
                  : 'bg-accent/20 text-accent'
              }`}
            >
              <AlertTriangle size={20} />
            </div>
            <div className="min-w-0">
              <h2 id="alert-detail-title" className="font-semibold text-white truncate">
                {alert.title}
              </h2>
              <p className="text-xs text-textMuted font-mono">{alert.id}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Close alert details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <DetailField label="Severity">
              <Badge variant={alert.severity} dot className="capitalize">
                {alert.severity}
              </Badge>
            </DetailField>
            <DetailField label="Type">
              <span className="text-sm font-mono text-gray-300 capitalize">{formatType(alert.type)}</span>
            </DetailField>
            <DetailField label="Status">
              <Badge variant={alert.resolved ? 'success' : 'medium'} dot>
                {alert.resolved ? 'Resolved' : 'Active'}
              </Badge>
            </DetailField>
            <DetailField label="Time">
              <span className="text-sm font-mono text-textMuted">{formatTimestamp(alert.timestamp)}</span>
            </DetailField>
          </div>

          <div className="border-t border-border-subtle pt-4 space-y-3">
            <DetailField label="Target User">
              <span className="font-mono text-sm text-white">{alert.targetUser}</span>
            </DetailField>
            <DetailField label="Source">
              <span className="font-mono text-sm text-gray-300">{alert.source}</span>
            </DetailField>
            <DetailField label="System">
              <span className="text-sm text-gray-300">{alert.system}</span>
            </DetailField>
            <DetailField label="Tactic">
              <span className="text-sm text-gray-300 capitalize">{alert.tactic?.replace(/_/g, ' ') || 'Unknown'}</span>
            </DetailField>
            <DetailField label="Technique">
              <span className="text-sm font-mono text-gray-300">{alert.technique || 'N/A'}</span>
            </DetailField>
          </div>

          {alert.description && (
            <div className="border-t border-border-subtle pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Description</h3>
              <p className="text-sm text-gray-300 font-mono whitespace-pre-wrap">{alert.description}</p>
            </div>
          )}

          {alert.recommendedResponse && (
            <div className="border-t border-border-subtle pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Recommended Response</h3>
              <Badge variant="warning" size="sm" className="text-base font-normal">{alert.recommendedResponse}</Badge>
            </div>
          )}

          {alert.user && (
            <div className="border-t border-border-subtle pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Associated User</h3>
              <span className="font-mono text-sm text-white">{alert.user}</span>
            </div>
          )}
        </div>

        {!alert.resolved && (
          <div className="p-4 border-t border-border-subtle flex justify-end gap-3 flex-shrink-0">
            <Button variant="secondary" onClick={handleClose} className="w-32 sm:w-auto">
              Close
            </Button>
            <Button variant="danger" onClick={() => { onMitigate(); handleClose(); }} leftIcon={<ShieldCheck size={14} />}>
              Mitigate Alert
            </Button>
          </div>
        )}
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

export default AlertsPage;