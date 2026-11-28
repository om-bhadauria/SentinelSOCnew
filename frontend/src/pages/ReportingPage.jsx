import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, Filter, X, ChevronDown, ChevronRight, ChevronLeft,
  AlertTriangle, ShieldCheck, Clock, User, Server, Download,
  RefreshCw, Loader2, FileText, Link2, Eye, ExternalLink,
  Trash2, Edit, Flag, ArrowLeft, ArrowRight, Layers, Target,
  Network, Zap, Calendar, Tag, Globe, Shield, Activity,
  Plus, Minus, Check, X as XIcon, Star, BookOpen,
  Terminal, Hash, Key, BarChart2, PieChart, TrendingUp,
  TrendingDown, BarChart3, LineChart,
  Database, Server as ServerIcon, Wifi, Cpu, HardDrive,
  Users, Zap as ZapIcon, Lock, Unlock, ShieldAlert,
  LayoutDashboard, Settings, History, Brain, Monitor,
  Copy, PlayCircle, Eye as EyeIcon, Clock as ClockIcon,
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
import { useSocket } from '../hooks/useSocket';
import { analyticsApi } from '../lib/analyticsApi';
import { useExecutiveOverview, useAnalyticsExport } from '../hooks/useAnalytics';

const REPORT_TYPES = [
  { value: 'executive', label: 'Executive SOC Summary', icon: LayoutDashboard, description: 'High-level overview for leadership' },
  { value: 'alerts', label: 'Alert Analysis Report', icon: AlertTriangle, description: 'Detailed alert analytics and trends' },
  { value: 'incidents', label: 'Incident Management Report', icon: Layers, description: 'Incident lifecycle and resolution metrics' },
  { value: 'threat_intel', label: 'Threat Intelligence Report', icon: Target, description: 'Indicator analysis and enrichment status' },
  { value: 'devices', label: 'Device Security Report', icon: ServerIcon, description: 'Device health, risk, and coverage' },
  { value: 'scans', label: 'Scan Performance Report', icon: ZapIcon, description: 'Scan execution and findings analysis' },
  { value: 'investigation', label: 'Investigation & Response Report', icon: Shield, description: 'Playbook execution and response actions' },
];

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

