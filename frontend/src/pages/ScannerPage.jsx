import React, { useState, useCallback, useMemo, useEffect } from 'react';
import useStore from '../store/useStore';
import { apiFetch } from '../lib/apiClient';
import { scanApi } from '../lib/scanApi';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  Globe,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Download,
  RefreshCw,
  Loader2,
  Upload,
  FileText,
  Trash2,
  Eye,
  ExternalLink,
  AlertTriangle,
  CheckCircle,
  Clock,
  Zap,
  Database,
  Terminal,
  Layers,
  FilePlus,
  Copy,
  Settings,
  History,
  Shield,
  Network,
  BarChart2,
} from 'lucide-react';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableEmpty,
} from '../shared/ui/Table';
import { Badge } from '../shared/ui/Badge';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';
import { Dropdown } from '../shared/ui/Dropdown';
import { Skeleton } from '../shared/ui/Skeleton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../shared/ui/Card';
import { Tabs, TabList, Tab, TabPanel } from '../shared/ui/Tabs';
import { Progress } from '../shared/ui/Progress';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction } from '../shared/ui/Modal';

const VERDICT_COLORS = {
  malicious: { variant: 'critical', label: 'Malicious', icon: ShieldAlert },
  suspicious: { variant: 'high', label: 'Suspicious', icon: AlertTriangle },
  clean: { variant: 'low', label: 'Clean', icon: ShieldCheck },
  pending: { variant: 'medium', label: 'Pending', icon: Loader2 },
};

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

