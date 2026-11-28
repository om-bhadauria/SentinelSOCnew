import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import useStore from '../store/useStore';
import { simulator } from '../lib/simulator';
import { Search, ShieldAlert, Cpu, Settings, LogOut, ChevronDown, Bell, HelpCircle, Command, Key, LayoutDashboard, AlertTriangle, Activity, Users, Link, ClipboardList, ChevronRight, X } from 'lucide-react';
import { cn } from '../shared/utils/cn';
import { Dropdown } from '../shared/ui/Dropdown';
import { Avatar, AvatarGroup } from '../shared/ui/Avatar';
import { Badge } from '../shared/ui/Badge';
import { Tooltip, TooltipTrigger, TooltipContent } from '../shared/ui/Tooltip';

const pageTitles = {
  '/': 'Security Operations Command',
  '/manual-review': 'Manual Review',
  '/blacklist': 'Blacklist',
  '/activity': 'Activity Explorer',
  '/alerts': 'Threat Alerts',
  '/incidents': 'Incidents',
  '/users': 'Users',
  '/single-user': 'Single User View',
  '/ip-addresses': 'IP Addresses',
  '/countries': 'Countries',
  '/networks': 'Networks',
  '/resources': 'Resources',
  '/field-history': 'Field History',
  '/rules': 'Rules',
  '/preset-rules': 'Preset Rules',
  '/api': 'SDKs & API',
  '/built-for': 'Built For',
  '/deployment': 'Deployment',
  '/settings': 'Settings',
  '/logbook': 'Logbook',
  '/risk': 'Users & Risk',
  '/scanner': 'URL Scanner',
  '/adaptive-auth': 'Adaptive Auth',
  '/behavior': 'Behavior Monitor',
  '/continuous-auth': 'Continuous Auth',
};

const breadcrumbMap = {
  '/': [],
  '/alerts': [{ label: 'Threat Alerts', href: '/alerts' }],
  '/incidents': [{ label: 'Incidents', href: '/incidents' }],
  '/risk': [{ label: 'Users & Risk', href: '/risk' }],
  '/scanner': [{ label: 'URL Scanner', href: '/scanner' }],
  '/adaptive-auth': [{ label: 'Adaptive Auth', href: '/adaptive-auth' }],
  '/behavior': [{ label: 'Behavior Monitor', href: '/behavior' }],
  '/continuous-auth': [{ label: 'Continuous Auth', href: '/continuous-auth' }],
  '/manual-review': [{ label: 'Product Security', href: '/manual-review' }, { label: 'Manual Review' }],
  '/blacklist': [{ label: 'Product Security', href: '/manual-review' }, { label: 'Blacklist' }],
  '/activity': [{ label: 'Product Security', href: '/manual-review' }, { label: 'Activity Explorer' }],
  '/users': [{ label: 'Product Security', href: '/manual-review' }, { label: 'Users' }],
  '/single-user': [{ label: 'Product Security', href: '/manual-review' }, { label: 'Single User' }],
  '/ip-addresses': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'IP Addresses' }],
  '/countries': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'Countries' }],
  '/networks': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'Networks' }],
  '/resources': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'Resources' }],
  '/field-history': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'Field History' }],
  '/rules': [{ label: 'Response & Review', href: '/rules' }, { label: 'Rules' }],
  '/preset-rules': [{ label: 'Response & Review', href: '/rules' }, { label: 'Preset Rules' }],
  '/api': [{ label: 'Intelligence', href: '/ip-addresses' }, { label: 'SDKs & API' }],
  '/built-for': [{ label: 'Admin & Tools', href: '/built-for' }, { label: 'Built For' }],
  '/deployment': [{ label: 'Admin & Tools', href: '/built-for' }, { label: 'Deployment' }],
  '/settings': [{ label: 'Admin & Tools', href: '/settings' }, { label: 'Settings' }],
  '/logbook': [{ label: 'Admin & Tools', href: '/settings' }, { label: 'Logbook' }],
};