const ReportingPage = () => {
  useNavigate();
  const { connected, reconnecting, connectionError } = useSocket();

  const [timeRange, setTimeRange] = useState('24h');
  const [selectedReport, setSelectedReport] = useState('executive');
  const [reportFilters, setReportFilters] = useState({ severity: '', status: '', category: '' });
  const [reportSections, setReportSections] = useState({});
  const [generatedReport, setGeneratedReport] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [reportHistory, setReportHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('generate');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTotalRecords, setHistoryTotalRecords] = useState(0);

  const { overview, loading: overviewLoading, refetch: refetchOverview } = useExecutiveOverview({ range: timeRange });
  const { exporting, downloadCSV, downloadReport } = useAnalyticsExport();

  const loadReportHistory = useCallback(async (page = 1) => {
    try {
      const response = await analyticsApi.get('/analytics/report-history', { params: { page, limit: 20 } });
      if (response.success && response.data) {
        setReportHistory(response.data.data || []);
        setHistoryTotalPages(response.data.pagination?.totalPages || 1);
        setHistoryTotalRecords(response.data.pagination?.total || 0);
        setHistoryPage(response.data.pagination?.page || 1);
      }
    } catch (err) {
      console.error('Failed to load report history:', err);
    }
  }, []);

  const generateReport = useCallback(async () => {
    setGenerating(true);
    try {
      const sections = Object.entries(reportSections)
        .filter(([, included]) => included !== false)
        .map(([label]) => label);
      const response = await analyticsApi.exportReport(selectedReport, { 
        range: timeRange, 
        format: 'json',
        filters: reportFilters,
        sections: sections.length > 0 ? sections : undefined
      });
      if (response.success) {
        setGeneratedReport(response.data);
        // Save to backend report history
        await analyticsApi.post('/analytics/report-history', {
          reportType: selectedReport,
          dateRange: timeRange,
          filters: reportFilters,
          sections: sections,
          format: 'json',
          reportData: response.data,
        });
        // Reload history from backend
        await loadReportHistory();
      }
    } catch (err) {
      console.error('Failed to generate report:', err);
    } finally {
      setGenerating(false);
    }
  }, [selectedReport, timeRange, reportFilters, reportSections, loadReportHistory]);

  useEffect(() => {
    loadReportHistory(historyPage);
  }, [loadReportHistory, historyPage]);

  const handleDownload = useCallback(async () => {
    if (!generatedReport) return;
    try {
      await downloadReport(selectedReport, { range: timeRange, format: 'pdf', filters: reportFilters });
    } catch (err) {
      console.error('Download failed:', err);
    }
  }, [selectedReport, timeRange, downloadReport, generatedReport, reportFilters]);

  const handleCSVExport = useCallback(async () => {
    try {
      await downloadCSV(selectedReport, { range: timeRange, filters: reportFilters });
    } catch (err) {
      console.error('CSV export failed:', err);
    }
  }, [selectedReport, timeRange, downloadCSV, reportFilters]);

  return (
    <div className="flex flex-col gap-6 h-full pb-8">
      {/* Page Header */}
      <section className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] border-accent/40 bg-accent/10 text-accent">
                <BookOpen size={14} />
                Reporting & Export
              </span>
              <ConnectionStatus connected={connected} reconnecting={reconnecting} connectionError={connectionError} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl">
              Analytics Reporting
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted">
              Generate executive summaries, detailed analytics reports, and export data in multiple formats.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KPICard
              icon={<BookOpen size={18} />}
              title="Report Types"
              value={REPORT_TYPES.length}
              trend="Available templates"
              trendDirection="neutral"
              variant="info"
              staggerDelay={0}
              loading={false}
            />
            <KPICard
              icon={<DownloadIcon size={18} />}
              title="Export Formats"
              value="CSV / PDF"
              trend="Multiple formats"
              trendDirection="neutral"
              variant="warning"
              staggerDelay={80}
              loading={false}
            />
            <KPICard
              icon={<RefreshCwIcon size={18} />}
              title="Time Ranges"
              value={TIME_RANGE_OPTIONS.length}
              trend="Preset & custom"
              trendDirection="neutral"
              variant="success"
              staggerDelay={160}
              loading={false}
            />
            <KPICard
              icon={<ZapIcon size={18} />}
              title="Auto Refresh"
              value="60s"
              trend="Real-time data"
              trendDirection="neutral"
              variant="info"
              staggerDelay={240}
              loading={false}
            />
          </div>
        </div>
      </section>

      {/* Controls */}
      <section aria-label="Report Controls">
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
                  className="max-w-xs lg:max-w-md"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Dropdown
                  placeholder="Report Type"
                  value={selectedReport}
                  items={REPORT_TYPES.map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setSelectedReport(value)}
                  searchable={false}
                />
                <Button variant="ghost" size="sm" leftIcon={<RefreshCwIcon size={14} />} onClick={() => refetchOverview()} disabled={overviewLoading}>
                  {overviewLoading ? <Loader2 size={14} className="animate-spin" /> : 'Refresh Data'}
                </Button>
                <Button variant="secondary" size="sm" leftIcon={<DownloadIcon size={14} />} onClick={handleCSVExport} disabled={!generatedReport || exporting}>
                  {exporting ? <Loader2 size={14} className="animate-spin" /> : 'Export CSV'}
                </Button>
                <Button variant="primary" size="sm" leftIcon={<DownloadIcon size={14} />} onClick={handleDownload} disabled={!generatedReport || exporting}>
                  {exporting ? <Loader2 size={14} className="animate-spin" /> : 'Export PDF'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Tabs */}
      <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="enclosed" className="border-b border-border-subtle">
        <TabList>
          <Tab value="generate">Generate Report</Tab>
          <Tab value="preview">Preview</Tab>
          <Tab value="history">History</Tab>
          <Tab value="scheduled">Scheduled</Tab>
        </TabList>

        <div className="flex-1 overflow-hidden">
          <TabPanel value="generate" className="p-4 space-y-4 animate-fade-in">
            <GenerateTab 
              selectedReport={selectedReport} 
              setSelectedReport={setSelectedReport}
              timeRange={timeRange}
              setTimeRange={setTimeRange}
              overview={overview}
              overviewLoading={overviewLoading}
              generating={generating}
              onGenerate={generateReport}
              reportFilters={reportFilters}
              setReportFilters={setReportFilters}
              reportSections={reportSections}
              setReportSections={setReportSections}
            />
          </TabPanel>

          <TabPanel value="preview" className="p-4 animate-fade-in">
            <PreviewTab 
              generatedReport={generatedReport}
              selectedReport={selectedReport}
              overview={overview}
            />
          </TabPanel>

          <TabPanel value="history" className="p-4 animate-fade-in">
            <HistoryTab 
              reportHistory={reportHistory} 
              onDownloadReport={handleDownload}
              loadingHistory={generating}
              currentPage={historyPage}
              totalPages={historyTotalPages}
              totalRecords={historyTotalRecords}
              onPageChange={setHistoryPage}
            />
          </TabPanel>

          <TabPanel value="scheduled" className="p-4 animate-fade-in">
            <ScheduledTab />
          </TabPanel>
        </div>
      </Tabs>
    </div>
  );
};

