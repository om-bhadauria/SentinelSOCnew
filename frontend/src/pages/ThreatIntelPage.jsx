import React, { useState, useCallback, useEffect } from 'react';
import { apiFetch } from '../lib/apiClient';
import SourcesPanel from '../components/widgets/SourcesPanel';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Server,
  Download,
  RefreshCw,
  Loader2,
  Globe,
  Shield,
  Zap,
  Database,
  FileText,
  ExternalLink,
  Trash2,
  Edit,
  Flag,
  ArrowLeft,
  ArrowRight,
  Layers,
  Target,
  Network,
  Zap as ZapIcon,
  Calendar,
  Tag,
  Globe2,
  ShieldAlert,
  Link2,
  Activity,
  Wifi,
  Key,
  BarChart2,
  PieChart,
  TrendingUp,
  TrendingDown,
  Minus,
  Plus,
  Eye,
  Copy,
  Hash,
  Terminal,
  Globe as GlobeIcon,
  LayoutDashboard,
  Settings,
  BookOpen,
  Ban,
  Fingerprint,
  Users as UsersIcon,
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
import { Progress } from '../shared/ui/Progress';
import { KPICard } from '../shared/ui/KPICard';
import { ChartContainer } from '../shared/ui/ChartContainer';
import { ConnectionStatus } from '../shared/ui/ConnectionStatus';
import { useSocket } from '../hooks/useSocket';

const SEVERITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
  { value: 'unknown', label: 'Unknown' },
];

const TYPE_OPTIONS = [
  { value: 'ipv4', label: 'IPv4' },
  { value: 'ipv6', label: 'IPv6' },
  { value: 'domain', label: 'Domain' },
  { value: 'url', label: 'URL' },
  { value: 'hash_md5', label: 'Hash MD5' },
  { value: 'hash_sha1', label: 'Hash SHA1' },
  { value: 'hash_sha256', label: 'Hash SHA256' },
  { value: 'phishing', label: 'Phishing' },
  { value: 'malware', label: 'Malware' },
  { value: 'infrastructure', label: 'Infrastructure' },
];

const SOURCE_OPTIONS = [
  { value: 'openphish', label: 'OpenPhish' },
  { value: 'virustotal', label: 'VirusTotal' },
  { value: 'urlhaus', label: 'URLhaus' },
  { value: 'abuseipdb', label: 'AbuseIPDB' },
  { value: 'alienvault', label: 'AlienVault OTX' },
  { value: 'manual', label: 'Manual Entry' },
  { value: 'internal', label: 'Internal Detection' },
];

const CATEGORY_OPTIONS = [
  { value: 'phishing', label: 'Phishing' },
  { value: 'malware', label: 'Malware' },
  { value: 'botnet', label: 'Botnet' },
  { value: 'c2', label: 'C2 Infrastructure' },
  { value: 'exploit', label: 'Exploit' },
  { value: 'suspicious', label: 'Suspicious' },
];

const TIME_RANGE_OPTIONS = [
  { value: '1h', label: 'Last Hour' },
  { value: '6h', label: 'Last 6 Hours' },
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: 'all', label: 'All Time' },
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