const AppTopNav = ({ currentUser, onLogout, isSidebarCollapsed }) => {
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const location = useLocation();
  const simulationActive = useStore(state => state.simulationActive);
  const unreadNotifications = useStore(state => state.notifications.filter(n => !n.read).length);
  const notifications = useStore(state => state.notifications);

  const pageTitle = pageTitles[location.pathname] || 'Security Operations';
  const breadcrumbs = breadcrumbMap[location.pathname] || [];

  const searchRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(true);
      }
      if (e.key === 'Escape') {
        setIsCommandPaletteOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [isCommandPaletteOpen]);

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
  };

  const userMenuItems = [
    {
      label: 'Profile',
      icon: <Cpu size={14} />,
      value: 'profile',
      description: 'View and edit your profile',
    },
    {
      label: 'Preferences',
      icon: <Settings size={14} />,
      value: 'preferences',
      description: 'Manage your settings',
    },
    {
      label: 'Keyboard Shortcuts',
      icon: <Key size={14} />,
      value: 'shortcuts',
      description: 'View all shortcuts',
    },
    {
      label: 'Help & Docs',
      icon: <HelpCircle size={14} />,
      value: 'help',
      description: 'Documentation and support',
    },
    { divider: true },
    {
      label: 'Sign Out',
      icon: <LogOut size={14} />,
      value: 'logout',
      description: 'End your session',
    },
  ];

  const handleUserMenuSelect = (value) => {
    if (value === 'logout') {
      onLogout();
    } else if (value === 'preferences') {
      // Could open settings panel
    }
  };

  const notificationItems = notifications.slice(0, 5).map(notif => ({
    value: notif.id,
    label: notif.message,
    icon: (
      <Badge variant={notif.type} size="xs" dot>
        {notif.type.charAt(0).toUpperCase() + notif.type.slice(1)}
      </Badge>
    ),
    description: new Date(notif.timestamp).toLocaleTimeString(),
  }));

  return (
    <>
      <header className={cn(
        'h-16 w-full fixed top-0 left-0 right-0 glass-panel border-y-0 border-x-0 border-b',
        'flex items-center justify-between gap-4 px-3 md:px-4 lg:pr-6 z-30',
        'bg-[#090d13]/90 backdrop-blur-md transition-all duration-300',
        'pl-14',
        isSidebarCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-72'
      )}>
        <div className="hidden min-w-0 items-center gap-3 md:flex flex-1 min-w-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                className={cn(
                  'flex items-center gap-2 min-w-0 px-3 py-2 rounded-lg border border-white/10',
                  'bg-white/[0.03] text-textMuted hover:bg-white/[0.06] hover:text-white',
                  'transition-colors duration-fast text-sm font-medium',
                  'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent'
                )}
                aria-label="Open command palette (⌘K)"
              >
                <Command size={14} className="text-accent" />
                <span className="hidden sm:inline truncate">Search users, IPs, incidents...</span>
                <kbd className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono text-textDim bg-white/5 rounded border border-white/10">
                  <span>⌘</span>K
                </kbd>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="start" variant="rich" size="sm">
              <div className="p-2">
                <p className="font-semibold text-white">Command Palette</p>
                <p className="text-xs text-textMuted">Press <kbd className="px-1 bg-white/10 rounded">⌘K</kbd> to open</p>
              </div>
            </TooltipContent>
          </Tooltip>

          <div className="min-w-0 flex-1 md:max-w-md xl:max-w-lg">
            {breadcrumbs.length > 0 && (
              <nav className="flex items-center gap-1.5 mb-1 animate-slide-down-fade" aria-label="Breadcrumb">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => window.location.href = '/'}
                      className="p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors duration-fast"
                      aria-label="Go to Dashboard"
                    >
                      <LayoutDashboard size={14} />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" size="sm">Dashboard</TooltipContent>
                </Tooltip>
                {breadcrumbs.map((crumb, index) => (
                  <span key={crumb.href || index} className="flex items-center gap-1.5 animate-slide-down-fade stagger-1" style={{ animationDelay: `${index * 50}ms` }}>
                    <ChevronRight size={12} className="text-textDim" aria-hidden="true" />
                    {crumb.href ? (
                      <a href={crumb.href} className="text-xs text-textMuted hover:text-white transition-colors duration-fast truncate max-w-[140px] block">
                        {crumb.label}
                      </a>
                    ) : (
                      <span className="text-xs font-medium text-white truncate max-w-[140px] block">{crumb.label}</span>
                    )}
                  </span>
                ))}
              </nav>
            )}
            <h2 className="truncate text-sm font-semibold text-white animate-fade-in transition-colors duration-normal">{pageTitle}</h2>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1 md:gap-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => simulator.toggle()}
                aria-label={simulationActive ? 'Cyber Attack in progress — Click to stop' : 'Simulate Cyber Attack'}
                className={cn(
                  'flex items-center justify-center gap-1.5 px-2 md:px-3 py-2 rounded-md font-semibold text-[10px] md:text-sm',
                  'transition-all min-h-[40px] shadow-[0_0_15px_rgba(255,77,77,0.18)]',
                  'hover:shadow-[0_0_25px_rgba(255,77,77,0.35)] focus:outline-none focus:ring-2 focus:ring-danger',
                  simulationActive
                    ? 'bg-danger text-white animate-pulse border border-danger/50'
                    : 'bg-danger/20 hover:bg-red-600 text-white border border-danger/50'
                )}
              >
                <ShieldAlert size={16} className="md:w-[18px] md:h-[18px]" aria-hidden="true" />
                <span className="hidden sm:inline">{simulationActive ? 'Stop Simulation' : 'Simulate Cyber Attack'}</span>
                <span className="sm:hidden">{simulationActive ? 'Running...' : 'Simulate'}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center" variant="rich" size="sm">
              <div className="p-2 text-center">
                <p className="font-semibold text-white">{simulationActive ? 'Simulation Active' : 'Simulate Cyber Attack'}</p>
                <p className="text-xs text-textMuted">{simulationActive ? 'Click to stop the running attack simulation' : 'Launch a realistic attack scenario for testing'}</p>
              </div>
            </TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-1 md:gap-2 border-l border-border-subtle pl-2 md:pl-3 h-[40px]">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => simulator.simulateAttackSequence()}
                  disabled={simulationActive}
                  aria-label="Run Demo Attack Sequence"
                  className={cn(
                    'flex min-h-[36px] items-center gap-2 rounded-md border border-accent/30 bg-accent/10 px-2 py-1.5 text-[10px] font-semibold text-accent transition-all md:text-sm',
                    simulationActive
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-accent/20 cursor-pointer'
                  )}
                >
                  <span className="hidden sm:inline">{simulationActive ? 'Demo Executing...' : 'Run Scripted Demo'}</span>
                  <span className="sm:hidden">{simulationActive ? 'Running...' : 'Demo'}</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" align="center" size="sm">
                Run a pre-configured demo attack sequence
              </TooltipContent>
            </Tooltip>
          </div>

          <Tooltip>
            <TooltipTrigger asChild>
              <div className="relative">
                <Dropdown
                  items={notificationItems}
                  placeholder="Notifications"
                  value={null}
                  onChange={() => {}}
                  searchable={false}
                  className="relative"
                  itemRenderer={({ label, icon, description }) => (
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 shrink-0">{icon}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-white truncate">{label}</p>
                        <p className="text-[9px] text-textMuted font-mono">{description}</p>
                      </div>
                    </div>
                  )}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="end" variant="rich" size="sm">
              <div className="p-2 text-center">
                <p className="font-semibold text-white">Notifications</p>
                <p className="text-xs text-textMuted">{unreadNotifications} unread</p>
              </div>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setIsCommandPaletteOpen(true)}
                className="relative focus:outline-none focus:ring-2 focus:ring-accent rounded-full p-1.5 ml-1 text-textMuted hover:text-white hover:bg-white/5 transition-colors"
                aria-label="Open command palette (⌘K)"
              >
                <Command size={18} className="text-accent" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" align="center" size="sm">
              Command Palette <kbd className="px-1 bg-white/10 rounded ml-1">⌘K</kbd>
            </TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-1 md:gap-2 border-l border-border-subtle pl-2 md:pl-3 h-[40px]">
            <Dropdown
              items={userMenuItems}
              value={null}
              onChange={handleUserMenuSelect}
              searchable={false}
              className="relative"
              itemRenderer={({ label, icon, description, disabled }) => (
                <div className={cn('flex items-center gap-2', disabled && 'opacity-50')}>
                  {icon && <span className="shrink-0">{icon}</span>}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">{label}</p>
                    {description && <p className="text-[10px] text-textMuted">{description}</p>}
                  </div>
                </div>
              )}
            >
              <div className="flex items-center gap-2">
                <Avatar
                  name={currentUser?.name || 'Admin SOC'}
                  size="sm"
                  status="online"
                />
                <div className="hidden lg:block text-left">
                  <p className="font-medium text-white text-sm leading-tight">{currentUser?.name || 'Admin SOC'}</p>
                  <p className="text-[10px] text-textMuted">{currentUser?.role || 'Tier 3 Analyst'}</p>
                </div>
                <ChevronDown size={14} className="text-textMuted hidden lg:block" aria-hidden="true" />
              </div>
            </Dropdown>
          </div>
        </div>
      </header>

      {isCommandPaletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-3 md:pt-20 animate-fade-in" onClick={() => setIsCommandPaletteOpen(false)} role="dialog" aria-modal="true" aria-label="Command Palette">
          <div className="bg-black/50 backdrop-blur-sm w-full max-w-2xl animate-fade-in" onClick={e => e.stopPropagation()}>
            <div className="glass-panel-elevated rounded-xl border border-border-emphasis overflow-hidden animate-scale-in">
              <div className="p-4 border-b border-border-subtle flex items-center justify-between">
                <div className="relative flex-1">
                  <Command size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" aria-hidden="true" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={searchQuery}
                    onChange={handleSearch}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder="Type a command or search..."
                    className="w-full pl-10 pr-4 py-3 bg-surface-panel border border-border-subtle rounded-lg text-white text-sm placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setIsCommandPaletteOpen(false)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors"
                    aria-label="Close command palette"
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="mt-2 text-xs text-textMuted flex items-center gap-2 hidden md:flex">
                  <kbd className="px-1.5 py-0.5 bg-white/5 rounded border border-white/10 text-[9px] font-mono">⌘K</kbd>
                  <span>Open Command Palette</span>
                  <span className="text-textDim">|</span>
                  <span>Search workspace</span>
                  <span className="text-textDim">|</span>
                  <span>Navigate instantly</span>
                </p>
              </div>
              <div className="p-2 max-h-[60vh] overflow-y-auto">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-textMuted animate-fade-in">Quick Actions</div>
                <CommandPaletteItem label="Simulate Cyber Attack" description="Launch attack simulation" icon={<ShieldAlert size={14} className="text-danger" />} action={() => simulator.toggle()} staggerDelay={0} />
                <CommandPaletteItem label="Run Scripted Demo" description="Execute demo attack sequence" icon={<Activity size={14} className="text-accent" />} action={() => simulator.simulateAttackSequence()} staggerDelay={50} />
                <CommandPaletteItem label="Open Settings" description="Configure workspace preferences" icon={<Settings size={14} />} action={() => window.location.href = '/settings'} staggerDelay={100} />
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-textMuted mt-2 animate-fade-in">Navigation</div>
                <CommandPaletteItem label="Dashboard" description="Security Operations Command" icon={<LayoutDashboard size={14} />} action={() => window.location.href = '/'} staggerDelay={150} />
                <CommandPaletteItem label="Threat Alerts" description="Live detection feed" icon={<AlertTriangle size={14} className="text-warning" />} action={() => window.location.href = '/alerts'} staggerDelay={200} />
                <CommandPaletteItem label="Incidents" description="Correlated investigations" icon={<Activity size={14} />} action={() => window.location.href = '/incidents'} staggerDelay={250} />
                <CommandPaletteItem label="Users & Risk" description="Identity risk scoring" icon={<Users size={14} />} action={() => window.location.href = '/risk'} staggerDelay={300} />
                <CommandPaletteItem label="URL Scanner" description="Phishing URL analysis" icon={<LinkIcon size={14} />} action={() => window.location.href = '/scanner'} staggerDelay={350} />
                <CommandPaletteItem label="Manual Review" description="Account review queue" icon={<ClipboardList size={14} />} action={() => window.location.href = '/manual-review'} staggerDelay={400} />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const CommandPaletteItem = ({ label, description, icon, action, staggerDelay = 0 }) => (
  <button
    onClick={() => { action(); }}
    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm text-white hover:bg-white/5 transition-colors duration-fast focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-darkBg animate-slide-down-fade"
    style={{ animationDelay: `${staggerDelay}ms` }}
  >
    <span className="shrink-0 text-textMuted transition-transform hover:translate-x-1">{icon}</span>
    <div className="flex-1 min-w-0">
      <p className="font-medium truncate">{label}</p>
      <p className="text-[10px] text-textMuted truncate">{description}</p>
    </div>
    <ChevronRight size={12} className="text-textDim shrink-0 transition-transform hover:translate-x-1" aria-hidden="true" />
  </button>
);

export default AppTopNav;