const ScannerPage = () => {
  const addEvent = useStore((state) => state.addEvent);

  const [activeTab, setActiveTab] = useState('scan');
  const [url, setUrl] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const [bulkUrls, setBulkUrls] = useState('');
  const [isBulkScanning, setIsBulkScanning] = useState(false);
  const [bulkResults, setBulkResults] = useState([]);
  const [showBulkModal, setShowBulkModal] = useState(false);

  const normalizeScanResult = useCallback((job) => {
    const details = typeof job.details === 'string' ? JSON.parse(job.details) : (job.details || {});
    const score = Number(details.score || 0);
    const isBad = job.verdict === 'malicious' || score >= 70;

    return {
      id: job.job_id || job.id,
      url: job.url,
      status: job.status,
      score,
      verdict: job.verdict,
      probability: isBad ? (score >= 90 ? 'Critical' : 'High') : 'Low',
      threat: details.threat || (isBad ? 'Malicious indicators detected.' : 'No identifiable threats found.'),
      domain: job.url ? new URL(job.url.startsWith('http') ? job.url : `https://${job.url}`).hostname : 'N/A',
      isBad,
      timestamp: new Date().toISOString(),
      details,
    };
  }, []);

  const loadScanHistory = useCallback(async () => {
    try {
      const response = await scanApi.list({ limit: 100 });
      if (response.success) {
        const normalized = response.data.map(normalizeScanResult);
        setScanHistory(normalized);
      }
    } catch (err) {
      console.error('Failed to load scan history:', err);
    }
  }, [normalizeScanResult]);

  useEffect(() => {
    loadScanHistory();
  }, [loadScanHistory]);

  const addToHistory = useCallback((result) => {
    setScanHistory((prev) => [result, ...prev].slice(0, 100));
  }, []);

  const waitForScanResult = useCallback(async (jobId) => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 600 : 1200));
      try {
        const response = await apiFetch(`/scan-result/${jobId}`);
        const job = response.data;

        if (job.status === 'completed') {
          return normalizeScanResult(job);
        }

        if (job.status === 'failed') {
          throw new Error('Scan job failed during processing.');
        }
      } catch (err) {
        if (err.message.includes('404')) continue;
        throw err;
      }
    }
    throw new Error('Scan is still pending. Try refreshing the result in a few seconds.');
  }, [normalizeScanResult]);

  const performScan = useCallback(async (targetUrl) => {
    setIsScanning(true);
    setScanError(null);
    setScanResult(null);

    const logAlertToStore = (scanR) => {
      if (!scanR.isBad) return;
      addEvent({
        id: crypto.randomUUID(),
        type: 'phishing_attempt',
        severity: scanR.score > 80 ? 'critical' : 'high',
        timestamp: new Date().toISOString(),
        source_ip: scanR.domain,
        target_user: 'system_scan',
        system: 'PhishingScanner',
        description: scanR.threat,
      });
    };

    try {
      const queued = await scanApi.create({ scan_type: 'url', target_config: { url: targetUrl } });

      const jobId = queued.data?.job_id;
      if (!jobId) throw new Error('Backend did not return a scan job id.');

      const scanData = await waitForScanResult(jobId);

      setScanResult(scanData);
      addToHistory(scanData);
      logAlertToStore(scanData);
      await loadScanHistory();
    } catch (err) {
      console.error('Scan failed:', err);
      setScanError(err.message || 'An unexpected error occurred during scan.');
    } finally {
      setIsScanning(false);
    }
  }, [waitForScanResult, addToHistory, addEvent, loadScanHistory]);

  const handleScanSubmit = (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    performScan(url);
  };

  const performBulkScan = async () => {
    const urls = bulkUrls.trim().split('\n').map((u) => u.trim()).filter(Boolean);
    if (urls.length === 0) return;

    setIsBulkScanning(true);
    setBulkResults([]);

    const results = [];
    for (let i = 0; i < urls.length; i++) {
      try {
        const queued = await apiFetch('/scan/url', {
          method: 'POST',
          body: JSON.stringify({ url: urls[i] }),
        });
        const jobId = queued.data?.job_id;
        if (jobId) {
          const scanData = await waitForScanResult(jobId);
          results.push(scanData);
          addToHistory(scanData);
        } else {
          results.push({ url: urls[i], error: 'No job ID returned', timestamp: new Date().toISOString() });
        }
      } catch (err) {
        results.push({ url: urls[i], error: err.message, timestamp: new Date().toISOString() });
      }
      setBulkResults([...results]);
    }

    setIsBulkScanning(false);
    setShowBulkModal(false);
    setBulkUrls('');
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target.result;
      const urls = content.split('\n').map((u) => u.trim()).filter(Boolean);
      setBulkUrls(urls.join('\n'));
      setShowBulkModal(true);
    };
    reader.readAsText(file);
  };

  const exportHistory = () => {
    const csv = [
      ['URL', 'Domain', 'Verdict', 'Score', 'Threat', 'Timestamp'],
      ...scanHistory.map((s) => [s.url, s.domain, s.verdict, s.score, s.threat, formatTimestamp(s.timestamp)]),
    ]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `scan_history_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const clearHistory = () => {
    if (window.confirm('Clear all scan history? This cannot be undone.')) {
      setScanHistory([]);
    }
  };

  const filteredHistory = useMemo(() => {
    return scanHistory;
  }, [scanHistory]);

  return (
    <div className="flex flex-col gap-6 h-full pb-20">
      <div className="mb-2 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-1">Threat Intelligence Scanner</h1>
            <p className="text-sm text-textMuted">Deep URL analysis, reputation checking, and IOC enrichment.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" leftIcon={<Upload size={14} />} onClick={() => setShowBulkModal(true)}>
              Bulk Scan
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<Download size={14} />} onClick={exportHistory} disabled={scanHistory.length === 0}>
              Export History
            </Button>
            <Button variant="ghost" size="sm" leftIcon={<Trash2 size={14} />} onClick={clearHistory} disabled={scanHistory.length === 0} className="text-danger hover:text-red-400">
              Clear
            </Button>
          </div>
        </div>

        <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="line" className="mb-4">
          <TabList>
            <Tab value="scan">
              <Search size={14} className="mr-1" />
              Single Scan
            </Tab>
            <Tab value="history">
              <History size={14} className="mr-1" />
              Scan History ({scanHistory.length})
            </Tab>
            <Tab value="enrichment">
              <Layers size={14} className="mr-1" />
              Threat Enrichment
            </Tab>
          </TabList>
        </Tabs>
      </div>

      <div className="flex-1 min-h-0">
        <TabPanel value="scan" className="h-full flex flex-col">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
            <Card variant="outlined" className="h-full flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe size={20} className="text-blue-400" />
                  URL Deep Scan
                </CardTitle>
                <CardDescription>Submit a suspicious URL for comprehensive phishing and malware analysis</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <form onSubmit={handleScanSubmit} className="flex flex-col gap-4 mb-4 flex-1">
                  <div className="relative flex-1">
                    <Globe size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden="true" />
                    <input
                      type="text"
                      aria-label="URL to scan"
                      placeholder="Paste suspicious URL here... (e.g., https://phishing-site.com/login)"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg py-3 pl-10 pr-4 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all text-white"
                    />
                  </div>
                  <Button
                    type="submit"
                    aria-label="Submit URL for scanning"
                    disabled={isScanning || !url}
                    fullWidth
                    size="lg"
                    leftIcon={isScanning ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  >
                    {isScanning ? 'Scanning...' : 'Deep Scan URL'}
                  </Button>
                </form>

                {scanError && (
                  <div className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/30">
                    <div className="flex items-center gap-2 text-danger text-sm">
                      <AlertTriangle size={16} />
                      {scanError}
                    </div>
                  </div>
                )}

                {scanResult && (
                  <ScanResultCard result={scanResult} />
                )}

                {!scanResult && !isScanning && !scanError && (
                  <div className="flex-1 flex flex-col items-center justify-center text-textMuted border-2 border-dashed border-white/10 rounded-lg p-6 text-center">
                    <Shield size={32} className="mb-3 opacity-50" />
                    <p className="text-xs">Enter a URL to initiate Deep Scan</p>
                    <p className="text-[10px] mt-1">Results will appear here with threat intelligence enrichment</p>
                  </div>
                )}

                <div className="pt-4 border-t border-white/10">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Quick Test URLs</p>
                    <span className="text-[10px] font-semibold text-accent">Seeded Samples</span>
                  </div>
                  <div className="space-y-2">
                    {[
                      { url: 'https://secure-login-suspicious.cloud', risk: 'High', verdict: 'malicious' },
                      { url: 'https://payroll-verify-bad.net', risk: 'Critical', verdict: 'malicious' },
                      { url: 'https://m365-session-review.susp.io', risk: 'Medium', verdict: 'suspicious' },
                      { url: 'https://github.com', risk: 'Low', verdict: 'clean' },
                    ].map((item) => (
                      <button
                        key={item.url}
                        type="button"
                        onClick={() => setUrl(item.url)}
                        className="flex w-full items-center justify-between gap-3 rounded-md border border-white/5 bg-white/[0.03] px-3 py-2 text-left text-xs transition-colors hover:border-accent/30 hover:bg-white/[0.06]"
                      >
                        <span className="min-w-0 truncate font-mono text-gray-300">{item.url}</span>
                        <Badge variant={item.verdict === 'malicious' ? 'critical' : item.verdict === 'suspicious' ? 'high' : 'low'} size="xs" dot>
                          {item.risk}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card variant="outlined" className="h-full flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart2 size={20} className="text-accent" />
                  Scan Intelligence
                </CardTitle>
                <CardDescription>Real-time scan metrics and threat landscape overview</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-6">
                <div className="grid grid-cols-2 gap-3">
                  <StatCard
                    icon={<ShieldAlert size={20} className="text-danger" />}
                    label="Total Scans"
                    value={scanHistory.length}
                    trend="All time"
                    trendDirection="neutral"
                    variant="default"
                  />
                  <StatCard
                    icon={<ShieldCheck size={20} className="text-accent" />}
                    label="Clean"
                    value={scanHistory.filter((s) => s.verdict === 'clean').length}
                    trend={`${Math.round((scanHistory.filter((s) => s.verdict === 'clean').length / Math.max(1, scanHistory.length)) * 100)}%`}
                    trendDirection="neutral"
                    variant="success"
                  />
                  <StatCard
                    icon={<AlertTriangle size={20} className="text-warning" />}
                    label="Suspicious"
                    value={scanHistory.filter((s) => s.verdict === 'suspicious').length}
                    trend="Requires review"
                    trendDirection="neutral"
                    variant="warning"
                  />
                  <StatCard
                    icon={<ShieldAlert size={20} className="text-danger" />}
                    label="Malicious"
                    value={scanHistory.filter((s) => s.verdict === 'malicious').length}
                    trend="Immediate action"
                    trendDirection="neutral"
                    variant="danger"
                  />
                </div>

                <div className="rounded-lg border border-white/10 bg-black/25 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3">Recent Threat Indicators</h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {scanHistory.slice(0, 10).map((scan) => (
                      <div key={scan.id || scan.timestamp} className="flex items-center justify-between p-2 rounded bg-black/30 border border-white/5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${scan.isBad ? 'bg-danger/20' : 'bg-accent/20'}`}>
                            {scan.isBad ? <ShieldAlert size={16} className="text-danger" /> : <ShieldCheck size={16} className="text-accent" />}
                          </div>
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-white truncate">{scan.url}</p>
                            <p className="text-[10px] text-textMuted">{scan.domain}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={scan.verdict === 'malicious' ? 'critical' : scan.verdict === 'suspicious' ? 'high' : 'low'} size="xs">
                            {scan.verdict}
                          </Badge>
                          <span className="text-[10px] text-textMuted">{formatRelativeTime(scan.timestamp)}</span>
                        </div>
                      </div>
                    ))}
                    {scanHistory.length === 0 && (
                      <div className="text-center text-textMuted py-8 text-sm">No scans performed yet</div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabPanel>

        <TabPanel value="history" className="h-full flex flex-col">
          <Card variant="outlined" className="h-full flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History size={20} className="text-accent" />
                Scan History
              </CardTitle>
              <CardDescription>All previous scan results with filtering and export</CardDescription>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-hidden">
              <div className="p-4 border-b border-white/10">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 min-w-0 relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
                    <Input
                      placeholder="Search history by URL, domain, verdict..."
                      value=""
                      onChange={() => {}}
                      leftIcon={<Search size={16} />}
                    />
                  </div>
                  <Dropdown
                    placeholder="Verdict"
                    value=""
                    items={[
                      { value: 'malicious', label: 'Malicious', icon: <Badge variant="critical" size="xs" dot>Malicious</Badge> },
                      { value: 'suspicious', label: 'Suspicious', icon: <Badge variant="high" size="xs" dot>Suspicious</Badge> },
                      { value: 'clean', label: 'Clean', icon: <Badge variant="low" size="xs" dot>Clean</Badge> },
                    ]}
                    onChange={() => {}}
                    searchable={false}
                  />
                  <Button variant="secondary" size="sm" leftIcon={<Download size={14} />} onClick={exportHistory} disabled={scanHistory.length === 0}>Export</Button>
                  <Button variant="ghost" size="sm" leftIcon={<Trash2 size={14} />} onClick={clearHistory} disabled={scanHistory.length === 0} className="text-danger hover:text-red-400">Clear</Button>
                </div>
              </div>
              <div className="flex-1 overflow-hidden">
                <Table density="comfortable" striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead align="left" className="w-8">#</TableHead>
                      <TableHead align="left">URL</TableHead>
                      <TableHead align="left" className="w-36 hidden md:table-cell">Domain</TableHead>
                      <TableHead align="left" className="w-28">Verdict</TableHead>
                      <TableHead align="left" className="w-20">Score</TableHead>
                      <TableHead align="left" className="w-36">Time</TableHead>
                      <TableHead align="right" className="w-32">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHistory.length === 0 ? (
                      <TableEmpty message="No scan history yet" icon={<History size={32} className="text-textMuted" />} />
                    ) : (
                      filteredHistory.map((scan, idx) => (
                        <TableRow key={scan.id || scan.timestamp}>
                          <TableCell align="left" className="text-textMuted font-mono">{filteredHistory.length - idx}</TableCell>
                          <TableCell align="left" className="font-mono text-sm text-white truncate max-w-[300px]">{scan.url}</TableCell>
                          <TableCell align="left" className="hidden md:table-cell">
                            <span className="font-mono text-xs text-gray-300 truncate block max-w-[120px]">{scan.domain}</span>
                          </TableCell>
                          <TableCell align="left">
                            <Badge variant={scan.verdict === 'malicious' ? 'critical' : scan.verdict === 'suspicious' ? 'high' : 'low'} size="xs" dot>
                              {scan.verdict}
                            </Badge>
                          </TableCell>
                          <TableCell align="left" className="font-mono text-xs text-white">{scan.score}</TableCell>
                          <TableCell align="left" className="text-xs text-textMuted">{formatRelativeTime(scan.timestamp)}</TableCell>
                          <TableCell align="right">
                            <Button variant="ghost" size="xs" leftIcon={<Eye size={12} />} onClick={() => setScanResult(scan)}>View</Button>
                            <Button variant="ghost" size="xs" leftIcon={<ExternalLink size={12} />} onClick={() => window.open(scan.url, '_blank')} disabled={!scan.url.startsWith('http')}>Open</Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="enrichment" className="h-full flex flex-col">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
            <Card variant="outlined" className="h-full flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Network size={20} className="text-accent" />
                  IOC Enrichment
                </CardTitle>
                <CardDescription>Enrich indicators with threat intelligence from multiple sources</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div className="space-y-3">
                  <h4 className="font-semibold text-sm">Indicator Input</h4>
                  <Input
                    placeholder="Enter IP, domain, hash, or URL..."
                    leftIcon={<Search size={16} />}
                  />
                  <div className="flex gap-2">
                    <Button variant="primary" leftIcon={<Zap size={14} />}>Enrich</Button>
                    <Button variant="secondary" leftIcon={<Upload size={14} />}>Bulk Upload</Button>
                  </div>
                </div>
                <div className="border-t border-white/10 pt-4 space-y-3">
                  <h4 className="font-semibold text-sm">Enrichment Sources</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <EnrichmentSource name="VirusTotal" status="connected" checks={['File', 'URL', 'Domain', 'IP']} />
                    <EnrichmentSource name="AbuseIPDB" status="connected" checks={['IP Reputation']} />
                    <EnrichmentSource name="AlienVault OTX" status="disconnected" checks={['Pulses', 'Indicators']} />
                    <EnrichmentSource name="URLhaus" status="connected" checks={['Malware URLs']} />
                    <EnrichmentSource name="IBM X-Force" status="disconnected" checks={['IP', 'URL', 'Hash']} />
                    <EnrichmentSource name="Hybrid Analysis" status="connected" checks={['File Behavior']} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card variant="outlined" className="h-full flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database size={20} className="text-warning" />
                  Threat Intelligence Feeds
                </CardTitle>
                <CardDescription>Configured threat feeds and their status</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div className="space-y-3">
                  <FeedRow name="OpenPhish" category="Phishing" status="active" lastUpdate="2 min ago" indicators={47231} />
                  <FeedRow name="PhishTank" category="Phishing" status="active" lastUpdate="5 min ago" indicators={12847} />
                  <FeedRow name="URLhaus" category="Malware" status="active" lastUpdate="1 min ago" indicators={89342} />
                  <FeedRow name="Abuse.ch SSLBL" category="Malware C2" status="active" lastUpdate="10 min ago" indicators={3456} />
                  <FeedRow name="Emerging Threats" category="Ruleset" status="active" lastUpdate="1 hour ago" indicators={15234} />
                  <FeedRow name="Custom Internal" category="Internal" status="warning" lastUpdate="Never" indicators={0} />
                </div>
                <Button variant="secondary" size="sm" leftIcon={<Settings size={14} />}>Manage Feeds</Button>
              </CardContent>
            </Card>
          </div>
        </TabPanel>
      </div>

      {showBulkModal && (
        <BulkScanModal
          isOpen={showBulkModal}
          onClose={() => setShowBulkModal(false)}
          bulkUrls={bulkUrls}
          setBulkUrls={setBulkUrls}
          onFileUpload={handleFileUpload}
          isScanning={isBulkScanning}
          results={bulkResults}
          onScan={performBulkScan}
        />
      )}

      {scanResult && (
        <ScanResultModal
          result={scanResult}
          isOpen={true}
          onClose={() => setScanResult(null)}
        />
      )}
    </div>
  );
};

const StatCard = ({ icon, label, value, trend, variant }) => (
  <div className="glass-panel p-3 rounded-lg border border-white/10 bg-white/[0.03]">
    <div className="flex items-center justify-between">
      <div className="text-accent">{icon}</div>
      <Badge variant={variant === 'success' ? 'low' : variant === 'danger' ? 'critical' : variant === 'warning' ? 'high' : 'medium'} size="xs" dot>{value}</Badge>
    </div>
    <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted">{label}</p>
    <p className="mt-1 text-xs text-textMuted">{trend}</p>
  </div>
);

const ScanResultCard = ({ result }) => (
  <div className={`mt-4 p-4 rounded-lg border flex flex-col gap-3 animate-slide-in ${result.isBad ? 'bg-danger/10 border-danger/30' : 'bg-accent/10 border-accent/30'}`}>
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        {result.isBad ? <ShieldAlert className="text-danger" size={24} /> : <ShieldCheck className="text-accent" size={24} />}
        <span className={`font-bold text-lg ${result.isBad ? 'text-danger' : 'text-accent'}`}>{result.probability} Risk</span>
      </div>
      <div className={`text-2xl font-mono font-bold ${result.isBad ? 'text-danger' : 'text-accent'}`}>{result.score}/100</div>
    </div>
    <div className="space-y-2">
      <div className="flex justify-between items-center text-xs border-b border-white/10 pb-1">
        <span className="text-textMuted">Domain</span>
        <span className="text-white font-mono">{result.domain}</span>
      </div>
      <div className="flex justify-between items-center text-xs border-b border-white/10 pb-1">
        <span className="text-textMuted">Verdict</span>
        <Badge variant={result.verdict === 'malicious' ? 'critical' : result.verdict === 'suspicious' ? 'high' : 'low'} size="xs">{result.verdict}</Badge>
      </div>
      <div className="pt-1">
        <span className="text-xs text-textMuted block mb-1">Threat Analysis</span>
        <p className="text-sm font-mono text-gray-300 leading-tight">{result.threat}</p>
      </div>
    </div>
    <div className="flex gap-2 pt-2">
      <Button variant="secondary" size="sm" leftIcon={<Download size={12} />} onClick={() => {}}>Export Report</Button>
      <Button variant="ghost" size="sm" leftIcon={<ShieldCheck size={12} />} onClick={() => {}}>Create Alert</Button>
    </div>
  </div>
);

const EnrichmentSource = ({ name, status, checks }) => (
  <div className="glass-panel p-3 rounded-lg border border-white/10 bg-white/[0.03]">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${status === 'connected' ? 'bg-accent' : 'bg-warning'}`} />
        <span className="font-semibold text-white">{name}</span>
      </div>
      <Badge variant={status === 'connected' ? 'low' : 'medium'} size="xs" dot>{status}</Badge>
    </div>
    <div className="mt-2 flex flex-wrap gap-1">
      {checks.map((c) => (
        <span key={c} className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] text-gray-300">{c}</span>
      ))}
    </div>
  </div>
);

const FeedRow = ({ name, category, status, lastUpdate, indicators }) => (
  <div className="glass-panel p-3 rounded-lg border border-white/10 bg-white/[0.03]">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-2 h-2 rounded-full ${status === 'active' ? 'bg-accent' : 'bg-warning'}`} />
        <div>
          <p className="font-semibold text-white">{name}</p>
          <p className="text-[10px] text-textMuted uppercase tracking-wider">{category}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs text-textMuted">
        <span className="flex items-center gap-1"><Database size={10} /> {indicators.toLocaleString()}</span>
        <span className="flex items-center gap-1"><Clock size={10} /> {lastUpdate}</span>
        <Badge variant={status === 'active' ? 'low' : 'medium'} size="xs" dot>{status}</Badge>
      </div>
    </div>
  </div>
);

const BulkScanModal = ({ isOpen, onClose, bulkUrls, setBulkUrls, onFileUpload, isScanning, results, onScan }) => {
  if (!isOpen) return null;

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose}>
      <ModalContent size="xl">
        <ModalHeader title="Bulk URL Scan" description="Upload a file or paste multiple URLs (one per line) for batch scanning" />
        <ModalBody>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-white/10 rounded-lg p-6">
              <input type="file" accept=".txt,.csv" onChange={onFileUpload} className="hidden" id="bulk-file" />
              <label htmlFor="bulk-file" className="cursor-pointer flex flex-col items-center gap-3">
                <Upload size={32} className="text-textMuted" />
                <span className="text-textMuted">Click or drag a .txt/.csv file</span>
                <span className="text-xs text-textDim">One URL per line</span>
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-1">Or paste URLs directly</label>
              <textarea
                value={bulkUrls}
                onChange={(e) => setBulkUrls(e.target.value)}
                rows={8}
                className="w-full bg-surface-panel border border-border-subtle rounded-lg p-3 text-white text-sm placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent resize-none font-mono"
                placeholder="https://example1.com
https://example2.com
https://example3.com"
              />
            </div>
            {results.length > 0 && (
              <div className="max-h-64 overflow-y-auto space-y-2">
                <h4 className="font-semibold text-sm">Results ({results.length})</h4>
                {results.map((r, i) => (
                  <div key={i} className="flex items-center justify-between p-2 rounded bg-black/30 border border-white/5 text-xs">
                    <span className="font-mono truncate max-w-[300px]">{r.url || r.error ? 'Error' : ''}</span>
                    {r.verdict ? <Badge variant={r.verdict === 'malicious' ? 'critical' : r.verdict === 'suspicious' ? 'high' : 'low'} size="xs">{r.verdict}</Badge> : r.error && <span className="text-danger">{r.error}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalAction variant="secondary" onClick={onClose}>Cancel</ModalAction>
          <ModalAction variant="primary" onClick={onScan} disabled={isScanning || (!bulkUrls.trim() && results.length === 0)}>
            {isScanning ? <Loader2 size={14} className="animate-spin mr-2" /> : ''} {isScanning ? 'Scanning...' : 'Start Bulk Scan'}
          </ModalAction>
        </ModalFooter>
      </ModalContent>
    </ModalOverlay>
  );
};

const ScanResultModal = ({ result, isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <ModalOverlay isOpen={isOpen} onClose={onClose}>
      <ModalContent size="lg">
        <ModalHeader title={result.isBad ? 'Threat Detected' : 'Clean Result'} description={`${result.url} — ${result.verdict}`} />
        <ModalBody>
          <div className="space-y-4">
            <div className={`p-4 rounded-lg border ${result.isBad ? 'bg-danger/10 border-danger/30' : 'bg-accent/10 border-accent/30'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {result.isBad ? <ShieldAlert className="text-danger" size={24} /> : <ShieldCheck className="text-accent" size={24} />}
                  <span className={`font-bold text-lg ${result.isBad ? 'text-danger' : 'text-accent'}`}>{result.probability} Risk</span>
                </div>
                <div className={`text-3xl font-mono font-bold ${result.isBad ? 'text-danger' : 'text-accent'}`}>{result.score}/100</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <DetailField label="Domain"><span className="font-mono text-white">{result.domain}</span></DetailField>
              <DetailField label="Verdict"><Badge variant={result.verdict === 'malicious' ? 'critical' : result.verdict === 'suspicious' ? 'high' : 'low'} size="xs">{result.verdict}</Badge></DetailField>
              <DetailField label="URL"><span className="font-mono text-gray-300 truncate max-w-[150px]">{result.url}</span></DetailField>
              <DetailField label="Scanned"><span className="text-textMuted">{formatRelativeTime(result.timestamp)}</span></DetailField>
            </div>

            <div className="border-t border-white/10 pt-4">
              <span className="text-xs text-textMuted block mb-2">Threat Analysis</span>
              <p className="text-sm font-mono text-gray-300 leading-tight">{result.threat}</p>
            </div>

            {result.details && (
              <div className="border-t border-white/10 pt-4">
                <span className="text-xs text-textMuted block mb-2">Raw Details</span>
                <pre className="overflow-x-auto rounded-lg bg-black/40 p-3 text-[10px] text-gray-300 max-h-48">{JSON.stringify(result.details, null, 2)}</pre>
              </div>
            )}
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalAction variant="secondary" onClick={onClose}>Close</ModalAction>
          <ModalAction variant="primary" leftIcon={<ShieldCheck size={14} />} onClick={() => {}}>Create Alert</ModalAction>
          <ModalAction variant="secondary" leftIcon={<Download size={14} />} onClick={() => {}}>Export Report</ModalAction>
        </ModalFooter>
      </ModalContent>
    </ModalOverlay>
  );
};

const DetailField = ({ label, children }) => (
  <div>
    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted mb-1">{label}</p>
    <div>{children}</div>
  </div>
);

export default ScannerPage;