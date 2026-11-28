import React, { Suspense, useMemo, useEffect } from 'react';
import { KPICard, ChartContainer, Skeleton, SkeletonChart, SkeletonCard, Card, CardContent, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../shared/ui';
import LiveAlertsPanel from './widgets/LiveAlertsPanel';
import AttackTimeline from './widgets/AttackTimeline';
import UserRiskTable from './widgets/UserRiskTable';
import PhishingScanner from './widgets/PhishingScanner';
import DeviceInspector from './widgets/DeviceInspector';
import SecurityActionControls from './widgets/SecurityActionControls';
import SecurityInsightsPanel from './widgets/SecurityInsightsPanel';
import RuleEnginePanel from './widgets/RuleEnginePanel';
import ReviewQueuePanel from './widgets/ReviewQueuePanel';
import AuditTrailPanel from './widgets/AuditTrailPanel';
import GoogleThreatMap from './widgets/GoogleThreatMap';
import { ActivityChart, SeverityChart } from './widgets/ChartsWidgets';
import IncidentDashboard from './widgets/IncidentDashboard';
import useStore from '../store/useStore';
import { useSocket } from '../hooks/useSocket';
import {
  useDashboardSummary,
} from '../hooks/useDashboard';
import {
  Activity,
  AlertTriangle,
  LockKeyhole,
  Radar,
  ShieldCheck,
  Siren,
  Zap,
  Users,
  Globe2,
  Target,
  Gauge,
  Network,
  CheckCircle2,
  Bot,
  Shield,
  Search,
  Link,
  ClipboardList,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Server,
  Wifi,
  Database,
  Settings,
  BookOpen,
  Ban,
  Fingerprint,
  Users as UsersIcon,
} from 'lucide-react';

const Dashboard = () => {
  const metrics = useStore(state => state.metrics);
  const alerts = useStore(state => state.alerts);
  const incidents = useStore(state => state.incidents);
  const userRisks = useStore(state => state.userRisks);
  const reviewQueue = useStore(state => state.reviewQueue);
  const simulationActive = useStore(state => state.simulationActive);

  // Socket.IO connection for real-time updates
  const { connected } = useSocket();

  // Consolidated dashboard summary hook (1 single optimized API call instead of 6 separate requests)
  const {
    summary,
    loading: summaryLoading,
    error: summaryError,
    isRateLimited,
    retryAfter,
  } = useDashboardSummary(24);

  const apiMetrics = summary?.metrics;
  const apiAlerts = summary?.alerts || [];
  const apiIncidents = summary?.incidents || [];
  const apiUserRisks = summary?.userRisks || [];
  const severityDist = summary?.severityDistribution || { critical: 0, high: 0, medium: 0, low: 0 };
  const incidentTrends = summary?.incidentTrends || [];
  const metricsLoading = summaryLoading && !summary;
  const alertsLoading = summaryLoading && !summary;
  const incidentsLoading = summaryLoading && !summary;
  const userRisksLoading = summaryLoading && !summary;

  const activeAlerts = alerts.filter(alert => !alert.resolved);
  const criticalAlertsCount = activeAlerts.filter(alert => alert.severity === 'critical').length;
  const posture = activeAlerts.length === 0 ? 'Secure' : criticalAlertsCount > 0 ? 'Critical' : 'Elevated';

  // Merge API data with store data (API takes precedence when available)
  const mergedMetrics = useMemo(() => apiMetrics ? {
    activeThreats: apiMetrics.activeThreats ?? metrics.activeThreats,
    totalLoginAttempts: apiMetrics.totalLoginAttempts ?? metrics.totalLoginAttempts,
    blockedLoginAttempts: apiMetrics.blockedLoginAttempts ?? metrics.blockedLoginAttempts,
    avgResponseTime: apiMetrics.avgResponseTime ?? metrics.avgResponseTime,
    quarantinedDevices: apiMetrics.quarantinedDevices ?? metrics.quarantinedDevices,
  } : metrics, [apiMetrics, metrics]);

  const mergedAlerts = apiAlerts.length > 0 ? apiAlerts : alerts;
  const mergedIncidents = apiIncidents.length > 0 ? apiIncidents : incidents;
  const mergedUserRisks = apiUserRisks.length > 0 ? apiUserRisks : userRisks;

  const mergedActiveAlerts = mergedAlerts.filter(alert => !alert.resolved);
  const mergedCriticalAlerts = mergedActiveAlerts.filter(alert => alert.severity === 'critical').length;
  const mergedHighAlerts = mergedActiveAlerts.filter(alert => alert.severity === 'high').length;
  const mergedMediumAlerts = mergedActiveAlerts.filter(alert => alert.severity === 'medium').length;
  const mergedActiveIncidents = mergedIncidents.filter(inc => inc.status === 'OPEN' || inc.status === 'IN_PROGRESS');

  // Handle real-time socket events
  useEffect(() => {
    if (!connected) return;
    // Socket event handlers are set up in useSocket hook
    // They update the Zustand store directly
  }, [connected]);

  const kpiCards = useMemo(() => [
    {
      icon: <ShieldCheck size={20} />,
      title: 'Active Threats',
      value: mergedMetrics.activeThreats,
      trend: 'Requiring triage',
      trendDirection: 'neutral',
      variant: mergedMetrics.activeThreats > 10 ? 'danger' : mergedMetrics.activeThreats > 0 ? 'warning' : 'default',
      loading: metricsLoading,
    },
    {
      icon: <Siren size={20} />,
      title: 'Active Incidents',
      value: mergedActiveIncidents.length,
      trend: 'Correlated investigations',
      trendDirection: 'neutral',
      variant: mergedActiveIncidents.some(i => i.severity === 'CRITICAL' || i.severity === 'critical') ? 'danger' : mergedActiveIncidents.length > 0 ? 'warning' : 'default',
      loading: incidentsLoading,
    },
    {
      icon: <AlertTriangle size={20} />,
      title: 'Critical Alerts',
      value: mergedCriticalAlerts,
      trend: mergedHighAlerts > 0 ? `${mergedHighAlerts} high, ${mergedMediumAlerts} medium` : 'No critical alerts',
      trendDirection: 'neutral',
      variant: mergedCriticalAlerts > 0 ? 'danger' : 'default',
      loading: alertsLoading,
    },
    {
      icon: <Users size={20} />,
      title: 'Pending Reviews',
      value: reviewQueue.length,
      trend: 'Awaiting analyst decision',
      trendDirection: 'neutral',
      variant: reviewQueue.length > 0 ? 'warning' : 'default',
      loading: false,
    },
    {
      icon: <LockKeyhole size={20} />,
      title: 'Login Attempts',
      value: mergedMetrics.totalLoginAttempts.toLocaleString(),
      trend: `${mergedMetrics.blockedLoginAttempts} blocked`,
      trendDirection: 'neutral',
      variant: 'info',
      loading: metricsLoading,
    },
    {
      icon: <Target size={20} />,
      title: 'Avg Response Time',
      value: `${mergedMetrics.avgResponseTime}m`,
      trend: 'Mean time to respond (demo)',
      trendDirection: 'neutral',
      variant: mergedMetrics.avgResponseTime > 5 ? 'warning' : 'success',
      loading: metricsLoading,
    },
  ], [mergedMetrics, mergedActiveIncidents, mergedCriticalAlerts, mergedHighAlerts, mergedMediumAlerts, reviewQueue, metricsLoading, incidentsLoading, alertsLoading]);

  return (
    <div className="flex flex-col gap-6 pb-8">
      {isRateLimited && (
        <div className="flex items-center gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-warning text-sm animate-fade-in" role="alert">
          <AlertTriangle size={18} className="shrink-0" />
          <span>Rate limit active on API. Pausing polling for {retryAfter}s. Real-time threat telemetry via WebSocket remains active.</span>
        </div>
      )}

      {summaryError && !isRateLimited && (
        <div className="flex items-center gap-3 rounded-lg border border-danger/40 bg-danger/10 p-3 text-danger text-sm animate-fade-in" role="alert">
          <AlertTriangle size={18} className="shrink-0" />
          <span>Dashboard sync: {summaryError}</span>
        </div>
      )}

      {/* Dashboard Header */}
      <section className="command-hero relative overflow-hidden rounded-lg border border-panel-border bg-[#090d13] p-5 md:p-6">
        <div className="relative z-10 grid gap-5 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.18em] ${
                posture === 'Critical' ? 'border-danger/40 bg-danger/10 text-danger' :
                posture === 'Elevated' ? 'border-warning/40 bg-warning/10 text-warning' :
                'border-accent/40 bg-accent/10 text-accent'
              }`}>
                <Radar size={14} />
                {posture} Posture
              </span>
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-textMuted">
                {simulationActive ? 'Simulation Active' : 'Monitoring Standby'}
              </span>
            </div>
            <h1 className="text-2xl font-bold leading-tight text-white md:text-3xl">
              Security Operations Command
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-textMuted">
              Unified cybersecurity command center for live threat detection, incident response, identity risk scoring, and product abuse defense.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <KPICard
              icon={<Siren size={18} />}
              title="Critical"
              value={mergedCriticalAlerts}
              trend="Active critical alerts"
              trendDirection={mergedCriticalAlerts > 0 ? 'up' : 'neutral'}
              variant={mergedCriticalAlerts > 0 ? 'danger' : 'default'}
              staggerDelay={0}
              loading={alertsLoading}
            />
            <KPICard
              icon={<Activity size={18} />}
              title="Events (24h)"
              value={mergedMetrics.totalLoginAttempts.toLocaleString()}
              trend="Identity events processed"
              trendDirection="neutral"
              variant="info"
              staggerDelay={80}
              loading={metricsLoading}
            />
            <KPICard
              icon={<Zap size={18} />}
              title="MTTR"
              value={`${mergedMetrics.avgResponseTime}m`}
              trend="Mean time to respond (demo)"
              trendDirection="neutral"
              variant={mergedMetrics.avgResponseTime > 5 ? 'warning' : 'success'}
              staggerDelay={160}
              loading={metricsLoading}
            />
            <KPICard
              icon={<Users size={18} />}
              title="High-Risk Users"
              value={mergedUserRisks.filter(u => u.riskScore >= 70).length}
              trend="Requiring attention"
              trendDirection="neutral"
              variant="warning"
              staggerDelay={240}
              loading={userRisksLoading}
            />
            <KPICard
              icon={<Globe2 size={18} />}
              title="Quarantined"
              value={mergedMetrics.quarantinedDevices}
              trend="Isolated endpoints"
              trendDirection="neutral"
              variant="default"
              staggerDelay={320}
            />
          </div>
        </div>
      </section>

      {/* Critical KPIs Row */}
      <section aria-label="Critical Security KPIs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          {kpiCards.map((kpi, index) => (
            <KPICard key={index} {...kpi} staggerDelay={index * 80} />
          ))}
        </div>
      </section>

      {/* Threat Activity & Security Trends */}
      <section aria-label="Threat Analytics">
        <div className="flex flex-col gap-1 border-l-2 border-accent pl-4 mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Threat Analytics</p>
          <h2 className="text-xl font-bold text-white">Threat Activity & Security Trends</h2>
          <p className="max-w-3xl text-sm text-textMuted">Real-time attack attempts, severity distribution, and incident correlation over time.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ChartContainer
              title="Attack Attempts Over Time"
              subtitle="Total attempts vs blocked (24h rolling window)"
              icon={<Activity size={18} className="text-accent" />}
              height="h-[380px]"
              fullscreen
            >
              <Suspense fallback={<SkeletonChart />}>
                <ActivityChart 
                  events={[]} 
                  incidentTrends={incidentTrends} 
                />
              </Suspense>
            </ChartContainer>
          </div>
          <div className="lg:col-span-5">
            <ChartContainer
              title="Incident Severity Distribution"
              subtitle="All alerts by severity classification"
              icon={<AlertTriangle size={18} className="text-warning" />}
              height="h-[380px]"
              fullscreen
            >
              <Suspense fallback={<SkeletonChart />}>
                <SeverityChart 
                  alerts={mergedAlerts} 
                  severityDist={severityDist} 
                />
              </Suspense>
            </ChartContainer>
          </div>
        </div>
      </section>

      {/* Incident & Alert Overview */}
      <section aria-label="Incident & Alert Overview">
        <div className="flex flex-col gap-1 border-l-2 border-accent pl-4 mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Incident & Alert Overview</p>
          <h2 className="text-xl font-bold text-white">Active Investigations & Recent Alerts</h2>
          <p className="max-w-3xl text-sm text-textMuted">Prioritized incidents, live alert feed, and analyst guidance.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Live Alerts Panel */}
          <div className="lg:col-span-4">
            <Suspense fallback={<SkeletonCard />}>
              <LiveAlertsPanel 
                alerts={mergedAlerts} 
                onMitigate={() => {}} 
                settings={{ severityFilters: {} }} 
              />
            </Suspense>
          </div>

          {/* Incident Dashboard */}
          <div className="lg:col-span-4">
            <Suspense fallback={<SkeletonCard />}>
              <IncidentDashboard 
                incidents={mergedIncidents} 
                onResolve={() => {}} 
                onEscalate={() => {}} 
              />
            </Suspense>
          </div>

          {/* Security Insights */}
          <div className="lg:col-span-4">
            <Suspense fallback={<SkeletonCard />}>
              <SecurityInsightsPanel 
                alerts={mergedAlerts} 
                incidents={mergedIncidents} 
                userRisks={mergedUserRisks} 
              />
            </Suspense>
          </div>
        </div>
      </section>

      {/* User Risk & Device Intelligence */}
      <section aria-label="Identity & Device Intelligence">
        <div className="flex flex-col gap-1 border-l-2 border-accent pl-4 mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Identity & Device Intelligence</p>
          <h2 className="text-xl font-bold text-white">User Risk Scoring & Device Forensics</h2>
          <p className="max-w-3xl text-sm text-textMuted">Top-risk entities, device fingerprinting, and audit trail for sensitive changes.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Suspense fallback={<SkeletonCard />}>
              <UserRiskTable userRisks={mergedUserRisks} />
            </Suspense>
          </div>
          <div className="lg:col-span-3">
            <Suspense fallback={<SkeletonCard />}>
              <DeviceInspector alerts={mergedAlerts} />
            </Suspense>
          </div>
          <div className="lg:col-span-3">
            <Suspense fallback={<SkeletonCard />}>
              <AuditTrailPanel auditTrail={[]} />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Threat Intelligence */}
      <section aria-label="Threat Intelligence">
        <div className="flex flex-col gap-1 border-l-2 border-accent pl-4 mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Threat Intelligence</p>
          <h2 className="text-xl font-bold text-white">Global Threat Surface & Phishing Analysis</h2>
          <p className="max-w-3xl text-sm text-textMuted">Geographic threat distribution, URL reputation scanning, and detection rule performance.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Suspense fallback={<SkeletonCard />}>
              <GoogleThreatMap />
            </Suspense>
          </div>
          <div className="lg:col-span-6">
            <div className="grid grid-cols-1 gap-5 h-full">
              <Suspense fallback={<SkeletonCard />}>
                <PhishingScanner />
              </Suspense>
              <Suspense fallback={<SkeletonCard />}>
                <RuleEnginePanel />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* Review Queue & Response Actions */}
      <section aria-label="Review Queue & Response">
        <div className="flex flex-col gap-1 border-l-2 border-accent pl-4 mb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Review & Response</p>
          <h2 className="text-xl font-bold text-white">Manual Review Queue & Rapid Response</h2>
          <p className="max-w-3xl text-sm text-textMuted">Accounts flagged for analyst review and one-click SOAR containment actions.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Suspense fallback={<SkeletonCard />}>
              <ReviewQueuePanel />
            </Suspense>
          </div>
          <div className="lg:col-span-7">
            <Suspense fallback={<SkeletonCard />}>
              <SecurityActionControls />
            </Suspense>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;