const GenerateTab = ({ 
  selectedReport, 
  timeRange, 
  setTimeRange, 
  overviewLoading, 
  generating, 
  onGenerate,
  reportFilters,
  setReportFilters,
  reportSections,
  setReportSections
}) => {
  const reportType = REPORT_TYPES.find(t => t.value === selectedReport);

  const handleSectionChange = (sectionLabel) => {
    setReportSections(prev => ({ ...prev, [sectionLabel]: !prev[sectionLabel] }));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {reportType?.icon && <reportType.icon size={20} className="text-accent" />}
                {reportType?.label}
              </CardTitle>
              <CardDescription>{reportType?.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Time Range</label>
                <Dropdown
                  placeholder="Select time range"
                  value={timeRange}
                  items={TIME_RANGE_OPTIONS.map(t => ({ value: t.value, label: t.label }))}
                  onChange={(value) => setTimeRange(value)}
                  searchable={false}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-textMuted mb-2">Include Sections</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {REPORT_SECTIONS[selectedReport]?.map((section, index) => (
                    <label key={index} className="flex items-center gap-2 p-3 bg-black/30 border border-white/5 rounded-lg cursor-pointer hover:bg-white/5 transition-colors">
                      <input 
                        type="checkbox" 
                        checked={reportSections[section.label] !== false} 
                        onChange={() => handleSectionChange(section.label)}
                        className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent" 
                      />
                      <span className="text-sm text-white">{section.label}</span>
                      <span className="text-xs text-textMuted ml-auto">{section.description}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-border-subtle pt-4">
                <Button 
                  variant="primary" 
                  size="lg" 
                  className="w-full" 
                  leftIcon={<BookOpen size={16} />} 
                  onClick={onGenerate} 
                  disabled={generating || overviewLoading}
                >
                  {generating ? <Loader2 size={16} className="animate-spin mr-2" /> : 'Generate Report'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings size={20} className="text-accent" />
                Report Filters
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Dropdown
                placeholder="Severity Filter"
                value={reportFilters.severity}
                items={[
                  { value: 'critical', label: 'Critical' },
                  { value: 'high', label: 'High' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'low', label: 'Low' },
                ].map(t => ({ value: t.value, label: t.label }))}
                onChange={(value) => setReportFilters(prev => ({ ...prev, severity: value }))}
                searchable={false}
              />
              <Dropdown
                placeholder="Status Filter"
                value={reportFilters.status}
                items={[
                  { value: 'OPEN', label: 'Open' },
                  { value: 'IN_PROGRESS', label: 'In Progress' },
                  { value: 'RESOLVED', label: 'Resolved' },
                  { value: 'CLOSED', label: 'Closed' },
                ].map(t => ({ value: t.value, label: t.label }))}
                onChange={(value) => setReportFilters(prev => ({ ...prev, status: value }))}
                searchable={false}
              />
              <Dropdown
                placeholder="Category Filter"
                value={reportFilters.category}
                items={[
                  { value: 'phishing', label: 'Phishing' },
                  { value: 'malware', label: 'Malware' },
                  { value: 'botnet', label: 'Botnet' },
                  { value: 'c2', label: 'C2 Infrastructure' },
                  { value: 'exploit', label: 'Exploit' },
                  { value: 'suspicious', label: 'Suspicious' },
                ].map(t => ({ value: t.value, label: t.label }))}
                onChange={(value) => setReportFilters(prev => ({ ...prev, category: value }))}
                searchable={false}
              />
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DownloadIcon size={20} className="text-warning" />
                Export Options
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Button variant="secondary" size="lg" className="w-full" leftIcon={<FileText size={16} />}>
                  Export CSV
                </Button>
                <Button variant="primary" size="lg" className="w-full" leftIcon={<DownloadIcon size={16} />}>
                  Export PDF Report
                </Button>
              </div>
              <p className="text-xs text-textMuted text-center">
                Exports use current time range and selected filters
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

const PreviewTab = ({ generatedReport, selectedReport, timeRange, overview }) => {
  if (!generatedReport && !overview) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] text-textMuted gap-4">
        <FileText size={64} className="text-textMuted/30" />
        <h3 className="text-lg font-semibold text-white">No Report Generated</h3>
        <p className="text-sm">Generate a report from the Generate tab to preview it here</p>
      </div>
    );
  }

  const report = generatedReport || overview;
  const reportType = REPORT_TYPES.find(t => t.value === selectedReport);

  return (
    <div className="space-y-6">
      <Card variant="outlined">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {reportType?.icon && <reportType.icon size={24} className="text-accent" />}
              <div>
                <h3 className="font-semibold text-white">{reportType?.label}</h3>
                <p className="text-xs text-textMuted">Generated: {formatTimestamp(report.generatedAt)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="info" size="sm" dot>Time Range: {timeRange}</Badge>
              <Badge variant="medium" size="sm">JSON Preview</Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="max-h-[500px] overflow-auto font-mono text-xs bg-black/30 border border-white/5 rounded-lg p-4">
            <pre className="text-gray-300">{JSON.stringify(report, null, 2)}</pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const HistoryTab = ({ reportHistory, onDownloadReport, loadingHistory, currentPage, totalPages, totalRecords, onPageChange }) => {
  const [viewingReport, setViewingReport] = useState(null);

  if (reportHistory.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] text-textMuted gap-4">
        <History size={64} className="text-textMuted/30" />
        <h3 className="text-lg font-semibold text-white">No Report History</h3>
        <p className="text-sm">Generated reports will appear here</p>
      </div>
    );
  }

  const handleView = async (report) => {
    try {
      const response = await analyticsApi.get(`/analytics/report-history/${report.id}`);
      if (response.success && response.data) {
        setViewingReport(response.data);
      }
    } catch (err) {
      console.error('Failed to load report:', err);
    }
  };

  const handleDownload = async (report) => {
    try {
      await onDownloadReport(report.report_type, { range: report.date_range, format: 'pdf' });
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  return (
    <Card variant="outlined">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History size={20} className="text-accent" />
          Report History
        </CardTitle>
      </CardHeader>
      <CardContent>
        {viewingReport && (
          <div className="mb-4 p-4 bg-black/30 border border-white/5 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-white">Report Preview</h4>
              <Button variant="ghost" size="icon" onClick={() => setViewingReport(null)} leftIcon={<X size={14} />} />
            </div>
            <div className="max-h-[400px] overflow-auto font-mono text-xs bg-black/50 border border-white/10 rounded-lg p-4">
              <pre className="text-gray-300">{JSON.stringify(viewingReport.report_data || viewingReport, null, 2)}</pre>
            </div>
          </div>
        )}
        <Table density="comfortable" striped>
          <TableHeader>
            <TableRow>
              <TableHead align="left">Report Type</TableHead>
              <TableHead align="left" className="w-40">Time Range</TableHead>
              <TableHead align="left" className="w-40">Generated</TableHead>
              <TableHead align="left" className="w-36">Format</TableHead>
              <TableHead align="right" className="w-48">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reportHistory.map((report) => (
              <TableRow key={report.id}>
                <TableCell align="left">
                  <Badge variant="medium" size="xs">{report.report_type || report.type}</Badge>
                </TableCell>
                <TableCell align="left" className="font-mono text-xs text-textMuted">{report.date_range || report.timeRange}</TableCell>
                <TableCell align="left" className="font-mono text-xs text-textMuted">{formatRelativeTime(report.generated_at || report.generatedAt)}</TableCell>
                <TableCell align="left" className="font-mono text-xs text-textMuted">{report.format || 'json'}</TableCell>
                <TableCell align="right">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    leftIcon={<EyeIcon size={14} />}
                    onClick={() => handleView(report)}
                    disabled={loadingHistory}
                  >
                    {loadingHistory && <Loader2 size={14} className="animate-spin" />}
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    leftIcon={<DownloadIcon size={14} />}
                    onClick={() => handleDownload(report)}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-textMuted">
              Showing {((currentPage - 1) * 20) + 1} to {Math.min(currentPage * 20, totalRecords)} of {totalRecords} reports
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<ChevronLeft size={14} />}
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage <= 1}
              >
                Previous
              </Button>
              <span className="px-3 text-sm font-mono text-white">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="ghost"
                size="sm"
                rightIcon={<ChevronRight size={14} />}
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const ScheduledTab = () => (
  <Card variant="outlined">
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <Calendar size={20} className="text-accent" />
        Scheduled Reports
      </CardTitle>
      <CardDescription>Automated report generation and delivery (requires scheduling infrastructure)</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-4 mb-6">
        <div className="flex items-center gap-3">
          <AlertTriangle size={24} className="text-yellow-400" />
          <div>
            <p className="font-semibold text-yellow-300">Scheduling Not Available</p>
            <p className="text-sm text-yellow-400">Automated scheduling requires Redis or cron infrastructure which is currently disabled (USE_REDIS=false). Reports can be generated manually.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {SCHEDULED_REPORT_TEMPLATES.map((template, index) => (
          <Card key={index} variant="outlined" className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClockIcon size={20} className="text-accent" />
                {template.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-textMuted">{template.description}</p>
              <div className="flex flex-wrap gap-2">
                {template.frequencies.map(freq => (
                  <Badge key={freq} variant="medium" size="xs" dot>{freq}</Badge>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
                <Badge variant="medium" size="xs" dot className="text-warning">Manual Only</Badge>
                <Button variant="ghost" size="sm">Configure</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </CardContent>
  </Card>
);

const REPORT_SECTIONS = {
  executive: [
    { label: 'Executive Summary', description: 'High-level KPIs and posture' },
    { label: 'Security Events', description: 'Event volume and trends' },
    { label: 'Alert Analytics', description: 'Alert volume, severity, resolution' },
    { label: 'Incident Management', description: 'Incident lifecycle and resolution' },
    { label: 'Threat Intelligence', description: 'Indicator analysis and enrichment' },
    { label: 'Device Security', description: 'Device health, risk, coverage' },
    { label: 'Scan Analytics', description: 'Scan performance and findings' },
    { label: 'Response & Investigation', description: 'Playbook execution and response' },
  ],
  alerts: [
    { label: 'Alert Overview', description: 'Total, acknowledged, resolved, dismissed' },
    { label: 'Severity Distribution', description: 'Alerts by severity level' },
    { label: 'Alert Trends', description: 'Daily/hourly alert volume' },
    { label: 'Top Sources', description: 'Most active alert sources' },
    { label: 'Alert Types', description: 'Alert categorization' },
    { label: 'Resolution Metrics', description: 'MTTA, MTTR, rates' },
  ],
  incidents: [
    { label: 'Incident Overview', description: 'Total, active, resolved, closed' },
    { label: 'Severity Distribution', description: 'Incidents by severity' },
    { label: 'Status Distribution', description: 'Incident lifecycle status' },
    { label: 'Resolution Metrics', description: 'MTTR, avg resolution time' },
    { label: 'Assignee Workload', description: 'Analyst assignment distribution' },
    { label: 'Trends', description: 'Daily/weekly incident trends' },
  ],
  threat_intel: [
    { label: 'Indicator Overview', description: 'Total, by type, severity, source' },
    { label: 'Enrichment Status', description: 'Enrichment coverage and scores' },
    { label: 'Source Analysis', description: 'Feed contribution and quality' },
    { label: 'Category Analysis', description: 'Threat category distribution' },
    { label: 'Confidence Levels', description: 'Indicator confidence distribution' },
    { label: 'Trends', description: 'Daily indicator ingestion' },
  ],
  devices: [
    { label: 'Device Inventory', description: 'Total, by status, health, type' },
    { label: 'Risk Distribution', description: 'Risk score distribution' },
    { label: 'OS Distribution', description: 'Operating system breakdown' },
    { label: 'Device Trends', description: 'Registration and status trends' },
    { label: 'Risk Details', description: 'High-risk device details' },
  ],
  scans: [
    { label: 'Scan Overview', description: 'Total, completed, failed, success rate' },
    { label: 'Scan Types', description: 'Scan type distribution' },
    { label: 'Findings Analysis', description: 'Findings by severity and type' },
    { label: 'Performance Metrics', description: 'Duration, success rate' },
    { label: 'Top Devices', description: 'Most scanned devices' },
    { label: 'Findings Details', description: 'Finding type and severity breakdown' },
  ],
  investigation: [
    { label: 'Response Overview', description: 'Requests, approved, executed' },
    { label: 'Action Types', description: 'Response action distribution' },
    { label: 'Target Types', description: 'Target type distribution' },
    { label: 'Playbook Executions', description: 'Playbook status and steps' },
    { label: 'Approval Metrics', description: 'Approval/rejection rates' },
    { label: 'Simulation Results', description: 'Dry-run vs live execution' },
  ],
};

const SCHEDULED_REPORT_TEMPLATES = [
  {
    name: 'Daily Executive Summary',
    description: 'Executive KPIs, critical alerts, active incidents, threat intel summary',
    frequencies: ['Daily 06:00', 'Weekdays Only'],
  },
  {
    name: 'Weekly Threat Intelligence Digest',
    description: 'New indicators, source analysis, enrichment status, trend analysis',
    frequencies: ['Weekly Monday 08:00'],
  },
  {
    name: 'Monthly Incident Review',
    description: 'Incident trends, resolution metrics, analyst workload, lessons learned',
    frequencies: ['Monthly 1st 09:00'],
  },
  {
    name: 'Daily Scan Summary',
    description: 'Scan volume, findings by severity, failed scans, device coverage',
    frequencies: ['Daily 07:00'],
  },
];

export default ReportingPage;