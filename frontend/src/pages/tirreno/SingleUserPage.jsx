import React, { useState, useEffect, useMemo } from 'react';
import { Users, ShieldAlert, TrendingUp, ShieldCheck, AlertTriangle, Clock, MapPin, Cpu, Globe, Network, Eye, ExternalLink, Server } from 'lucide-react';
import useStore from '../../store/useStore';
import { PageShell, MiniCard, Badge, Button } from '../../shared/ui';

const mockGeoIP = (ip) => {
  if (!ip) return 'Unknown';
  if (ip.startsWith('185.220.') || ip.startsWith('45.83.')) return 'Russia';
  if (ip.startsWith('203.0.113.')) return 'Singapore';
  if (ip.startsWith('198.51.100.')) return 'Brazil';
  if (ip.startsWith('193.34.') || ip.startsWith('65.49.')) return 'Poland';
  if (ip.startsWith('185.220.101.')) return 'Russia';
  if (ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.')) return 'Internal';
  if (ip.startsWith('34.') || ip.startsWith('51.')) return 'United States';
  return 'Unknown';
};

const SingleUserPage = () => {
  const userRisks = useStore((state) => state.userRisks);
  const alerts = useStore((state) => state.alerts);

  const user = userRisks[0] || { user: 'admin@sentinel.soc', riskScore: 92, lastActivity: new Date().toISOString() };
  const userAlerts = alerts.filter((alert) => alert.targetUser === user.user || alert.user === user.user);
  const activeAlerts = userAlerts.filter((a) => !a.resolved);

  const getRiskLevel = (score) => {
    if (score >= 75) return { label: 'Critical', variant: 'critical', icon: ShieldAlert };
    if (score >= 50) return { label: 'High', variant: 'high', icon: TrendingUp };
    if (score >= 25) return { label: 'Medium', variant: 'medium', icon: TrendingUp };
    return { label: 'Low', variant: 'low', icon: ShieldCheck };
  };

  const risk = getRiskLevel(user.riskScore);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Derive devices from alert data
  const devices = useMemo(() => {
    const systemStats = {};
    alerts.forEach((alert) => {
      if (alert.targetUser !== user.user && alert.user !== user.user) return;
      const system = alert.system || 'Unknown';
      if (!systemStats[system]) {
        systemStats[system] = { alerts: 0, lastSeen: alert.timestamp, sourceIPs: new Set() };
      }
      systemStats[system].alerts++;
      if (new Date(alert.timestamp).getTime() > new Date(systemStats[system].lastSeen).getTime()) {
        systemStats[system].lastSeen = alert.timestamp;
      }
      if (alert.source) systemStats[system].sourceIPs.add(alert.source);
    });
    return Object.entries(systemStats).map(([system, data]) => ({
      system,
      os: 'Unknown',
      browser: 'Unknown',
      lastSeen: data.lastSeen,
      alerts: data.alerts,
      sourceIPs: Array.from(data.sourceIPs),
    }));
  }, [alerts, user.user]);

  // Derive sessions from alert data
  const sessions = useMemo(() => {
    const locationStats = {};
    alerts.forEach((alert) => {
      if (alert.targetUser !== user.user && alert.user !== user.user) return;
      const location = mockGeoIP(alert.source);
      if (!locationStats[location]) {
        locationStats[location] = { alerts: 0, lastActive: alert.timestamp, ips: new Set(), sources: new Set() };
      }
      locationStats[location].alerts++;
      if (new Date(alert.timestamp).getTime() > new Date(locationStats[location].lastActive).getTime()) {
        locationStats[location].lastActive = alert.timestamp;
      }
      if (alert.source) locationStats[location].ips.add(alert.source);
    });
    return Object.entries(locationStats).map(([location, data]) => ({
      location,
      ip: Array.from(data.ips)[0] || 'N/A',
      device: 'Unknown',
      lastActive: data.lastActive,
      current: false,
      alerts: data.alerts,
    }));
  }, [alerts, user.user]);

  // Derive behavior signals from alert patterns
  const behaviorSignals = useMemo(() => {
    const userSpecificAlerts = alerts.filter(a => a.targetUser === user.user || a.user === user.user);
    const signals = [];
    const types = new Set(userSpecificAlerts.map(a => a.type));
    const tactics = new Set(userSpecificAlerts.map(a => a.tactic).filter(Boolean));
    
    if (types.has('anomalous_login') || types.has('impossible_travel')) {
      signals.push({ signal: 'Impossible travel detected', severity: 'critical', active: true });
    }
    if (types.has('phishing_attempt')) {
      signals.push({ signal: 'Phishing link clicked', severity: 'high', active: true });
    }
    if (types.has('credential_stuffing')) {
      signals.push({ signal: 'Credential stuffing attempt', severity: 'critical', active: true });
    }
    if (types.has('malware_callback') || types.has('beacon')) {
      signals.push({ signal: 'Malware beacon detected', severity: 'high', active: true });
    }
    if (types.has('ransomware_behavior')) {
      signals.push({ signal: 'Ransomware behavior', severity: 'critical', active: true });
    }
    if (tactics.has('Defense Evasion') || tactics.has('Privilege Escalation')) {
      signals.push({ signal: 'Privilege escalation attempt', severity: 'high', active: true });
    }
    if (userSpecificAlerts.some(a => {
      const hour = new Date(a.timestamp).getHours();
      return hour < 6 || hour > 22;
    })) {
      signals.push({ signal: 'Off-hours activity', severity: 'medium', active: true });
    }
    if (signals.length === 0) {
      signals.push({ signal: 'No anomalous behavior detected', severity: 'low', active: false });
    }
    return signals;
  }, [alerts, user.user]);

  const formatRelativeTime = (timestamp) => {
    const diff = now - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  const formatRelativeTimeFromNow = (timestamp, nowRef) => {
    const diff = nowRef - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <PageShell icon={<Users size={22} />} title="Single User View" subtitle="Behavior patterns, connected identities, risk score, and activity timeline for one account.">
      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="glass-panel p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-textMuted">User entity</p>
              <h2 className="mt-2 text-2xl font-bold text-white">{user.user}</h2>
              <p className="mt-1 text-sm text-textMuted">Last activity: {new Date(user.lastActivity).toLocaleString()}</p>
            </div>
            <span className={`rounded-lg px-3 py-2 text-xl font-bold ${risk.variant === 'critical' ? 'bg-danger/10 text-danger border border-danger/30' : 'bg-warning/10 text-warning border border-warning/30'}`}>
              {user.riskScore}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <MiniCard label="Connected emails" value="3" icon={<Globe />} />
            <MiniCard label="Devices" value={devices.length} icon={<Cpu />} />
            <MiniCard label="Countries" value={sessions.length} icon={<MapPin />} />
            <MiniCard label="Active alerts" value={activeAlerts.length} icon={<AlertTriangle />} trend={activeAlerts.length > 0 ? 'Requires review' : 'Clean'} trendDirection={activeAlerts.length > 0 ? 'up' : 'neutral'} />
          </div>

          <div className="mt-5 rounded-lg border border-white/10 bg-black/25 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Devices</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {devices.length > 0 ? (
                devices.map((device) => (
                  <div key={device.system} className="flex items-center justify-between p-2 rounded border border-white/10 bg-white/[0.03]">
                    <div className="flex items-center gap-2">
                      <Server size={14} className="text-accent" />
                      <div>
                        <p className="font-semibold text-white text-sm">{device.system}</p>
                        <p className="text-xs text-textMuted">{device.alerts} alerts · Last seen: {formatRelativeTimeFromNow(device.lastSeen, now)}</p>
                      </div>
                    </div>
                    <span className="text-xs text-textMuted">{device.sourceIPs.length} source IPs</span>
                  </div>
                ))
              ) : (
                <p className="text-textMuted text-sm">No device data available</p>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-white/10 bg-black/25 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Sessions</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {sessions.length > 0 ? (
                sessions.map((session) => (
                  <div key={session.location} className="flex items-center justify-between p-2 rounded border border-white/10 bg-white/[0.03]">
                    <div className="flex items-center gap-2">
                      <MapPin size={14} className="text-accent" />
                      <div>
                        <p className="font-semibold text-white text-sm">{session.location}</p>
                        <p className="text-xs text-textMuted">{session.ip} · {formatRelativeTimeFromNow(session.lastActive, now)}</p>
                      </div>
                    </div>
                    <span className="text-xs text-textMuted">{session.alerts} alerts</span>
                  </div>
                ))
              ) : (
                <p className="text-textMuted text-sm">No session data available</p>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-white/10 bg-black/25 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-textMuted">Behavior Signals</p>
            {behaviorSignals.map((signal) => (
              <div key={signal.signal} className="mb-2 flex items-center justify-between rounded border border-white/10 bg-white/[0.03] px-3 py-2 last:mb-0">
                <span className="text-sm text-gray-300">{signal.signal}</span>
                <Badge variant={signal.severity} size="xs" dot className="capitalize">{signal.severity}</Badge>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-white/10">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted mb-3">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="danger" leftIcon={<ShieldAlert size={14} />} onClick={() => {}}>Enforce MFA</Button>
              <Button variant="secondary" leftIcon={<Eye size={14} />} onClick={() => {}}>View Full Profile</Button>
              <Button variant="ghost" leftIcon={<ExternalLink size={14} />} onClick={() => {}}>Open in Identity Graph</Button>
              <Button variant="ghost" leftIcon={<ShieldCheck size={14} />} onClick={() => {}}>Approve Session</Button>
            </div>
          </div>
        </div>

        <div className="glass-panel p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white">User Activity Timeline</h3>
            <Badge variant="medium" size="xs" dot>{userAlerts.length} events</Badge>
          </div>
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {(userAlerts.length ? userAlerts : alerts.slice(0, 8)).map((alert) => (
              <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-4 hover:bg-white/5 transition-colors">
                <div className="mb-2 flex items-center justify-between">
                  <span className={`rounded px-2 py-0.5 text-xs font-bold ${alert.severity === 'critical' ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'}`}>{alert.severity}</span>
                  <span className="text-xs text-textMuted">{formatRelativeTime(alert.timestamp)}</span>
                </div>
                <p className="font-semibold text-white">{alert.title}</p>
                <p className="mt-1 text-sm text-textMuted">{alert.description || alert.recommendedResponse}</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-textMuted">
                  <span className="flex items-center gap-1"><Globe size={10} /> {alert.source}</span>
                  <span className="flex items-center gap-1"><Cpu size={10} /> {alert.system}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
};

export default SingleUserPage;