const formatType = (type) => type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const ThreatIntelPage = () => {
  const { connected, reconnecting, connectionError } = useSocket();

  const [indicators, setIndicators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [sources, setSources] = useState([]);
  const [sourcesLoading, setSourcesLoading] = useState(true);
  const [selectedIndicator, setSelectedIndicator] = useState(null);
  const [detailTab, setDetailTab] = useState('overview');
  const [isEnriching, setIsEnriching] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    types: [],
    categories: [],
    severities: [],
    sources: [],
    minConfidence: '',
    maxConfidence: '',
    minThreatScore: '',
    maxThreatScore: '',
    timeRange: '7d',
    showFalsePositives: false,
  });
  const [sortConfig, setSortConfig] = useState({ key: 'last_seen', direction: 'desc' });
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, totalPages: 0 });
  const [density] = useState('comfortable');

  const fetchIndicators = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append('page', pagination.page);
      params.append('limit', pagination.limit);
      if (filters.types.length) params.append('type', filters.types.join(','));
      if (filters.categories.length) params.append('category', filters.categories.join(','));
      if (filters.severities.length) params.append('severity', filters.severities.join(','));
      if (filters.sources.length) params.append('source', filters.sources.join(','));
      if (filters.minConfidence) params.append('minConfidence', filters.minConfidence);
      if (filters.maxConfidence) params.append('maxConfidence', filters.maxConfidence);
      if (filters.minThreatScore) params.append('minThreatScore', filters.minThreatScore);
      if (filters.maxThreatScore) params.append('maxThreatScore', filters.maxThreatScore);
      if (filters.search) params.append('search', filters.search);
      if (filters.timeRange && filters.timeRange !== 'all') params.append('timeRange', filters.timeRange);
      if (filters.showFalsePositives) params.append('includeFalsePositives', 'true');
      params.append('sortBy', sortConfig.key);
      params.append('sortOrder', sortConfig.direction);

      const response = await apiFetch(`/threat-intel/indicators?${params.toString()}`);
      if (response.success) {
        setIndicators(response.data);
        setPagination(prev => ({ ...prev, total: response.total, totalPages: response.totalPages }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.page, pagination.limit, sortConfig]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const response = await apiFetch('/threat-intel/indicators/stats');
      if (response.success) setStats(response.data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const fetchSources = useCallback(async () => {
    setSourcesLoading(true);
    try {
      const response = await apiFetch('/threat-intel/sources');
      if (response.success) setSources(response.data);
    } catch (err) {
      console.error('Failed to fetch sources:', err);
    } finally {
      setSourcesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchIndicators();
    fetchStats();
    fetchSources();
  }, [fetchIndicators, fetchStats, fetchSources]);

  useEffect(() => {
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [filters]);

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
      types: [],
      categories: [],
      severities: [],
      sources: [],
      minConfidence: '',
      maxConfidence: '',
      minThreatScore: '',
      maxThreatScore: '',
      timeRange: '7d',
      showFalsePositives: false,
    });
  };

  const hasActiveFilters = 
    filters.search ||
    filters.types.length > 0 ||
    filters.categories.length > 0 ||
    filters.severities.length > 0 ||
    filters.sources.length > 0 ||
    filters.minConfidence ||
    filters.maxConfidence ||
    filters.minThreatScore ||
    filters.maxThreatScore ||
    filters.timeRange !== '7d' ||
    filters.showFalsePositives;

  const exportIndicators = () => {
    const csv = [
      ['Value', 'Type', 'Category', 'Severity', 'Confidence', 'Source', 'Threat Score', 'First Seen', 'Last Seen', 'Tags'],
      ...indicators.map((i) => [
        i.value,
        i.type,
        i.category,
        i.severity,
        i.confidence,
        i.source,
        i.threat_score,
        formatTimestamp(i.first_seen),
        formatTimestamp(i.last_seen),
        i.tags?.join('; ') || '',
      ]),
    ]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `threat_indicators_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleEnrich = async (indicatorId) => {
    setIsEnriching(true);
    try {
      const response = await apiFetch(`/threat-intel/indicators/${indicatorId}/enrich`, {
        method: 'POST',
      });
      if (response.success) {
        setSelectedIndicator(response.data.indicator);
      }
    } catch (err) {
      console.error('Enrichment failed:', err);
    } finally {
      setIsEnriching(false);
    }
  };

  const handleRefreshFeed = async (sourceName) => {
    try {
      const response = await apiFetch('/threat-intel/refresh-feed', {
        method: 'POST',
        body: JSON.stringify({ source: sourceName }),
      });
      if (response.success) {
        fetchIndicators();
        fetchStats();
        fetchSources();
      }
    } catch (err) {
      console.error('Feed refresh failed:', err);
    }
  };

  return (
    <div className="flex flex-col gap-6 h-full pb-8">
      {/* Page Header */}
      <section className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] border-accent/40 bg-accent/10 text-accent">
                <Globe2 size={14} />
                Threat Intelligence
              </span>
              <ConnectionStatus connected={connected} reconnecting={reconnecting} connectionError={connectionError} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl">
              Threat Intelligence Center
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted">
              Centralized threat indicator management, enrichment, and correlation across multiple intelligence sources.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <KPICard
              icon={<ShieldAlert size={18} />}
              title="Total Indicators"
              value={stats?.total?.toLocaleString() || '—'}
              trend="Tracked across all sources"
              trendDirection="neutral"
              variant="info"
              staggerDelay={0}
              loading={statsLoading}
            />
            <KPICard
              icon={<AlertTriangle size={18} />}
              title="Critical / High"
              value={`${(stats?.critical || 0) + (stats?.high || 0)}`}
              trend={`${stats?.critical || 0} critical, ${stats?.high || 0} high`}
              trendDirection="neutral"
              variant="danger"
              staggerDelay={80}
              loading={statsLoading}
            />
            <KPICard
              icon={<Globe2 size={18} />}
              title="Active Sources"
              value={stats?.sources || sources.length}
              trend="Intelligence feeds"
              trendDirection="neutral"
              variant="warning"
              staggerDelay={160}
              loading={sourcesLoading}
            />
            <KPICard
              icon={<ZapIcon size={18} />}
              title="Avg Threat Score"
              value={stats?.avg_threat_score || 0}
              trend="Composite threat rating"
              trendDirection="neutral"
              variant="info"
              staggerDelay={240}
              loading={statsLoading}
            />
            <KPICard
              icon={<Activity size={18} />}
              title="Recent Updates"
              value={sources.filter(s => s.status === 'active').length}
              trend="Active feeds"
              trendDirection="neutral"
              variant="success"
              staggerDelay={320}
              loading={sourcesLoading}
            />
          </div>
        </div>
      </section>

      {/* Filters & Toolbar */}
      <section aria-label="Threat Intelligence Filters">
        <Card variant="outlined" className="mb-4">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <Input
                  placeholder="Search indicators by value, tag, or description..."
                  value={filters.search}
                  onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                  leftIcon={<Search size={16} />}
                  className="max-w-xs lg:max-w-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Dropdown
                  placeholder="Type"
                  value={filters.types.length > 0 ? filters.types.join(',') : ''}
                  items={TYPE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, types: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Category"
                  value={filters.categories.length > 0 ? filters.categories.join(',') : ''}
                  items={CATEGORY_OPTIONS.map((c) => ({ value: c.value, label: c.label }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, categories: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Severity"
                  value={filters.severities.length > 0 ? filters.severities.join(',') : ''}
                  items={SEVERITY_OPTIONS.map((s) => ({ value: s.value, label: s.label, icon: <Badge variant={s.value} size="xs" dot>{s.label}</Badge> }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, severities: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Source"
                  value={filters.sources.length > 0 ? filters.sources.join(',') : ''}
                  items={SOURCE_OPTIONS.map((s) => ({ value: s.value, label: s.label }))}
                  onChange={(values) => setFilters(prev => ({ ...prev, sources: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                  searchable={false}
                  multiple
                />
                <Dropdown
                  placeholder="Time Range"
                  value={filters.timeRange}
                  items={TIME_RANGE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setFilters(prev => ({ ...prev, timeRange: value }))}
                  searchable={false}
                />
                <label className="flex items-center gap-2 text-sm text-textMuted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.showFalsePositives}
                    onChange={(e) => setFilters(prev => ({ ...prev, showFalsePositives: e.target.checked }))}
                    className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent"
                  />
                  Show False Positives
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

        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportIndicators} disabled={indicators.length === 0}>
            Export CSV
          </Button>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={() => { fetchIndicators(); fetchStats(); fetchSources(); }} disabled={loading}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : 'Refresh'}
          </Button>
          <Button variant="ghost" size="sm" leftIcon={<Plus size={14} />} onClick={() => setSelectedIndicator({})}>
            Add Indicator
          </Button>
        </div>
      </section>

      {/* Indicator Table */}
      <section aria-label="Threat Indicators">
        <Card variant="outlined" className="flex-1 flex flex-col min-h-0">
          <CardContent className="p-0 flex-1 overflow-hidden">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-[400px]">
                <Loader2 size={32} className="animate-spin text-accent" />
                <p className="mt-2 text-textMuted">Loading indicators...</p>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <AlertTriangle size={48} className="text-danger/50" />
                <p className="text-lg">Failed to load indicators</p>
                <p className="text-sm">{error}</p>
                <Button variant="secondary" onClick={fetchIndicators}>Retry</Button>
              </div>
            ) : indicators.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-textMuted gap-4">
                <Shield size={48} className="text-accent/50" />
                <p className="text-lg">No indicators match current filters</p>
                <p className="text-sm">Adjust your filters or add a new indicator</p>
              </div>
            ) : (
              <div className="overflow-hidden">
                <Table density={density} striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'threat_score' ? sortConfig.direction : null}
                        onSort={() => handleSort('threat_score')}
                        className="w-28"
                      >
                        Threat Score
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'value' ? sortConfig.direction : null}
                        onSort={() => handleSort('value')}
                        className="w-48"
                      >
                        Indicator
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'type' ? sortConfig.direction : null}
                        onSort={() => handleSort('type')}
                        className="w-36"
                      >
                        Type
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'category' ? sortConfig.direction : null}
                        onSort={() => handleSort('category')}
                        className="w-32 hidden md:table-cell"
                      >
                        Category
                      </TableHead>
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
                        sortDirection={sortConfig.key === 'confidence' ? sortConfig.direction : null}
                        onSort={() => handleSort('confidence')}
                        className="w-24 hidden lg:table-cell"
                      >
                        Confidence
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'source' ? sortConfig.direction : null}
                        onSort={() => handleSort('source')}
                        className="w-28 hidden xl:table-cell"
                      >
                        Source
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'last_seen' ? sortConfig.direction : null}
                        onSort={() => handleSort('last_seen')}
                        className="w-36"
                      >
                        Last Seen
                      </TableHead>
                      <TableHead align="right" className="w-32">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {indicators.map((indicator) => (
                      <TableRow
                        key={indicator.id}
                        clickable
                        selected={selectedIndicator?.id === indicator.id}
                        onClick={() => setSelectedIndicator(selectedIndicator?.id === indicator.id ? null : indicator)}
                      >
                        <TableCell align="left">
                          <Badge 
                            variant={indicator.threat_score >= 80 ? 'critical' : indicator.threat_score >= 60 ? 'high' : indicator.threat_score >= 40 ? 'medium' : 'low'} 
                            size="xs" 
                            dot
                          >
                            {indicator.threat_score}
                          </Badge>
                        </TableCell>
                        <TableCell align="left" className="font-mono text-sm text-white truncate max-w-[160px]">
                          {indicator.value}
                        </TableCell>
                        <TableCell align="left">
                          <span className="text-xs font-mono text-textMuted capitalize">{formatType(indicator.type)}</span>
                        </TableCell>
                        <TableCell align="left" className="hidden md:table-cell">
                          <span className="text-xs font-mono text-textMuted capitalize">{indicator.category}</span>
                        </TableCell>
                        <TableCell align="left">
                          <Badge variant={indicator.severity} size="xs" dot className="capitalize">
                            {indicator.severity}
                          </Badge>
                        </TableCell>
                        <TableCell align="left">
                          <div className="flex items-center gap-1">
                            <div className="w-16 bg-gray-700 rounded-full h-1.5">
                              <div 
                                className={`h-1.5 rounded-full ${indicator.threat_score >= 80 ? 'bg-danger' : indicator.threat_score >= 60 ? 'bg-high' : indicator.threat_score >= 40 ? 'bg-warning' : 'bg-accent'}`} 
                                style={{ width: `${indicator.threat_score}%` }}
                              ></div>
                            </div>
                            <span className="font-mono text-xs font-bold text-white">{indicator.threat_score}</span>
                          </div>
                        </TableCell>
                        <TableCell align="left" className="hidden lg:table-cell">
                          <span className="font-mono text-xs text-textMuted">{indicator.confidence}%</span>
                        </TableCell>
                        <TableCell align="left" className="hidden xl:table-cell">
                          <span className="text-xs font-mono text-textMuted truncate block max-w-[80px]">{indicator.source}</span>
                        </TableCell>
                        <TableCell align="left" className="font-mono text-xs text-textMuted">
                          {formatRelativeTime(indicator.last_seen)}
                        </TableCell>
                        <TableCell align="right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEnrich(indicator.id);
                              }}
                              disabled={isEnriching}
                              aria-label="Enrich with VirusTotal"
                            >
                              <ZapIcon size={12} className="text-blue-400" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedIndicator(selectedIndicator?.id === indicator.id ? null : indicator);
                              }}
                              aria-label={selectedIndicator?.id === indicator.id ? 'Close details' : 'View details'}
                            >
                              <ChevronRight size={14} className={selectedIndicator?.id === indicator.id ? 'rotate-90' : ''} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Pagination */}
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

      {/* Indicator Detail Drawer */}
      {selectedIndicator && (
        <IndicatorDetailDrawer
          indicator={selectedIndicator}
          onClose={() => setSelectedIndicator(null)}
          onEnrich={handleEnrich}
          isEnriching={isEnriching}
          activeTab={detailTab}
          setDetailTab={setDetailTab}
        />
      )}

{/* Sources Panel (Bottom) */}
      <section aria-label="Intelligence Sources">
        <SourcesPanel
          sources={sources}
          sourcesLoading={sourcesLoading}
          onRefreshFeed={handleRefreshFeed}
          onConfigureSource={() => {}}
          onAddSource={() => setSelectedIndicator({ source: true })}
        />
      </section>
        </div>
      );
    }

export default ThreatIntelPage;

// ==================== Indicator Detail Drawer ====================

const IndicatorDetailDrawer = ({ indicator, onClose, onEnrich, isEnriching, activeTab, setDetailTab }) => {
  const [isClosing, setIsClosing] = useState(false);
  const [enrichmentLogs, setEnrichmentLogs] = useState([]);
  const [enrichmentLoading, setEnrichmentLoading] = useState(false);

  useEffect(() => {
    if (isClosing) {
      const timer = setTimeout(() => onClose(), 200);
      return () => clearTimeout(timer);
    }
  }, [isClosing, onClose]);

  const fetchEnrichmentLogs = useCallback(async () => {
    if (!indicator.id) return;
    setEnrichmentLoading(true);
    try {
      const response = await apiFetch(`/threat-intel/indicators/${indicator.id}/enrichment-logs`);
      if (response.success) setEnrichmentLogs(response.data);
    } catch (err) {
      console.error('Failed to fetch enrichment logs:', err);
    } finally {
      setEnrichmentLoading(false);
    }
  }, [indicator.id]);

  useEffect(() => {
    fetchEnrichmentLogs();
  }, [fetchEnrichmentLogs]);

  const handleClose = () => {
    setIsClosing(true);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-end animate-slide-in ${isClosing ? 'animate-fade-out' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="indicator-detail-title"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        className="w-full max-w-4xl h-full max-h-[95vh] glass-panel-elevated flex flex-col overflow-hidden animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between p-4 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                indicator.severity === 'critical' ? 'bg-danger/20 text-danger' :
                indicator.severity === 'high' ? 'bg-high/20 text-high' :
                indicator.severity === 'medium' ? 'bg-warning/20 text-warning' :
                'bg-accent/20 text-accent'
              }`}
            >
              <GlobeIcon size={20} />
            </div>
            <div className="min-w-0">
              <h2 id="indicator-detail-title" className="font-semibold text-white truncate">
                {indicator.value}
              </h2>
              <p className="text-xs text-textMuted font-mono">{indicator.id}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={indicator.severity} size="sm" dot>
              {indicator.severity}
            </Badge>
            <Badge variant={indicator.type === 'url' ? 'info' : indicator.type.includes('ip') ? 'success' : indicator.type.includes('hash') ? 'warning' : 'medium'} size="sm">
              {formatType(indicator.type)}
            </Badge>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label="Close indicator details"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs defaultValue={activeTab} onChange={setDetailTab} variant="enclosed" className="border-b border-border-subtle flex-shrink-0">
            <TabList>
              <Tab value="overview">Overview</Tab>
              <Tab value="enrichment">Enrichment ({enrichmentLogs.length})</Tab>
              <Tab value="related">Related Alerts</Tab>
              <Tab value="history">History</Tab>
            </TabList>

            <div className="flex-1 overflow-y-auto p-4">
              <TabPanel value="overview" className="space-y-4 animate-fade-in">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <DetailField label="Type">
                    <Badge variant={indicator.type === 'url' ? 'info' : indicator.type.includes('ip') ? 'success' : indicator.type.includes('hash') ? 'warning' : 'medium'} dot className="capitalize">
                      {formatType(indicator.type)}
                    </Badge>
                  </DetailField>
                  <DetailField label="Category">
                    <span className="text-sm font-mono text-gray-300 capitalize">{indicator.category}</span>
                  </DetailField>
                  <DetailField label="Severity">
                    <Badge variant={indicator.severity} dot className="capitalize">
                      {indicator.severity}
                    </Badge>
                  </DetailField>
                  <DetailField label="Confidence">
                    <span className="text-sm font-mono text-textMuted">{indicator.confidence}%</span>
                  </DetailField>
                  <DetailField label="Threat Score">
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-gray-700 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${indicator.threat_score >= 80 ? 'bg-danger' : indicator.threat_score >= 60 ? 'bg-high' : indicator.threat_score >= 40 ? 'bg-warning' : 'bg-accent'}`}
                          style={{ width: `${indicator.threat_score}%` }}
                        ></div>
                      </div>
                      <span className="font-mono text-xs font-bold text-white">{indicator.threat_score}/100</span>
                    </div>
                  </DetailField>
                </div>
                  <div className="border-t border-border-subtle pt-4 space-y-3">
                    <DetailField label="Source">
                      <span className="font-mono text-sm text-white">{indicator.source}</span>
                    </DetailField>
                    <DetailField label="First Seen">
                      <span className="text-sm font-mono text-textMuted">{formatTimestamp(indicator.first_seen)}</span>
                    </DetailField>
                    <DetailField label="Last Seen">
                      <span className="text-sm font-mono text-textMuted">{formatTimestamp(indicator.last_seen)}</span>
                    </DetailField>
                    <DetailField label="Confidence">
                      <span className="text-sm font-mono text-textMuted">{indicator.confidence}%</span>
                    </DetailField>
                  </div>

                  {indicator.tags && indicator.tags.length > 0 && (
                    <div className="border-t border-border-subtle pt-4">
                      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Tags</p>
                      <div className="flex flex-wrap gap-2">
                        {indicator.tags.map((tag) => (
                          <Badge key={tag} variant="medium" size="xs" className="text-base font-normal">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {indicator.threat_intel_matches && indicator.threat_intel_matches.length > 0 && (
                    <div className="border-t border-border-subtle pt-4">
                      <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3 flex items-center gap-2">
                        <ShieldAlert size={14} className="text-warning" />
                        Threat Intelligence Matches
                      </h3>
                      <div className="space-y-2">
                        {indicator.threat_intel_matches.map((match, idx) => (
                          <div key={idx} className="rounded-lg border border-white/10 bg-black/25 p-3">
                            <div className="flex items-start justify-between gap-3 mb-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge variant={match.severity} size="xs" dot className="capitalize">{match.severity}</Badge>
                                  <h4 className="font-semibold text-white">{match.indicator}</h4>
                                </div>
                                <p className="text-xs text-textMuted font-mono">{match.source}</p>
                              </div>
                              <div className="flex items-center gap-2 text-right">
                                <span className="text-xs font-bold uppercase tracking-wider text-textMuted">Confidence</span>
                                <span className="font-mono text-xs font-bold text-accent">{match.confidence}%</span>
                                <span className="text-xs font-bold uppercase tracking-wider text-textMuted">Threat Score</span>
                                <span className="font-mono text-xs font-bold text-danger">{match.threat_score}/100</span>
                              </div>
                            </div>
                            <p className="mt-2 text-xs text-gray-400 font-mono">{match.category}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {indicator.false_positive && (
                    <div className="border-t border-border-subtle pt-4 bg-warning/10 border-warning/30 rounded-lg p-4">
                      <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-warning" />
                        <span className="font-semibold text-warning">Marked as False Positive</span>
                      </div>
                      <p className="mt-1 text-sm text-textMuted">This indicator has been marked as a false positive and is excluded from detection scoring.</p>
                    </div>
                  )}

                  {indicator.raw_data && Object.keys(indicator.raw_data).length > 0 && (
                    <div className="border-t border-border-subtle pt-4">
                      <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3">Raw Provider Data</h3>
                      <pre className="overflow-x-auto rounded-lg bg-black/40 p-3 text-[10px] text-gray-300 max-h-64">
                        {JSON.stringify(indicator.raw_data, null, 2)}
                      </pre>
                    </div>
                  )}
                </TabPanel>

                <TabPanel value="enrichment" className="space-y-4 animate-fade-in">
                  {enrichmentLoading ? (
                    <div className="flex items-center justify-center h-64">
                      <Loader2 size={32} className="animate-spin text-accent" />
                    </div>
                  ) : enrichmentLogs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                      <Zap size={32} className="text-accent/50" />
                      <p className="text-sm">No enrichment history</p>
                      <p className="text-xs text-textDim">Enrichment logs will appear here when providers are queried</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {enrichmentLogs.map((log) => (
                        <div key={log.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Badge variant={log.status === 'success' ? 'low' : log.status === 'failed' ? 'critical' : 'medium'} size="xs" dot>
                                {log.provider}
                              </Badge>
                              <span className="text-xs font-bold uppercase tracking-wider text-textMuted">{log.status}</span>
                            </div>
                            <span className="text-[10px] text-textMuted font-mono">{formatTimestamp(log.started_at)}</span>
                          </div>
                          <div className="text-sm font-mono text-gray-300">
                            {log.error_message ? `Error: ${log.error_message}` : `Duration: ${log.duration_ms}ms`}
                          </div>
                          {log.result && Object.keys(log.result).length > 0 && (
                            <div className="mt-2 border-t border-white/10 pt-2">
                              <pre className="overflow-x-auto rounded bg-black/40 p-2 text-[10px] text-gray-300 max-h-40">
                                {JSON.stringify(log.result, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </TabPanel>

                <TabPanel value="related" className="animate-fade-in">
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <Link2 size={32} className="text-accent/50" />
                    <p className="text-sm">Related alerts and incidents coming soon</p>
                  </div>
                </TabPanel>

                <TabPanel value="history" className="animate-fade-in">
                  <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2">
                    <Clock size={32} className="text-accent/50" />
                    <p className="text-sm">Indicator history and timeline coming soon</p>
                  </div>
                </TabPanel>
              </div>
            </Tabs>

              <div className="p-4 border-t border-border-subtle flex justify-end gap-3 flex-shrink-0">
                <Button variant="secondary" onClick={handleClose} className="w-24 sm:w-auto">
                  Close
                </Button>
                <Button 
                  variant="primary" 
                  onClick={() => { onEnrich(indicator.id); }} 
                  leftIcon={<Zap size={14} />} 
                  disabled={isEnriching}
                >
                  {isEnriching ? <Loader2 size={14} className="animate-spin" /> : 'Enrich with VirusTotal'}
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