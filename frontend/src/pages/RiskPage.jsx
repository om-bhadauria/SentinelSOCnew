import React, { useState, useMemo, useCallback, useEffect } from 'react';
import useStore from '../store/useStore';
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronRight,
  Users,
  ShieldAlert,
  Activity,
  Fingerprint,
  BrainCircuit,
  Target,
  Gauge,
  Network,
  Lock,
  Unlock,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Eye,
  ExternalLink,
  Download,
  RefreshCw,
  Loader2,
  BarChart2,
  UserCheck,
  UserX,
  Key,
  Clock,
  MapPin,
  Cpu,
  HardDrive,
  Globe,
  Zap,
  Database,
  Terminal,
  Layers,
  MousePointerClick,
  Server,
  Globe2,
  Plus,
  Edit,
  Trash2,
  Copy,
  Check,
  Mail,
  MessageSquare,
  Save,
  Shield,
  FileClock,
  BookOpen,
  Ban,
  Box,
  Code2,
  PackageCheck,
  ListChecks,
  Wifi,
  KeyRound,
  Settings,
  ShieldCheck as ShieldCheckIcon,
  ShoppingCart,
  Terminal as TerminalIcon,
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
import { Avatar } from '../shared/ui/Avatar';
import { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalAction } from '../shared/ui/Modal';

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
  if (minutes < 60) return minutes + 'm ago';
  if (hours < 24) return hours + 'h ago';
  return days + 'd ago';
};

const getRiskLevel = (score) => {
  if (score >= 75) return { label: 'Critical', variant: 'critical', icon: AlertTriangle };
  if (score >= 50) return { label: 'High', variant: 'high', icon: AlertTriangle };
  if (score >= 25) return { label: 'Medium', variant: 'medium', icon: TrendingUp };
  return { label: 'Low', variant: 'low', icon: ShieldCheck };
};

const RiskPage = () => {
  const userRisks = useStore((state) => state.userRisks);
  const alerts = useStore((state) => state.alerts);
  const requireMfa = useStore((state) => state.requireMfa);
  const quarantineDevice = useStore((state) => state.quarantineDevice);
  const blockIp = useStore((state) => state.blockIp);

  const [activeTab, setActiveTab] = useState('users');
  const [filters, setFilters] = useState({
    search: '',
    riskLevels: [],
    showOnlyActive: false,
  });
  const [selectedUser, setSelectedUser] = useState(null);

  const filteredUsers = useMemo(() => {
    let result = userRisks;

    if (filters.riskLevels.length > 0) {
      result = result.filter((u) => filters.riskLevels.includes(getRiskLevel(u.riskScore).variant));
    }

    if (filters.showOnlyActive) {
      const activeUsers = alerts.filter((a) => !a.resolved).map((a) => a.targetUser);
      result = result.filter((u) => activeUsers.includes(u.user));
    }

    if (filters.search) {
      const search = filters.search.toLowerCase();
      result = result.filter((u) => u.user.toLowerCase().includes(search));
    }

    return [...result].sort((a, b) => b.riskScore - a.riskScore);
  }, [userRisks, alerts, filters]);

  const highRiskUsers = filteredUsers.filter((u) => u.riskScore >= 75).length;
  const mediumRiskUsers = filteredUsers.filter((u) => u.riskScore >= 50 && u.riskScore < 75).length;
  const lowRiskUsers = filteredUsers.filter((u) => u.riskScore < 25).length;

  const hasActiveFilters = filters.search || filters.riskLevels.length > 0 || filters.showOnlyActive;

  const clearFilters = () => {
    setFilters({ search: '', riskLevels: [], showOnlyActive: false });
  };

  const getUserAlerts = (user) => {
    return alerts.filter((a) => a.targetUser === user.user || a.user === user.user);
  };

  const getUserDevices = (user) => {
    const userAlerts = getUserAlerts(user);
    const systems = [...new Set(userAlerts.map((a) => a.system).filter(Boolean))];
    return systems.map((sys) => ({
      system: sys,
      lastSeen: userAlerts.find((a) => a.system === sys)?.timestamp,
      alertCount: userAlerts.filter((a) => a.system === sys).length,
    }));
  };

  const getUserSessions = (user) => {
    const userAlerts = getUserAlerts(user);
    const locations = [...new Set(userAlerts.map((a) => a.source).filter(Boolean))];
    return locations.map((loc) => ({
      location: loc,
      lastSeen: userAlerts.find((a) => a.source === loc)?.timestamp,
      alertCount: userAlerts.filter((a) => a.source === loc).length,
    }));
  };

  return (
    <div className="flex flex-col gap-6 h-full pb-20">
      <div className="mb-2 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-widest uppercase mb-1">Identity Security</h1>
            <p className="text-sm text-textMuted">Unified user risk scoring, adaptive authentication, and behavioral analytics.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={() => window.location.reload()}>
              Refresh
            </Button>
          </div>
        </div>

        <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="line" className="mb-4">
          <TabList>
            <Tab value="users">
              <Users size={14} className="mr-1" />
              User Risk ({userRisks.length})
            </Tab>
            <Tab value="adaptive-auth">
              <ShieldAlert size={14} className="mr-1" />
              Adaptive Auth
            </Tab>
            <Tab value="behavior">
              <Activity size={14} className="mr-1" />
              Behavior Monitor
            </Tab>
            <Tab value="continuous-auth">
              <Fingerprint size={14} className="mr-1" />
              Continuous Auth
            </Tab>
          </TabList>
        </Tabs>
      </div>

      <div className="flex-1 min-h-0">
        {activeTab === 'users' && (
          <UserRiskTab
            users={filteredUsers}
            filters={filters}
            setFilters={setFilters}
            hasActiveFilters={hasActiveFilters}
            clearFilters={clearFilters}
            highRiskUsers={highRiskUsers}
            mediumRiskUsers={mediumRiskUsers}
            lowRiskUsers={lowRiskUsers}
            selectedUser={selectedUser}
            setSelectedUser={setSelectedUser}
            requireMfa={requireMfa}
            getUserAlerts={getUserAlerts}
          />
        )}

        {activeTab === 'adaptive-auth' && (
          <AdaptiveAuthTab
            requireMfa={requireMfa}
          />
        )}

        {activeTab === 'behavior' && (
          <BehaviorMonitorTab />
        )}

        {activeTab === 'continuous-auth' && (
          <ContinuousAuthTab
            userRisks={userRisks}
            quarantineDevice={quarantineDevice}
            blockIp={blockIp}
            requireMfa={requireMfa}
          />
        )}

        {selectedUser && (
          <UserDetailDrawer
            user={selectedUser}
            alerts={getUserAlerts(selectedUser)}
            devices={getUserDevices(selectedUser)}
            sessions={getUserSessions(selectedUser)}
            onClose={() => setSelectedUser(null)}
            onRequireMfa={() => requireMfa(selectedUser.user)}
          />
        )}
      </div>
    </div>
  );
};

