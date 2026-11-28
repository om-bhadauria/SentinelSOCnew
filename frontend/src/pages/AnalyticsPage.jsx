import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Filter, X, ChevronDown, ChevronRight, ChevronLeft,
  AlertTriangle, ShieldCheck, Clock, User, Server, Download,
  RefreshCw, Loader2, FileText, Link2, Eye, ExternalLink,
  Trash2, Edit, Flag, ArrowLeft, ArrowRight, Layers, Target,
  Network, Zap, Calendar, Tag, Globe, Shield, Activity,
  Plus, Minus, Check, X as XIcon, Star, BookOpen,
  Terminal, Hash, Key, BarChart2, TrendingUp,
  TrendingDown, BarChart3,
  Database, Server as ServerIcon, Wifi, Cpu, HardDrive,
  Users, Zap as ZapIcon, Lock, Unlock, ShieldAlert,
  LayoutDashboard, Settings, History, Brain,
  Monitor, Globe as GlobeIcon, Shield as ShieldIcon, PlayCircle, Gauge,
  CheckCircle2, User as UserIcon,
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
import { ChartContainer } from '../shared/ui/ChartContainer';
import { ConnectionStatus } from '../shared/ui/ConnectionStatus';
import { useSocket } from '../hooks/useSocket';
import { useExecutiveOverview, useSecurityEventsAnalytics, useAlertAnalytics, useIncidentAnalytics, useThreatIntelAnalytics, useDeviceAnalytics, useScanAnalytics, useResponseInvestigationAnalytics, useRiskSummary, useTopMetrics, useAnalyticsExport, useTrendComparison } from '../hooks/useAnalytics';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie, LineChart, Line, Legend } from 'recharts';

const TIME_RANGE_OPTIONS = [
  { value: '1h', label: 'Last Hour' },
  { value: '6h', label: 'Last 6 Hours' },
  { value: '24h', label: 'Last 24 Hours' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'current_month', label: 'Current Month' },
  { value: 'previous_month', label: 'Previous Month' },
];

const SEVERITY_COLORS = {
  critical: '#ff4d4d',
  high: '#ffaa00',
  medium: '#00ffcc',
  low: '#8b949e',
};

const STATUS_COLORS = {
  online: '#00ffcc',
  offline: '#ff4d4d',
  degraded: '#ffaa00',
  unknown: '#8b949e',
  inactive: '#6b7280',
};

const COLORS = ['#ff4d4d', '#ffaa00', '#00ffcc', '#8b949e', '#ff6b35', '#00ff88', '#ff00cc', '#8800ff', '#ffcc00', '#00ccff'];