const UserRiskTab = ({
  users,
  filters,
  setFilters,
  hasActiveFilters,
  clearFilters,
  highRiskUsers,
  mediumRiskUsers,
  lowRiskUsers,
  selectedUser,
  setSelectedUser,
  density,
  requireMfa,
  getUserAlerts,
}) => {
  const [sortConfig, setSortConfig] = useState({ key: 'riskScore', direction: 'desc' });

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  return (
    <div className="flex flex-col h-full">
      <Card variant="outlined" className="mb-4">
        <CardContent className="p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex-1 min-w-0">
              <Input
                placeholder="Search users by email, name..."
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                leftIcon={<Search size={16} />}
                className="max-w-xs lg:max-w-md"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Dropdown
                placeholder="Risk Level"
                value={filters.riskLevels.length > 0 ? filters.riskLevels.join(',') : ''}
                items={[
                  { value: 'critical', label: 'Critical', icon: <Badge variant="critical" size="xs" dot>Critical</Badge> },
                  { value: 'high', label: 'High', icon: <Badge variant="high" size="xs" dot>High</Badge> },
                  { value: 'medium', label: 'Medium', icon: <Badge variant="medium" size="xs" dot>Medium</Badge> },
                  { value: 'low', label: 'Low', icon: <Badge variant="low" size="xs" dot>Low</Badge> },
                ]}
                onChange={(values) => setFilters((prev) => ({ ...prev, riskLevels: Array.isArray(values) ? values : [values].filter(Boolean) }))}
                searchable={false}
                multiple
              />
              <label className="flex items-center gap-2 text-sm text-textMuted cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.showOnlyActive}
                  onChange={(e) => setFilters((prev) => ({ ...prev, showOnlyActive: e.target.checked }))}
                  className="w-4 h-4 rounded border-border-subtle bg-surface-panel text-accent focus:ring-accent"
                />
                Active Threats Only
              </label>
              {hasActiveFilters && (
                <Button variant="ghost" size="xs" onClick={clearFilters} leftIcon={<X size={12} />}>
                  Clear Filters
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <Badge variant="critical" dot>{highRiskUsers} Critical</Badge>
            <Badge variant="high" dot>{mediumRiskUsers} High</Badge>
            <Badge variant="medium" dot>{users.filter((u) => u.riskScore >= 25 && u.riskScore < 50).length} Medium</Badge>
            <Badge variant="low" dot>{lowRiskUsers} Low</Badge>
            <Badge size="sm" className="bg-white/5 text-white border-white/10">{users.length} Total</Badge>
          </div>
        </CardContent>
      </Card>

      <div className="flex-1 min-h-0 flex">
        <div className="w-full lg:w-3/5 flex flex-col min-h-0">
          <Card variant="outlined" className="flex-1 flex flex-col min-h-0">
            <CardContent className="p-0 flex-1 overflow-hidden">
              {users.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-textMuted gap-4">
                  <UserCheck size={48} className="text-accent/50" />
                  <p className="text-lg">No users match current filters</p>
                  <p className="text-sm">Adjust your filters or wait for new risk assessments</p>
                </div>
              ) : (
                <Table density={density} striped>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'riskScore' ? sortConfig.direction : null}
                        onSort={() => handleSort('riskScore')}
                        className="w-32"
                      >
                        Risk Score
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'user' ? sortConfig.direction : null}
                        onSort={() => handleSort('user')}
                      >
                        User / Account
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'lastActivity' ? sortConfig.direction : null}
                        onSort={() => handleSort('lastActivity')}
                        className="w-36 hidden md:table-cell"
                      >
                        Last Activity
                      </TableHead>
                      <TableHead
                        align="left"
                        sortable
                        sortDirection={sortConfig.key === 'alertCount' ? sortConfig.direction : null}
                        onSort={() => handleSort('alertCount')}
                        className="w-24 hidden lg:table-cell"
                      >
                        Active Alerts
                      </TableHead>
                      <TableHead align="right" className="w-28">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => {
                      const riskLevel = getRiskLevel(user.riskScore);
                      const userAlerts = getUserAlerts(user);
                      const activeAlerts = userAlerts.filter((a) => !a.resolved);
                      return (
                        <TableRow
                          key={user.user}
                          clickable
                          selected={selectedUser?.user === user.user}
                          onClick={() => setSelectedUser(selectedUser?.user === user.user ? null : user)}
                        >
                          <TableCell align="left">
                            <div className="flex items-center gap-2">
                              <div className="w-full bg-gray-700 rounded-full h-2 max-w-[80px]">
                                <div
                                  className={"h-2 rounded-full " + riskLevel.variant}
                                  style={{ width: user.riskScore + '%' }}
                                ></div>
                              </div>
                              <Badge variant={riskLevel.variant} size="xs" className="ml-2 capitalize">
                                {user.riskScore}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell align="left">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <Avatar name={user.user} size="sm" />
                                <span className="font-medium text-white font-mono">{user.user}</span>
                              </div>
                              <span className="text-[10px] text-textMuted">Last seen: {formatRelativeTime(user.lastActivity)}</span>
                            </div>
                          </TableCell>
                          <TableCell align="left" className="hidden md:table-cell">
                            <span className="text-sm font-mono text-textMuted">{formatTimestamp(user.lastActivity)}</span>
                          </TableCell>
                          <TableCell align="left" className="hidden lg:table-cell">
                            <Badge variant={activeAlerts.length > 0 ? 'high' : 'low'} size="xs" dot>
                              {activeAlerts.length}
                            </Badge>
                          </TableCell>
                          <TableCell align="right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUser(selectedUser?.user === user.user ? null : user);
                                }}
                                aria-label={selectedUser?.user === user.user ? 'Close details' : 'View details'}
                              >
                                <ChevronRight size={14} className={selectedUser?.user === user.user ? 'rotate-90' : ''} />
                              </Button>
                              {activeAlerts.length > 0 && (
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    requireMfa(user.user);
                                  }}
                                  leftIcon={<ShieldCheck size={12} />}
                                  className="text-accent hover:text-white"
                                >
                                  MFA
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
);
  };
 