const formatNumber = (num) => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toString();
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-darkBg/90 border border-panel-border p-3 rounded-lg shadow-lg backdrop-blur-md">
        <p className="font-mono text-xs text-textMuted mb-2">{label}</p>
        <div className="space-y-1">
          {payload.map((p, idx) => (
            <p key={idx} className="text-sm font-semibold flex items-center justify-between gap-4">
              <span style={{ color: p.color }}>{p.name}:</span>
              <span className="text-white">{p.value}</span>
            </p>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

const AnalyticsPage = () => {
  useNavigate();
  const { connected, reconnecting, connectionError } = useSocket();

  const [timeRange, setTimeRange] = useState('24h');
  const [comparisonRange, setComparisonRange] = useState('previous_month');
  const [showComparison, setShowComparison] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportType, setExportType] = useState('executive');
  const [exportFormat, setExportFormat] = useState('csv');

  const { overview, loading: overviewLoading, refetch: refetchOverview } = useExecutiveOverview({ range: timeRange });
  const { analytics: eventsAnalytics, loading: eventsLoading } = useSecurityEventsAnalytics({ range: timeRange });
  const { analytics: alertAnalytics, loading: alertAnalyticsLoading } = useAlertAnalytics({ range: timeRange });
  const { analytics: incidentAnalytics, loading: incidentAnalyticsLoading } = useIncidentAnalytics({ range: timeRange });
  const { analytics: threatIntelAnalytics, loading: threatIntelLoading } = useThreatIntelAnalytics({ range: timeRange });
  const { analytics: deviceAnalytics, loading: deviceAnalyticsLoading } = useDeviceAnalytics({ range: timeRange });
  const { analytics: scanAnalytics, loading: scanAnalyticsLoading } = useScanAnalytics({ range: timeRange });
  const { analytics: responseAnalytics, loading: responseAnalyticsLoading } = useResponseInvestigationAnalytics({ range: timeRange });
  const { riskSummary, loading: riskSummaryLoading } = useRiskSummary({ range: timeRange });
  const { topMetrics, loading: topMetricsLoading } = useTopMetrics({ range: timeRange });
  const { exporting, downloadCSV, downloadReport } = useAnalyticsExport();
  const { comparison } = useTrendComparison(
    showComparison ? timeRange : null,
    showComparison ? comparisonRange : null
  );

  const handleExport = useCallback(async () => {
    if (exportFormat === 'csv') {
      await downloadCSV(exportType, { range: timeRange });
    } else {
      await downloadReport(exportType, { range: timeRange, format: 'pdf' });
    }
    setShowExportModal(false);
  }, [exportType, exportFormat, timeRange, downloadCSV, downloadReport]);

  const kpiCards = useMemo(() => {
    if (!overview) return [];
    return [
      {
        icon: <Activity size={18} />,
        title: 'Total Events',
        value: formatNumber(overview.summary.totalEvents),
        trend: `${overview.trends.eventsByDay?.length || 0} data points`,
        trendDirection: 'neutral',
        variant: 'info',
        staggerDelay: 0,
        loading: overviewLoading,
      },
      {
        icon: <AlertTriangle size={18} />,
        title: 'Total Alerts',
        value: formatNumber(overview.summary.totalAlerts),
        trend: `${overview.summary.criticalAlerts} critical, ${overview.summary.highAlerts} high`,
        trendDirection: overview.summary.criticalAlerts > 0 ? 'up' : 'neutral',
        variant: overview.summary.criticalAlerts > 0 ? 'danger' : 'warning',
        staggerDelay: 80,
        loading: alertAnalyticsLoading,
      },
      {
        icon: <Layers size={18} />,
        title: 'Active Incidents',
        value: formatNumber(overview.summary.activeIncidents),
        trend: `${overview.summary.resolvedIncidents} resolved`,
        trendDirection: 'neutral',
        variant: overview.summary.activeIncidents > 10 ? 'danger' : 'warning',
        staggerDelay: 160,
        loading: incidentAnalyticsLoading,
      },
      {
        icon: <ShieldAlert size={18} />,
        title: 'Threat Indicators',
        value: formatNumber(overview.summary.totalIndicators),
        trend: `${overview.summary.criticalIndicators} critical`,
        trendDirection: 'neutral',
        variant: 'warning',
        staggerDelay: 240,
        loading: threatIntelLoading,
      },
      {
        icon: <ServerIcon size={18} />,
        title: 'Registered Devices',
        value: formatNumber(overview.summary.totalDevices),
        trend: `${overview.summary.highRiskDevices} high risk`,
        trendDirection: 'neutral',
        variant: 'info',
        staggerDelay: 320,
        loading: deviceAnalyticsLoading,
      },
      {
        icon: <ZapIcon size={18} />,
        title: 'Total Scans',
        value: formatNumber(overview.summary.totalScans),
        trend: `${overview.summary.completedScans} completed`,
        trendDirection: 'neutral',
        variant: 'success',
        staggerDelay: 400,
        loading: scanAnalyticsLoading,
      },
    ];
  }, [overview, overviewLoading, alertAnalyticsLoading, incidentAnalyticsLoading, threatIntelLoading, deviceAnalyticsLoading, scanAnalyticsLoading]);

  return (
    <div className="flex flex-col gap-6 h-full pb-8">
      {/* Page Header */}
      <section className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] border-accent/40 bg-accent/10 text-accent">
                <BarChart3 size={14} />
                Analytics & Reporting
              </span>
              <ConnectionStatus connected={connected} reconnecting={reconnecting} connectionError={connectionError} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl">
              Analytics & Reporting Center
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted">
              Comprehensive security analytics, trend analysis, and automated reporting for executive and operational visibility.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KPICard
              icon={<BarChart3 size={18} />}
              title="Time Range"
              value={timeRange}
              trend="Click to change"
              trendDirection="neutral"
              variant="info"
              staggerDelay={0}
              loading={false}
            />
            <KPICard
              icon={<DownloadIcon size={18} />}
              title="Export Data"
              value="CSV / PDF"
              trend="Multiple formats"
              trendDirection="neutral"
              variant="warning"
              staggerDelay={80}
              loading={false}
            />
            <KPICard
              icon={<RefreshCwIcon size={18} />}
              title="Auto Refresh"
              value="60s"
              trend="Real-time updates"
              trendDirection="neutral"
              variant="success"
              staggerDelay={160}
              loading={false}
            />
            <KPICard
              icon={<GlobeIcon size={18} />}
              title="Time Range"
              value={showComparison ? 'Comparison' : 'Single'}
              trend={showComparison ? `${timeRange} vs ${comparisonRange}` : 'Single period'}
              trendDirection="neutral"
              variant="info"
              staggerDelay={240}
              loading={false}
            />
          </div>
        </div>
      </section>

      {/* Controls */}
      <section aria-label="Analytics Controls">
        <Card variant="outlined" className="mb-4">
          <CardContent className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center gap-4">
              <div className="flex-1 min-w-0">
                <Dropdown
                  placeholder="Time Range"
                  value={timeRange}
                  items={TIME_RANGE_OPTIONS.map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setTimeRange(value)}
                  searchable={false}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-textMuted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showComparison}
                    onChange={(e) => setShowComparison(e.target.checked)}
                    className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent"
                  />
                  Compare Periods
                </label>
                {showComparison && (
                  <Dropdown
                    placeholder="Compare With"
                    value={comparisonRange}
                    items={[
                      { value: '1h', label: 'Previous Hour' },
                      { value: '6h', label: 'Previous 6 Hours' },
                      { value: '24h', label: 'Previous Day' },
                      { value: '7d', label: 'Previous Week' },
                      { value: '30d', label: 'Previous Month' },
                      { value: 'previous_month', label: 'Previous Month' },
                    ].map(t => ({ value: t.value, label: t.label }))}
                    onChange={(value) => setComparisonRange(value)}
                    searchable={false}
                  />
                )}
                <Button variant="ghost" size="sm" leftIcon={<RefreshCwIcon size={14} />} onClick={() => {
                  refetchOverview();
                }} disabled={overviewLoading}>
                  {overviewLoading ? <Loader2 size={14} className="animate-spin" /> : 'Refresh'}
                </Button>
                <Button variant="secondary" size="sm" leftIcon={<DownloadIcon size={14} />} onClick={() => setShowExportModal(true)}>
                  Export
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* KPI Cards */}
      <section aria-label="Key Performance Indicators">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {kpiCards.map((kpi, index) => (
            <KPICard key={index} {...kpi} staggerDelay={index * 80} />
          ))}
        </div>
      </section>

      {/* Comparison Banner */}
      {showComparison && comparison && (
        <Card variant="outlined" className="mb-4 bg-blue-900/20 border-blue-500/30">
          <CardContent className="p-4">
            <h3 className="font-semibold text-blue-400 mb-2">Trend Comparison: {timeRange} vs {comparisonRange}</h3>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
              {Object.entries(comparison.comparison).map(([key, value]) => (
                <div key={key} className="p-3 bg-black/30 border border-white/5 rounded-lg">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-textMuted mb-1">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                  <p className="text-sm font-bold text-white">{value.current}</p>
                  <p className={`text-xs font-mono ${value.difference > 0 ? 'text-danger' : value.difference < 0 ? 'text-success' : 'text-textMuted'}`}>
                    {value.difference > 0 ? '+' : ''}{value.difference} ({value.percentChange}%)
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Analytics Tabs */}
      <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="enclosed" className="border-b border-border-subtle">
        <TabList>
          <Tab value="overview">Executive Overview</Tab>
          <Tab value="events">Security Events</Tab>
          <Tab value="alerts">Alert Analytics</Tab>
          <Tab value="incidents">Incident Analytics</Tab>
          <Tab value="threat-intel">Threat Intelligence</Tab>
          <Tab value="devices">Device Analytics</Tab>
          <Tab value="scans">Scan Analytics</Tab>
          <Tab value="response">Response & Investigation</Tab>
          <Tab value="risk">Risk & Trends</Tab>
          <Tab value="top-metrics">Top Metrics</Tab>
        </TabList>

        <div className="flex-1 overflow-hidden">
          <TabPanel value="overview" className="p-4 space-y-4 animate-fade-in">
            <OverviewTab overview={overview} comparison={comparison} />
          </TabPanel>

          <TabPanel value="events" className="p-4 animate-fade-in">
            <EventsTab analytics={eventsAnalytics} loading={eventsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="alerts" className="p-4 animate-fade-in">
            <AlertsTab analytics={alertAnalytics} loading={alertAnalyticsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="incidents" className="p-4 animate-fade-in">
            <IncidentsTab analytics={incidentAnalytics} loading={incidentAnalyticsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="threat-intel" className="p-4 animate-fade-in">
            <ThreatIntelTab analytics={threatIntelAnalytics} loading={threatIntelLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="devices" className="p-4 animate-fade-in">
            <DevicesTab analytics={deviceAnalytics} loading={deviceAnalyticsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="scans" className="p-4 animate-fade-in">
            <ScansTab analytics={scanAnalytics} loading={scanAnalyticsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="response" className="p-4 animate-fade-in">
            <ResponseTab analytics={responseAnalytics} loading={responseAnalyticsLoading} timeRange={timeRange} />
          </TabPanel>

          <TabPanel value="risk" className="p-4 animate-fade-in">
            <RiskTab riskSummary={riskSummary} comparison={comparison} loading={riskSummaryLoading} />
          </TabPanel>

          <TabPanel value="top-metrics" className="p-4 animate-fade-in">
            <TopMetricsTab metrics={topMetrics} loading={topMetricsLoading} />
          </TabPanel>
        </div>
      </Tabs>

      {/* Export Modal */}
      {showExportModal && (
        <ModalOverlay onClose={() => setShowExportModal(false)}>
          <ModalContent className="max-w-md">
            <ModalHeader>
              <h3 className="font-semibold text-white">Export Analytics</h3>
            </ModalHeader>
            <ModalBody className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Export Type</label>
                <Dropdown
                  placeholder="Select data to export"
                  value={exportType}
                  items={[
                    { value: 'executive', label: 'Executive Summary' },
                    { value: 'alerts', label: 'Alert Analytics' },
                    { value: 'incidents', label: 'Incident Analytics' },
                    { value: 'threat_intel', label: 'Threat Intelligence' },
                    { value: 'devices', label: 'Device Analytics' },
                    { value: 'scans', label: 'Scan Analytics' },
                  ].map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setExportType(value)}
                  searchable={false}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Format</label>
                <Dropdown
                  placeholder="Select format"
                  value={exportFormat}
                  items={[
                    { value: 'csv', label: 'CSV' },
                    { value: 'pdf', label: 'PDF Report' },
                  ].map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setExportFormat(value)}
                  searchable={false}
                />
              </div>
              <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                <p className="text-xs text-yellow-400 flex items-center gap-1">
                  <AlertTriangle size={12} /> Export uses current time range and filters
                </p>
              </div>
            </ModalBody>
            <ModalFooter>
              <ModalAction onClick={() => setShowExportModal(false)} variant="secondary">Cancel</ModalAction>
              <ModalAction onClick={handleExport} variant="primary" disabled={exporting}>
                {exporting ? <Loader2 size={14} className="animate-spin mr-2" /> : ''} Export
              </ModalAction>
            </ModalFooter>
          </ModalContent>
        </ModalOverlay>
      )}
    </div>
  );
};

const OverviewTab = ({ overview }) => {
  if (!overview) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      {/* Summary Metrics Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Security Events" value={formatNumber(overview.summary.totalEvents)} icon={<Activity size={20} />} color="text-accent" />
        <MetricCard label="Total Alerts" value={formatNumber(overview.summary.totalAlerts)} icon={<AlertTriangle size={20} />} color="text-warning" />
        <MetricCard label="Critical Alerts" value={formatNumber(overview.summary.criticalAlerts)} icon={<AlertTriangle size={20} />} color="text-danger" />
        <MetricCard label="High Alerts" value={formatNumber(overview.summary.highAlerts)} icon={<AlertTriangle size={20} />} color="text-high" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Active Incidents" value={formatNumber(overview.summary.activeIncidents)} icon={<Layers size={20} />} color="text-danger" />
        <MetricCard label="Resolved Incidents" value={formatNumber(overview.summary.resolvedIncidents)} icon={<ShieldCheck size={20} />} color="text-success" />
        <MetricCard label="Threat Indicators" value={formatNumber(overview.summary.totalIndicators)} icon={<Target size={20} />} color="text-warning" />
        <MetricCard label="Critical Indicators" value={formatNumber(overview.summary.criticalIndicators)} icon={<ShieldAlert size={20} />} color="text-danger" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Devices" value={formatNumber(overview.summary.totalDevices)} icon={<ServerIcon size={20} />} color="text-info" />
        <MetricCard label="High Risk Devices" value={formatNumber(overview.summary.highRiskDevices)} icon={<ShieldAlert size={20} />} color="text-danger" />
        <MetricCard label="Total Scans" value={formatNumber(overview.summary.totalScans)} icon={<ZapIcon size={20} />} color="text-info" />
        <MetricCard label="Total Findings" value={formatNumber(overview.summary.totalFindings)} icon={<Target size={20} />} color="text-warning" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Critical Findings" value={formatNumber(overview.summary.criticalFindings)} icon={<ShieldAlert size={20} />} color="text-danger" />
        <MetricCard label="High Findings" value={formatNumber(overview.summary.highFindings)} icon={<AlertTriangle size={20} />} color="text-high" />
        <MetricCard label="Response Requests" value={formatNumber(overview.summary.responseRequests)} icon={<Shield size={20} />} color="text-info" />
        <MetricCard label="Executed Responses" value={formatNumber(overview.summary.executedResponses)} icon={<PlayCircle size={20} />} color="text-success" />
      </div>

      {/* KPI Summary */}
      <div className="border-t border-border-subtle pt-6">
        <h3 className="text-lg font-semibold text-white mb-4">Key Performance Indicators</h3>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <KPIMetric label="Alert Ack Rate" value={`${overview.kpis.alertAcknowledgementRate}%`} icon={<CheckCircle2 size={18} />} />
          <KPIMetric label="Alert Resolution Rate" value={`${overview.kpis.alertResolutionRate}%`} icon={<ShieldCheck size={18} />} />
          <KPIMetric label="Incident Resolution Rate" value={`${overview.kpis.incidentResolutionRate}%`} icon={<CheckCircle2 size={18} />} />
          <KPIMetric label="MTTA" value={`${overview.kpis.meanTimeToAcknowledge}m`} icon={<ClockIcon size={18} />} />
          <KPIMetric label="MTTR (Alerts)" value={`${overview.kpis.meanTimeToRespond}m`} icon={<ClockIcon size={18} />} />
          <KPIMetric label="MTTR (Incidents)" value={`${overview.kpis.meanTimeToResolveIncidents}h`} icon={<ClockIcon size={18} />} />
          <KPIMetric label="Scan Success Rate" value={`${overview.kpis.scanSuccessRate}%`} icon={<ShieldCheck size={18} />} />
          <KPIMetric label="Device Health Rate" value={`${overview.kpis.deviceHealthRate}%`} icon={<ShieldCheck size={18} />} />
          <KPIMetric label="Threat Intel Coverage" value={`${overview.kpis.threatIntelCoverage}%`} icon={<Target size={18} />} />
        </div>
      </div>

      {/* Trend Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Alerts Trend (Daily)"
          subtitle="Alert volume over time"
          icon={<Activity size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overview.trends.alertsByDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorAlerts" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ffaa00" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ffaa00" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#ffaa00" fillOpacity={1} fill="url(#colorAlerts)" name="Alerts" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Incidents Trend (Daily)"
          subtitle="Incident volume over time"
          icon={<Layers size={18} className="text-danger" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={overview.trends.incidentsByDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIncidents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff4d4d" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ff4d4d" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#ff4d4d" fillOpacity={1} fill="url(#colorIncidents)" name="Incidents" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      {/* Severity Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Alert Severity Distribution"
          subtitle="All alerts by severity"
          icon={<AlertTriangle size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(overview.distributions.alertsBySeverity || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Severity"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(overview.distributions.alertsBySeverity || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Incident Status Distribution"
          subtitle="All incidents by status"
          icon={<Layers size={18} className="text-info" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(overview.distributions.incidentsByStatus || {}).map(([name, value]) => ({ name, value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(overview.distributions.incidentsByStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
};

const EventsTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Events" value={formatNumber(analytics?.total || 0)} icon={<Activity size={20} />} color="text-accent" />
        <MetricCard label="Event Types" value={Object.keys(analytics?.byType || {}).length} icon={<Layers size={20} />} color="text-info" />
        <MetricCard label="Top Source IPs" value={Object.keys(analytics?.bySourceIP || {}).length} icon={<GlobeIcon size={20} />} color="text-warning" />
        <MetricCard label="Affected Users" value={Object.keys(analytics?.byUser || {}).length} icon={<UsersIcon size={20} />} color="text-accent" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Events Over Time (Daily)"
          subtitle={`Event volume trend (${timeRange})`}
          icon={<Activity size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorEvents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00ffcc" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#00ffcc" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#00ffcc" fillOpacity={1} fill="url(#colorEvents)" name="Events" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Events by Hour"
          subtitle="Hourly distribution"
          icon={<ClockIcon size={18} className="text-info" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.byHour || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="hour" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={50} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#00ffcc" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Events by Type"
          subtitle="Top event categories"
          icon={<Layers size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={(analytics?.byType || []).slice(0, 10).map(t => ({ name: t.type.replace(/_/g, ' '), value: t.count }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Type"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {(analytics?.byType || []).slice(0, 10).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Top Source IPs"
          subtitle="Most active source IPs"
          icon={<GlobeIcon size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(analytics?.bySourceIP || []).slice(0, 10)} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="ip" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#ffaa00" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
};

const AlertsTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Alerts" value={formatNumber(analytics?.total || 0)} icon={<AlertTriangle size={20} />} color="text-warning" />
        <MetricCard label="Acknowledged" value={formatNumber(analytics?.acknowledged || 0)} icon={<CheckCircle2 size={20} />} color="text-success" />
        <MetricCard label="Resolved" value={formatNumber(analytics?.resolved || 0)} icon={<ShieldCheck size={20} />} color="text-success" />
        <MetricCard label="Dismissed" value={formatNumber(analytics?.dismissed || 0)} icon={<XIcon size={20} />} color="text-textMuted" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Alerts Trend (Daily)"
          subtitle={`Alert volume over time (${timeRange})`}
          icon={<Activity size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorAlerts2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ffaa00" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ffaa00" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#ffaa00" fillOpacity={1} fill="url(#colorAlerts2)" name="Alerts" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Alert Severity Distribution"
          subtitle="All alerts by severity"
          icon={<AlertTriangle size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.bySeverity || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Severity"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.bySeverity || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Alerts by Type"
          subtitle="Top alert categories"
          icon={<Layers size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(analytics?.byType || []).slice(0, 10)} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="type" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#ffaa00" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Alert Status Distribution"
          subtitle="All alerts by status"
          icon={<ShieldCheck size={18} className="text-success" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byStatus || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Top Alert Sources"
          subtitle="Most active source IPs"
          icon={<GlobeIcon size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(analytics?.bySource || []).slice(0, 10)} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="source" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#ffaa00" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Alert Metrics</h3>
          <div className="space-y-2">
            <MetricRow label="Avg Ack Time" value={`${analytics?.avgAckTimeMinutes?.toFixed(1) || 0}m`} />
            <MetricRow label="Avg Resolve Time" value={`${analytics?.avgResolveTimeMinutes?.toFixed(1) || 0}m`} />
            <MetricRow label="Ack Rate" value={`${analytics?.total > 0 ? ((analytics.acknowledged / analytics.total) * 100).toFixed(1) : 0}%`} />
            <MetricRow label="Resolution Rate" value={`${analytics?.total > 0 ? ((analytics.resolved / analytics.total) * 100).toFixed(1) : 0}%`} />
          </div>
        </div>
      </div>
    </div>
  );
};

const IncidentsTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Incidents" value={formatNumber(analytics?.total || 0)} icon={<Layers size={20} />} color="text-accent" />
        <MetricCard label="Active" value={formatNumber((analytics?.byStatus?.OPEN || 0) + (analytics?.byStatus?.IN_PROGRESS || 0) + (analytics?.byStatus?.INVESTIGATING || 0))} icon={<Activity size={20} />} color="text-danger" />
        <MetricCard label="Resolved" value={formatNumber(analytics?.byStatus?.RESOLVED || 0)} icon={<ShieldCheck size={20} />} color="text-success" />
        <MetricCard label="Closed" value={formatNumber(analytics?.byStatus?.CLOSED || 0)} icon={<CheckCircle2 size={20} />} color="text-success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Incidents Trend (Daily)"
          subtitle={`Incident volume over time (${timeRange})`}
          icon={<Layers size={18} className="text-danger" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIncidents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff4d4d" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ff4d4d" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#ff4d4d" fillOpacity={1} fill="url(#colorIncidents)" name="Incidents" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Incident Severity Distribution"
          subtitle="All incidents by severity"
          icon={<AlertTriangle size={18} className="text-danger" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.bySeverity || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Severity"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.bySeverity || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry[0].toLowerCase()] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Incident Status Distribution"
          subtitle="All incidents by status"
          icon={<ShieldCheck size={18} className="text-success" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byStatus || {}).map(([name, value]) => ({ name, value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Incidents by Week"
          subtitle="Weekly trend"
          icon={<Calendar size={18} className="text-info" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.byWeek || []} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="week" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" fill="#ff4d4d" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Top Incident Assignees"
          subtitle="Analyst workload"
          icon={<UserIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(analytics?.byAssignee || []).slice(0, 10)} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="assignee" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#ff4d4d" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Incident Metrics</h3>
          <div className="space-y-2">
            <MetricRow label="Avg Resolution Time" value={`${analytics?.avgResolutionTimeHours?.toFixed(1) || 0}h`} />
            <MetricRow label="MTTR" value={`${analytics?.mttrHours?.toFixed(1) || 0}h`} />
            <MetricRow label="Reopened" value={formatNumber(analytics?.reopened || 0)} />
            <MetricRow label="Resolution Rate" value={`${analytics?.total > 0 ? ((analytics.byStatus?.RESOLVED / analytics.total) * 100).toFixed(1) : 0}%`} />
          </div>
        </div>
      </div>
    </div>
  );
};

const ThreatIntelTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Indicators" value={formatNumber(analytics?.total || 0)} icon={<Target size={20} />} color="text-accent" />
        <MetricCard label="Critical" value={formatNumber(analytics?.bySeverity?.critical || 0)} icon={<ShieldAlert size={20} />} color="text-danger" />
        <MetricCard label="High" value={formatNumber(analytics?.bySeverity?.high || 0)} icon={<AlertTriangle size={20} />} color="text-high" />
        <MetricCard label="Enriched" value={formatNumber(analytics?.enrichmentStats?.enriched || 0)} icon={<ZapIcon size={20} />} color="text-info" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Indicators by Type"
          subtitle={`Indicator categorization (${timeRange})`}
          icon={<Target size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byType || {}).map(([name, value]) => ({ name: name.replace(/_/g, ' '), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Type"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byType || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Indicators by Source"
          subtitle="Intelligence feed sources"
          icon={<GlobeIcon size={18} className="text-info" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.bySource || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="source" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#00ffcc" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Indicators by Category"
          subtitle="Threat categories"
          icon={<TagIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byCategory || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Category"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byCategory || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Confidence Distribution"
          subtitle="Indicator confidence levels"
          icon={<Gauge size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={Object.entries(analytics?.byConfidence || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="name" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={80} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20} fill="#ffaa00" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Enrichment Statistics"
          subtitle="Threat intelligence enrichment"
          icon={<ZapIcon size={18} className="text-blue-400" />}
          height="h-[300px]"
        >
          <div className="h-full flex flex-col justify-center space-y-4">
            <div className="flex items-center justify-between p-3 bg-black/30 border border-white/5 rounded-lg">
              <span className="text-sm text-textMuted">Enriched Indicators</span>
              <span className="font-mono text-lg text-success">{analytics?.enrichmentStats?.enriched || 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-black/30 border border-white/5 rounded-lg">
              <span className="text-sm text-textMuted">Not Enriched</span>
              <span className="font-mono text-lg text-warning">{analytics?.enrichmentStats?.notEnriched || 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-black/30 border border-white/5 rounded-lg">
              <span className="text-sm text-textMuted">Avg Threat Score</span>
              <span className="font-mono text-lg text-accent">{analytics?.enrichmentStats?.avgThreatScore?.toFixed(1) || 0}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-black/30 border border-white/5 rounded-lg">
              <span className="text-sm text-textMuted">False Positives</span>
              <span className="font-mono text-lg text-textMuted">{analytics?.falsePositives || 0}</span>
            </div>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Indicators Trend (Daily)"
          subtitle="New indicators over time"
          icon={<Target size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorTI" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ff6b35" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#ff6b35" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#ff6b35" fillOpacity={1} fill="url(#colorTI)" name="Indicators" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
};

const DevicesTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Devices" value={formatNumber(analytics?.total || 0)} icon={<ServerIcon size={20} />} color="text-accent" />
        <MetricCard label="Online" value={formatNumber(analytics?.byStatus?.online || 0)} icon={<WifiIcon size={20} />} color="text-success" />
        <MetricCard label="Offline" value={formatNumber(analytics?.byStatus?.offline || 0)} icon={<WifiIcon size={20} />} color="text-danger" />
        <MetricCard label="High Risk" value={formatNumber(analytics?.highRisk || 0)} icon={<ShieldAlert size={20} />} color="text-danger" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Devices by Status"
          subtitle={`Device status distribution (${timeRange})`}
          icon={<ServerIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byStatus || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Devices by Health"
          subtitle="Device health status"
          icon={<ShieldIcon size={18} className="text-success" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byHealthStatus || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Health"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byHealthStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Devices by Type"
          subtitle="Device categorization"
          icon={<ServerIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byType || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Type"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byType || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Devices by OS"
          subtitle="Operating system distribution"
          icon={<Terminal size={18} className="text-info" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.byOS || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="os" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={120} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#00ffcc" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Devices by Risk Level"
          subtitle="Risk distribution"
          icon={<ShieldAlert size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={Object.entries(analytics?.byRiskLevel || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="name" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={80} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={20} fill="#ffaa00" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Device Metrics</h3>
          <div className="space-y-2">
            <MetricRow label="Total Devices" value={formatNumber(analytics?.total || 0)} />
            <MetricRow label="Online" value={formatNumber(analytics?.byStatus?.online || 0)} />
            <MetricRow label="Offline" value={formatNumber(analytics?.byStatus?.offline || 0)} />
            <MetricRow label="Degraded" value={formatNumber(analytics?.byStatus?.degraded || 0)} />
            <MetricRow label="High Risk" value={formatNumber(analytics?.highRisk || 0)} />
            <MetricRow label="With Alerts" value={formatNumber(analytics?.withAlerts || 0)} />
            <MetricRow label="With Incidents" value={formatNumber(analytics?.withIncidents || 0)} />
          </div>
        </div>
      </div>
    </div>
  );
};

const ScansTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Scans" value={formatNumber(analytics?.total || 0)} icon={<ZapIcon size={20} />} color="text-accent" />
        <MetricCard label="Completed" value={formatNumber(analytics?.completed || 0)} icon={<CheckCircle2 size={20} />} color="text-success" />
        <MetricCard label="Failed" value={formatNumber(analytics?.failed || 0)} icon={<XIcon size={20} />} color="text-danger" />
        <MetricCard label="Success Rate" value={`${analytics?.successRate?.toFixed(1) || 0}%`} icon={<ShieldCheck size={20} />} color="text-success" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Scans Trend (Daily)"
          subtitle={`Scan volume over time (${timeRange})`}
          icon={<ZapIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorScans" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00ffcc" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#00ffcc" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#00ffcc" fillOpacity={1} fill="url(#colorScans)" name="Scans" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Scans by Status"
          subtitle="Scan execution status"
          icon={<ShieldCheck size={18} className="text-success" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byStatus || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Scans by Type"
          subtitle="Scan type distribution"
          icon={<ZapIcon size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.byType || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="type" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={100} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#00ffcc" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Findings by Severity"
          subtitle="All findings by severity"
          icon={<ShieldAlert size={18} className="text-warning" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.findingsBySeverity || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Severity"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.findingsBySeverity || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Findings by Type"
          subtitle="Finding categorization"
          icon={<Target size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.findingsByType || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="type" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={150} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#ff6b35" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Scan Metrics</h3>
          <div className="space-y-2">
            <MetricRow label="Avg Duration" value={`${Math.round((analytics?.avgDurationMs || 0) / 1000)}s`} />
            <MetricRow label="Success Rate" value={`${analytics?.successRate?.toFixed(1) || 0}%`} />
            <MetricRow label="Completed" value={formatNumber(analytics?.completed || 0)} />
            <MetricRow label="Failed" value={formatNumber(analytics?.failed || 0)} />
            <MetricRow label="Total Findings" value={formatNumber(analytics?.findingsBySeverity ? Object.values(analytics.findingsBySeverity).reduce((a, b) => a + b, 0) : 0)} />
          </div>
        </div>
      </div>
    </div>
  );
};

const ResponseTab = ({ analytics, loading, timeRange }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Requests" value={formatNumber(analytics?.totalRequests || 0)} icon={<Shield size={20} />} color="text-accent" />
        <MetricCard label="Approved" value={formatNumber(analytics?.approved || 0)} icon={<CheckCircle2 size={20} />} color="text-success" />
        <MetricCard label="Executed" value={formatNumber(analytics?.executed || 0)} icon={<PlayCircle size={20} />} color="text-info" />
        <MetricCard label="Dry Run" value={formatNumber(analytics?.dryRun || 0)} icon={<ShieldAlert size={20} />} color="text-warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Response Requests Trend (Daily)"
          subtitle={`Request volume over time (${timeRange})`}
          icon={<Shield size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics?.byDay || []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorResponse" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00ffcc" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#00ffcc" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="day" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" stroke="#00ffcc" fillOpacity={1} fill="url(#colorResponse)" name="Requests" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Request Status Distribution"
          subtitle="All requests by status"
          icon={<ShieldCheck size={18} className="text-success" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byStatus || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byStatus || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Response Actions"
          subtitle="Types of response actions"
          icon={<Shield size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics?.byAction || []} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="action" type="category" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} width={150} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={20} fill="#00ffcc" />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Target Types"
          subtitle="Response target types"
          icon={<Target size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.byTargetType || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Target Type"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.byTargetType || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Playbook Executions"
          subtitle="Automation playbook status"
          icon={<Layers size={18} className="text-accent" />}
          height="h-[300px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={Object.entries(analytics?.playbookExecutions || {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                cx="50%" cy="50%" innerRadius={60} outerRadius={100}
                paddingAngle={2} dataKey="value" name="Status"
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
              >
                {Object.entries(analytics?.playbookExecutions || {}).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry[0]] || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Response Metrics</h3>
          <div className="space-y-2">
            <MetricRow label="Total Requests" value={formatNumber(analytics?.totalRequests || 0)} />
            <MetricRow label="Approved" value={formatNumber(analytics?.approved || 0)} />
            <MetricRow label="Rejected" value={formatNumber(analytics?.rejected || 0)} />
            <MetricRow label="Executed" value={formatNumber(analytics?.executed || 0)} />
            <MetricRow label="Dry Run" value={formatNumber(analytics?.dryRun || 0)} />
            <MetricRow label="Live" value={formatNumber(analytics?.live || 0)} />
          </div>
        </div>
      </div>
    </div>
  );
};

const RiskTab = ({ riskSummary, comparison, loading }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MetricCard label="Total Users" value={formatNumber(riskSummary?.totalUsers || 0)} icon={<UsersIcon size={20} />} color="text-accent" />
        <MetricCard label="High Risk Users" value={formatNumber(riskSummary?.highRiskUsers || 0)} icon={<ShieldAlert size={20} />} color="text-danger" />
        <MetricCard label="Avg Risk Score" value={`${riskSummary?.avgRiskScore?.toFixed(1) || 0}%`} icon={<Gauge size={20} />} color="text-warning" />
        <MetricCard label="Risk Trend" value={comparison?.comparison?.avgRiskScore?.percentChange ? `${comparison.comparison.avgRiskScore.percentChange}%` : 'N/A'} icon={<TrendingUp size={20} />} color="text-accent" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="User Risk Scores"
          subtitle="Top 50 users by risk score"
          icon={<Target size={18} className="text-warning" />}
          height="h-[400px]"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={(riskSummary?.userRisks || []).slice(0, 20)} layout="vertical" margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
              <XAxis type="number" stroke="#8b949e" fontSize={12} tickLine={false} axisLine={false} hide />
              <YAxis dataKey="user" type="category" stroke="#8b949e" fontSize={11} tickLine={false} axisLine={false} width={180} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
              <Bar dataKey="riskScore" radius={[0, 4, 4, 0]} barSize={20}>
                {(riskSummary?.userRisks || []).slice(0, 20).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.riskScore >= 70 ? '#ff4d4d' : entry.riskScore >= 50 ? '#ffaa00' : '#00ffcc'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <div className="bg-black/30 border border-white/5 rounded-lg p-4">
          <h3 className="font-semibold text-white mb-3">Risk Summary</h3>
          <div className="space-y-2">
            <MetricRow label="Total Users Analyzed" value={formatNumber(riskSummary?.totalUsers || 0)} />
            <MetricRow label="High Risk Users (≥70)" value={formatNumber(riskSummary?.highRiskUsers || 0)} />
            <MetricRow label="Average Risk Score" value={`${riskSummary?.avgRiskScore?.toFixed(1) || 0}%`} />
            <MetricRow label="Risk Score Trend" value={comparison?.comparison?.avgRiskScore?.percentChange ? `${comparison.comparison.avgRiskScore.percentChange > 0 ? '+' : ''}${comparison.comparison.avgRiskScore.percentChange}%` : 'N/A'} />
          </div>
        </div>
      </div>

      {comparison && (
        <Card variant="outlined" className="bg-blue-900/20 border-blue-500/30">
          <CardContent className="p-4">
            <h3 className="font-semibold text-blue-400 mb-2">Risk Trend Comparison</h3>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <MetricCard label="Avg Risk Score" value={`${comparison.comparison.avgRiskScore?.current || 0}%`} icon={<Gauge size={18} />} color="text-warning" />
              <MetricCard label="Change" value={`${comparison.comparison.avgRiskScore.percentChange > 0 ? '+' : ''}${comparison.comparison.avgRiskScore.percentChange}%`} icon={<TrendingUp size={18} />} color={comparison.comparison.avgRiskScore.percentChange > 0 ? 'text-danger' : 'text-success'} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

const TopMetricsTab = ({ metrics, loading }) => {
  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 size={32} className="animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MetricSection title="Top Alert Types" data={metrics?.topAlertTypes || []} keyField="type" valueField="count" />
        <MetricSection title="Top Alert Sources" data={metrics?.topAlertSources || []} keyField="source" valueField="count" />
        <MetricSection title="Top Incident Users" data={metrics?.topIncidentUsers || []} keyField="user" valueField="count" />
        <MetricSection title="Top Incident Assignees" data={metrics?.topIncidentAssignees || []} keyField="assignee" valueField="count" />
        <MetricSection title="Top Threat Sources" data={metrics?.topThreatSources || []} keyField="source" valueField="count" />
        <MetricSection title="Top Threat Types" data={metrics?.topThreatTypes || []} keyField="type" valueField="count" />
        <MetricSection title="Top Device OS" data={metrics?.topDeviceOS || []} keyField="os" valueField="count" />
        <MetricSection title="Top Device Types" data={metrics?.topDeviceTypes || []} keyField="type" valueField="count" />
        <MetricSection title="Top Scan Types" data={metrics?.topScanTypes || []} keyField="type" valueField="count" />
        <MetricSection title="Top Finding Types" data={metrics?.topFindingTypes || []} keyField="type" valueField="count" />
      </div>
    </div>
  );
};

const MetricSection = ({ title, data, keyField, valueField }) => (
  <Card variant="outlined">
    <CardHeader>
      <CardTitle className="text-sm">{title}</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="space-y-2">
        {data.slice(0, 10).map((item, index) => (
          <div key={index} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
            <span className="text-sm text-white truncate max-w-[200px]">{item[keyField]}</span>
            <Badge variant="medium" size="xs" dot>{item[valueField]}</Badge>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
);

const MetricCard = ({ label, value, icon, color }) => (
  <div className="bg-black/30 border border-white/5 rounded-lg p-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <span className={color}>{icon}</span>
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted">{label}</span>
      </div>
    </div>
    <div className="mt-2 font-mono text-lg font-bold text-white">{value}</div>
  </div>
);

const KPIMetric = ({ label, value, icon }) => (
  <div className="bg-black/30 border border-white/5 rounded-lg p-3">
    <div className="flex items-center justify-between mb-1">
      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted">{label}</span>
      <span className="text-accent">{icon}</span>
    </div>
    <div className="font-mono text-lg font-bold text-white">{value}</div>
  </div>
);

const MetricRow = ({ label, value }) => (
  <div className="flex items-center justify-between py-1">
    <span className="text-sm text-textMuted">{label}</span>
    <span className="font-mono text-sm font-bold text-white">{value}</span>
  </div>
);

export default AnalyticsPage;