export const AdaptiveAuthTab = ({ requireMfa }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [riskLevel, setRiskLevel] = useState(null);
  const [currentDetails, setCurrentDetails] = useState(null);
  const [authAlerts, setAuthAlerts] = useState([]);
  const [deviceRecord, setDeviceRecord] = useState(null);
  const [lastLocation, setLastLocation] = useState(null);
  const [loginHistory, setLoginHistory] = useState([]);

  const generateDeviceFingerprint = () => navigator.userAgent + '-' + window.screen.width + 'x' + window.screen.height;
  const locations = ['India', 'USA', 'Russia', 'Unknown/Foreign', 'Singapore', 'Brazil', 'Germany'];
  const getRandomLocation = () => locations[Math.floor(Math.random() * locations.length)];

  const handleLogin = (e) => {
    e.preventDefault();
    setLoading(true);
    setRiskLevel(null);
    setCurrentDetails(null);

    setTimeout(() => {
      let riskScore = 0;
      let details = { device: 'Matched', location: '', attempts: 0, score: 0 };

      const currentDevice = generateDeviceFingerprint();
      if (!deviceRecord) {
        setDeviceRecord(currentDevice);
        details.device = 'New (Recorded)';
      } else if (deviceRecord !== currentDevice) {
        riskScore += 70;
        details.device = 'Mismatch';
      } else {
        details.device = 'Matched';
      }

      const loc = getRandomLocation();
      details.location = loc;
      if (!lastLocation) {
        setLastLocation(loc);
      } else if (lastLocation !== loc) {
        riskScore += 30;
        setLastLocation(loc);
      }
      if (loc === 'Unknown/Foreign') riskScore += 40;

      const now = Date.now();
      const recentAttempts = loginHistory.filter((t) => now - t < 30000);
      const newHistory = [...recentAttempts, now];
      setLoginHistory(newHistory);
      details.attempts = newHistory.length;

      if (newHistory.length > 3) riskScore += 70;
      else if (newHistory.length > 1) {
        const timeSinceLast = now - newHistory[newHistory.length - 2];
        if (timeSinceLast < 2000) riskScore += 40;
      }

      let finalRisk = 'Low Risk';
      if (riskScore >= 70) finalRisk = 'High Risk';
      else if (riskScore >= 40) finalRisk = 'Medium Risk';

      details.score = riskScore;
      setRiskLevel(finalRisk);
      setCurrentDetails(details);

      if (finalRisk === 'High Risk') {
        const newAlert = {
          id: Date.now(),
          email,
          riskLevel: finalRisk,
          timestamp: new Date().toLocaleTimeString(),
          reason: 'Dev: ' + details.device + ' | Loc: ' + details.location + ' | Att: ' + details.attempts,
        };
        setAuthAlerts((prev) => [newAlert, ...prev]);
        requireMfa(email);
      }

      setLoading(false);
    }, 1000);
  };

  return (
    <div className="h-full flex flex-col gap-6">
      <Card variant="outlined">
<CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert size={20} className="text-accent" />
            Adaptive Authentication Engine
          </CardTitle>
          <Badge variant="warning" size="xs" dot>Demo / Simulated</Badge>
        </div>
        <CardDescription>Real-time multi-factor heuristic risk evaluation for login attempts</CardDescription>
      </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Login Evaluation</h3>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-1">Email</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    leftIcon={<User size={16} />}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-textMuted uppercase tracking-wider mb-1">Password</label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022"
                    leftIcon={<Lock size={16} />}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !email || !password}
                  fullWidth
                  leftIcon={loading ? <Loader2 size={16} className="animate-spin" /> : <Key size={16} />}
                >
                  {loading ? 'Evaluating...' : 'Evaluate Login Risk'}
                </Button>
              </form>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Risk Assessment</h3>
              {riskLevel && currentDetails ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <DetailCard label="Device" value={currentDetails.device} tone={currentDetails.device === 'Matched' ? 'success' : 'danger'} icon={Cpu} />
                    <DetailCard label="Location" value={currentDetails.location} tone={currentDetails.location === 'Unknown/Foreign' ? 'danger' : 'success'} icon={MapPin} />
                    <DetailCard label="Recent Attempts" value={currentDetails.attempts} tone={currentDetails.attempts > 3 ? 'danger' : currentDetails.attempts > 1 ? 'warning' : 'success'} icon={Activity} />
                    <DetailCard label="Risk Score" value={currentDetails.score + '/100'} tone={currentDetails.score >= 70 ? 'danger' : currentDetails.score >= 40 ? 'warning' : 'success'} icon={Target} />
                  </div>
                  <div className="border-t border-border-subtle pt-3">
                    <div className="flex justify-between items-center">
                      <span className="text-textMuted text-sm font-medium">Final Risk Level:</span>
                      <Badge variant={riskLevel === 'Low Risk' ? 'low' : riskLevel === 'Medium Risk' ? 'medium' : 'high'} size="md">
                        {riskLevel}
                      </Badge>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-32 flex items-center justify-center border border-dashed border-white/10 rounded-lg">
                  <p className="text-textMuted text-sm italic">Submit a login attempt to see risk evaluation</p>
                </div>
              )}

              <div className="border-t border-border-subtle pt-4">
                <h3 className="font-semibold text-sm mb-3">High Risk Alerts ({authAlerts.length})</h3>
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {authAlerts.length === 0 ? (
                    <p className="text-textMuted text-xs italic">No high-risk attempts logged yet.</p>
                  ) : (
                    authAlerts.map((alert) => (
                      <div key={alert.id} className="bg-danger/10 border-l-2 border-danger p-2 rounded text-xs">
                        <div className="flex justify-between text-textMuted mb-1">
                          <span>Time: {alert.timestamp}</span>
                          <span className="uppercase text-danger font-bold">{alert.riskLevel}</span>
                        </div>
                        <p>Blocked: <span className="text-white font-medium">{alert.email}</span></p>
                        <p className="text-[10px] mt-1 text-danger/70">{alert.reason}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const BehaviorMonitorTab = () => {
  const [totalClicks, setTotalClicks] = useState(0);
  const [pageSwitches, setPageSwitches] = useState(0);
  const [activitySpeed, setActivitySpeed] = useState('0.0 c/s');
  const [status, setStatus] = useState('Normal');
  const [_clickTimestamps, setClickTimestamps] = useState([]);
  const [_pageSwitchTimestamps, setPageSwitchTimestamps] = useState([]);
  const [localAlerts, setLocalAlerts] = useState([]);

  const recordAlert = useCallback((reason) => {
    const newAlert = { id: Date.now() + Math.random(), reason, time: new Date().toLocaleTimeString() };
    setLocalAlerts((prev) => [newAlert, ...prev]);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setClickTimestamps((prev) => {
        const recent = prev.filter((t) => now - t < 5000);
        setActivitySpeed((recent.length / 5).toFixed(1) + ' c/s');
        return recent;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleGlobalClick = useCallback(() => {
    const now = Date.now();
    setTotalClicks((prev) => prev + 1);
    setClickTimestamps((prev) => {
      const newClicks = [...prev, now];
      const recentIn3s = newClicks.filter((t) => now - t < 3000);
      if (recentIn3s.length > 10) {
        setStatus('Dangerous');
        recordAlert('Dangerous: Extreme click rate');
      } else if (recentIn3s.length > 5 && status !== 'Dangerous') {
        setStatus('Suspicious');
        recordAlert('Suspicious: >5 Clicks in 3s');
      }
      return newClicks;
    });
  }, [status, recordAlert]);

  const handlePageSwitch = (e) => {
    e.stopPropagation();
    const now = Date.now();
    setPageSwitches((prev) => prev + 1);
    setPageSwitchTimestamps((prev) => {
      const recent = [...prev, now].filter((t) => now - t < 10000);
      if (recent.length > 4) {
        setStatus('Dangerous');
        recordAlert('Dangerous: Abnormal Page Switches');
      } else if (recent.length > 2 && status !== 'Dangerous') {
        setStatus('Suspicious');
        recordAlert('Suspicious: Rapid Page Switching');
      }
      return recent;
    });
  };

  const handleRepeatedAction = (e) => {
    e.stopPropagation();
    setStatus('Dangerous');
    recordAlert('Dangerous: Repeated automated actions detected');
  };

  const resetSimulation = () => {
    setTotalClicks(0);
    setPageSwitches(0);
    setActivitySpeed('0.0 c/s');
    setStatus('Normal');
    setClickTimestamps([]);
    setPageSwitchTimestamps([]);
    setLocalAlerts([]);
  };

  return (
    <div className="h-full flex flex-col gap-6" onClick={handleGlobalClick}>
      <Card variant="outlined">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity size={20} className="text-blue-400" />
            Behavior Monitoring
          </CardTitle>
          <CardDescription>Real-time user action tracking & anomaly detection based on actual alert data</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="glass-panel p-4 rounded-lg flex flex-col items-center justify-center text-center border border-panel-border">
              <MousePointerClick size={24} className="text-textMuted mb-2" />
              <h3 className="text-3xl font-bold">{totalClicks}</h3>
              <span className="text-xs text-textMuted uppercase tracking-wider">Total Clicks</span>
            </div>
            <div className="glass-panel p-4 rounded-lg flex flex-col items-center justify-center text-center border border-panel-border">
              <Activity size={24} className="text-blue-400 mb-2" />
              <h3 className="text-3xl font-bold text-white">{activitySpeed}</h3>
              <span className="text-xs text-textMuted uppercase tracking-wider">Activity Speed</span>
            </div>
            <div className={`glass-panel p-4 rounded-lg flex flex-col items-center justify-center text-center border ${status === 'Normal' ? 'border-accent/50 bg-accent/10' : status === 'Suspicious' ? 'border-warning/50 bg-warning/10' : 'border-danger/50 bg-danger/10'}`}>
              <h3 className={`text-2xl font-bold uppercase ${status === 'Normal' ? 'text-accent' : status === 'Suspicious' ? 'text-warning' : 'text-danger'}`}>{status}</h3>
              <span className="text-xs text-textMuted uppercase tracking-wider mt-2">Current Status</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-lg border border-panel-border flex flex-col gap-4">
              <h3 className="font-semibold text-lg border-b border-panel-border pb-2">Simulation Controls</h3>
              <div className="flex items-center justify-between bg-black/30 p-3 rounded">
                <span className="text-sm">Simulate Page Switch</span>
                <Button variant="secondary" size="sm" onClick={handlePageSwitch}>Switch Page</Button>
              </div>
              <div className="flex items-center justify-between bg-black/30 p-3 rounded">
                <span className="text-sm">Simulate Repeated Action</span>
                <Button variant="warning" size="sm" onClick={handleRepeatedAction}>Run Action</Button>
              </div>
              <div className="mt-4 flex flex-col gap-2 text-xs text-textMuted border-t border-panel-border pt-4">
                <div className="flex justify-between"><span>Page Switches:</span> <span className="text-white font-bold">{pageSwitches}</span></div>
              </div>
              <Button variant="ghost" size="sm" onClick={resetSimulation} leftIcon={<RefreshCw size={14} />}>Reset Metrics</Button>
            </div>

            <div className="glass-panel p-6 rounded-lg border border-panel-border flex flex-col h-[300px]">
              <h3 className="font-semibold text-lg border-b border-panel-border pb-2 mb-4">Anomaly Log</h3>
              <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                {localAlerts.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-textMuted text-sm italic">No behavioral anomalies detected.</div>
                ) : (
                  localAlerts.map((alert) => (
                    <div key={alert.id} className="bg-warning/10 border-l-2 border-warning p-2 rounded text-xs">
                      <div className="flex justify-between text-textMuted mb-1"><span>{alert.time}</span></div>
                      <p className="text-warning font-semibold">{alert.reason}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const ContinuousAuthTab = ({ userRisks, quarantineDevice, blockIp, requireMfa }) => {
  const [sessions, setSessions] = useState(() => {
    const initial = userRisks.map((u) => ({
      user: u.user,
      riskScore: Math.max(0, u.riskScore - 20),
      status: u.riskScore > 70 ? 'Warning' : 'Secure',
      lastActivity: u.lastActivity,
      device: 'Chrome on Windows',
      location: 'US',
      ip: '192.168.1.' + Math.floor(Math.random() * 255),
    }));
    return initial;
  });

  const updateRiskScore = (user, delta) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.user !== user) return s;
        const newScore = Math.min(100, Math.max(0, s.riskScore + delta));
        let newStatus = 'Secure';
        if (newScore >= 80) newStatus = 'Terminated';
        else if (newScore >= 50) newStatus = 'Warning';
        return { ...s, riskScore: newScore, status: newStatus };
      })
)
  };

  const resetSession = (user) => {
    updateRiskScore(user, -50);
  };

  return (
    <div className="h-full flex flex-col gap-6">
      <Card variant="outlined">
<CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Fingerprint size={20} className="text-accent" />
            Continuous Authentication
          </CardTitle>
          <Badge variant="warning" size="xs" dot>Demo / Simulated</Badge>
        </div>
        <CardDescription>Active session monitoring with real-time risk scoring</CardDescription>
      </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Active Sessions</h3>
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {sessions.map((session) => (
                  <SessionCard key={session.user} session={session} onReset={() => resetSession(session.user)} onQuarantine={() => quarantineDevice(session.user)} onBlockIp={() => blockIp(session.ip)} onRequireMfa={() => requireMfa(session.user)} />
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Risk Distribution</h3>
              <div className="glass-panel p-4 rounded-lg border border-panel-border">
                <div className="space-y-3">
                  {['Secure', 'Warning', 'Terminated'].map((status) => {
                    const count = sessions.filter((s) => s.status === status).length;
                    const color = status === 'Secure' ? 'var(--color-accent)' : status === 'Warning' ? 'var(--color-warning)' : 'var(--color-danger)';
                    return (
                      <div key={status} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                          <span className="text-sm font-medium">{status}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2 bg-gray-800 rounded-full">
                            <div className="h-2 rounded-full transition-all duration-500" style={{ width: ((count / sessions.length) * 100) + '%', backgroundColor: color }} />
                          </div>
                          <span className="text-sm font-mono text-white w-10 text-right">{count}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const SessionCard = ({ session, onReset, onQuarantine, onBlockIp, onRequireMfa }) => {
  const statusBg = {
    Secure: 'bg-accent/10 border-accent/20',
    Warning: 'bg-warning/10 border-warning/20',
    Terminated: 'bg-danger/10 border-danger/20',
  };

  return (
    <div className={`glass-panel p-4 rounded-lg border ${statusBg[session.status]}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <Avatar name={session.user} size="md" status={session.status === 'Secure' ? 'online' : session.status === 'Warning' ? 'warning' : 'offline'} />
          <div>
            <p className="font-semibold text-white">{session.user}</p>
            <p className="text-xs text-textMuted">{session.device} \u2022 {session.location}</p>
          </div>
        </div>
        <Badge variant={session.status === 'Secure' ? 'low' : session.status === 'Warning' ? 'medium' : 'high'} size="sm" dot className="capitalize">
          {session.status}
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-3 mb-3 text-xs">
        <div className="bg-black/30 p-2 rounded"><span className="text-textMuted">Risk Score</span><br /><span className="font-bold text-white">{session.riskScore}%</span></div>
        <div className="bg-black/30 p-2 rounded"><span className="text-textMuted">IP</span><br /><span className="font-mono text-gray-300">{session.ip}</span></div>
        <div className="bg-black/30 p-2 rounded"><span className="text-textMuted">Last Active</span><br /><span className="text-textMuted">{formatRelativeTime(session.lastActivity)}</span></div>
      </div>
      <div className="flex gap-2">
        {session.status !== 'Secure' && <Button variant="danger" size="xs" onClick={onQuarantine} leftIcon={<ShieldCheck size={12} />}>Quarantine</Button>}
        {session.status === 'Terminated' && <Button variant="secondary" size="xs" onClick={onReset} leftIcon={<RefreshCw size={12} />}>Reset</Button>}
        <Button variant="ghost" size="xs" onClick={onRequireMfa} leftIcon={<Key size={12} />}>Enforce MFA</Button>
        <Button variant="ghost" size="xs" onClick={onBlockIp} leftIcon={<Network size={12} />}>Block IP</Button>
      </div>
    </div>
  );
};

const DetailCard = ({ label, value, tone, icon }) => {
  const IconComponent = icon;
  return (
    <div className="glass-panel p-3 rounded-lg border border-white/10 bg-white/5">
      <div className="mb-1 flex items-center gap-2 text-textMuted text-xs uppercase tracking-wider">
        <IconComponent size={12} />
        {label}
      </div>
      <p className={`font-bold text-sm ${tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-accent'}`}>{value}</p>
    </div>
  );
};

const UserDetailDrawer = ({ user, alerts, devices, sessions, onClose, onRequireMfa }) => {
  const [isClosing, setIsClosing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (isClosing) {
      const timer = setTimeout(() => onClose(), 200);
      return () => clearTimeout(timer);
    }
  }, [isClosing, onClose]);

  const handleClose = () => setIsClosing(true);
  const activeAlerts = alerts.filter((a) => !a.resolved);

  return (
    <div className={`fixed inset-0 z-50 flex items-end justify-end animate-slide-in ${isClosing ? 'animate-fade-out' : ''}`} onClick={handleClose} role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div className="w-full max-w-3xl h-full max-h-[95vh] glass-panel-elevated flex flex-col overflow-hidden animate-slide-in-right" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between p-4 border-b border-border-subtle flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Avatar name={user.user} size="lg" />
            <div className="min-w-0">
              <h2 className="font-semibold text-white truncate">{user.user}</h2>
              <p className="text-xs text-textMuted font-mono">Risk Score: {user.riskScore}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={getRiskLevel(user.riskScore).variant} size="sm" dot>{user.riskScore}</Badge>
            <button onClick={handleClose} className="p-2 rounded-lg text-textMuted hover:text-white hover:bg-white/5"><X size={20} /></button>
          </div>
        </div>

        <Tabs defaultValue={activeTab} onChange={setActiveTab} variant="enclosed" className="border-b border-border-subtle flex-shrink-0">
          <TabList>
            <Tab value="overview">Overview</Tab>
            <Tab value="alerts">Alerts ({activeAlerts.length})</Tab>
            <Tab value="devices">Devices ({devices.length})</Tab>
            <Tab value="sessions">Sessions ({sessions.length})</Tab>
          </TabList>
        </Tabs>

        <div className="flex-1 overflow-y-auto p-4">
          <TabPanel value="overview" className="space-y-4 animate-fade-in">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <DetailField label="Risk Score"><Badge variant={getRiskLevel(user.riskScore).variant} size="md">{user.riskScore}</Badge></DetailField>
              <DetailField label="Last Activity"><span className="text-sm font-mono text-textMuted">{formatRelativeTime(user.lastActivity)}</span></DetailField>
              <DetailField label="Active Alerts"><Badge variant={activeAlerts.length > 0 ? 'high' : 'low'} size="sm" dot>{activeAlerts.length}</Badge></DetailField>
              <DetailField label="Status"><Badge variant={user.riskScore > 70 ? 'high' : 'low'} size="sm" dot>{user.riskScore > 70 ? 'High Risk' : 'Monitored'}</Badge></DetailField>
            </div>
            {activeAlerts.length > 0 && (
              <div className="border-t border-border-subtle pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted mb-3">Recent Alerts</h3>
                <div className="space-y-2">
                  {activeAlerts.slice(0, 5).map((alert) => (
                    <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Badge variant={alert.severity} size="xs" dot className="capitalize mr-2">{alert.severity}</Badge>
                          <span className="font-semibold text-white">{alert.title}</span>
                        </div>
                        <span className="text-xs text-textMuted">{formatRelativeTime(alert.timestamp)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabPanel>

          <TabPanel value="alerts" className="animate-fade-in">
            {alerts.length > 0 ? (
              <div className="space-y-2">
                {alerts.map((alert) => (
                  <div key={alert.id} className="rounded-lg border border-white/10 bg-black/25 p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant={alert.severity} size="xs" dot className="capitalize">{alert.severity}</Badge>
                        <h4 className="font-semibold text-white">{alert.title}</h4>
                      </div>
                      <span className="text-xs text-textMuted">{formatTimestamp(alert.timestamp)}</span>
                    </div>
                    <p className="mt-2 text-sm text-gray-300 font-mono">{alert.description || alert.recommendedResponse}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2"><AlertTriangle size={32} className="text-accent/30" /><p className="text-sm">No alerts for this user</p></div>
            )}
          </TabPanel>

          <TabPanel value="devices" className="animate-fade-in">
            {devices.length > 0 ? (
              <div className="space-y-3">
                {devices.map((device) => (
                  <div key={device.system} className="glass-panel p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Server size={20} className="text-accent" />
                        <div>
                          <h4 className="font-semibold text-white">{device.system}</h4>
                          <p className="text-xs text-textMuted">{device.alertCount} alerts \u2022 Last: {formatRelativeTime(device.lastSeen)}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="xs">Investigate</Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2"><Server size={32} className="text-accent/30" /><p className="text-sm">No device data</p></div>
            )}
          </TabPanel>

          <TabPanel value="sessions" className="animate-fade-in">
            {sessions.length > 0 ? (
              <div className="space-y-3">
                {sessions.map((session) => (
                  <div key={session.location} className="glass-panel p-4 rounded-lg border border-white/10 bg-white/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <MapPin size={20} className="text-accent" />
                        <div>
                          <h4 className="font-semibold text-white">{session.location}</h4>
                          <p className="text-xs text-textMuted">{session.alertCount} alerts \u2022 Last: {formatRelativeTime(session.lastSeen)}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="xs">Investigate</Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-64 text-textMuted gap-2"><Globe size={32} className="text-accent/30" /><p className="text-sm">No session data</p></div>
            )}
          </TabPanel>
        </div>

        <div className="p-4 border-t border-border-subtle flex justify-end gap-3 flex-shrink-0">
          <Button variant="secondary" onClick={handleClose}>Close</Button>
          {activeAlerts.length > 0 && <Button variant="success" onClick={() => { onRequireMfa(); handleClose(); }} leftIcon={<ShieldCheck size={14} />}>Enforce MFA</Button>}
        </div>
      </div>
    </div>
  );
};

const DetailField = ({ label, children }) => (
  <div>
    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted mb-1">{label}</p>
    <div>{children}</div>
  </div>
);

export default RiskPage;