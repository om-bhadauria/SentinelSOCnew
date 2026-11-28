import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import useStore from '../store/useStore';
import { cn } from '../shared/utils/cn';
import {
  Activity,
  AlertTriangle,
  Ban,
  BookOpen,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Database,
  FileClock,
  Fingerprint,
  Globe2,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Link as LinkIcon,
  ListChecks,
  Menu,
  Network,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent } from '../shared/ui/Tooltip';

const SIDEBAR_WIDTH_EXPANDED = 'w-72';
const SIDEBAR_WIDTH_COLLAPSED = 'w-[4.5rem]';

const AppSidebar = ({ isCollapsed, onToggleCollapse }) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    command: true,
    identity: true,
    intelligence: true,
    response: false,
    admin: false,
  });

  const activeThreats = useStore(state => state.metrics.activeThreats);
  const incidentsCount = useStore(state => state.metrics.totalIncidents);
  const reviewCount = useStore(state => state.reviewQueue.length);

  const location = useLocation();

  const groups = [
    {
      id: 'command',
      label: 'Command Center',
      icon: <LayoutDashboard size={16} />,
      items: [
        { to: '/', icon: <LayoutDashboard size={16} />, label: 'Dashboard', exact: true },
        { to: '/alerts', icon: <AlertTriangle size={16} />, label: 'Threat Alerts', badge: activeThreats, badgeVariant: activeThreats > 10 ? 'critical' : activeThreats > 0 ? 'warning' : 'default' },
        { to: '/incidents', icon: <Activity size={16} />, label: 'Incidents', badge: incidentsCount },
        { to: '/activity', icon: <ListChecks size={16} />, label: 'Activity Feed' },
      ],
    },
    {
      id: 'identity',
      label: 'Identity Security',
      icon: <Users size={16} />,
      items: [
        { to: '/risk', icon: <Users size={16} />, label: 'Users & Risk' },
        { to: '/adaptive-auth', icon: <ShieldAlert size={16} />, label: 'Adaptive Auth' },
        { to: '/behavior', icon: <Activity size={16} />, label: 'Behavior Monitor' },
        { to: '/continuous-auth', icon: <Fingerprint size={16} />, label: 'Continuous Auth' },
      ],
    },
    {
      id: 'intelligence',
      label: 'Threat Intelligence',
      icon: <Globe2 size={16} />,
      items: [
        { to: '/scanner', icon: <LinkIcon size={16} />, label: 'URL Scanner' },
        { to: '/ip-addresses', icon: <Server size={16} />, label: 'IP Addresses' },
        { to: '/countries', icon: <Globe2 size={16} />, label: 'Countries' },
        { to: '/networks', icon: <Wifi size={16} />, label: 'Networks' },
        { to: '/resources', icon: <Database size={16} />, label: 'Resources' },
        { to: '/field-history', icon: <FileClock size={16} />, label: 'Field History' },
      ],
    },
    {
      id: 'response',
      label: 'Response & Review',
      icon: <Shield size={16} />,
      items: [
        { to: '/manual-review', icon: <ClipboardList size={16} />, label: 'Manual Review', badge: reviewCount },
        { to: '/blacklist', icon: <Ban size={16} />, label: 'Blacklist', badge: 3 },
        { to: '/rules', icon: <Network size={16} />, label: 'Rules' },
        { to: '/preset-rules', icon: <Shield size={16} />, label: 'Preset Rules' },
      ],
    },
    {
      id: 'admin',
      label: 'Admin & Tools',
      icon: <Settings size={16} />,
      items: [
        { to: '/settings', icon: <Settings size={16} />, label: 'Settings' },
        { to: '/logbook', icon: <BookOpen size={16} />, label: 'Logbook' },
        { to: '/built-for', icon: <Box size={16} />, label: 'Built For' },
        { to: '/deployment', icon: <HardDrive size={16} />, label: 'Deployment' },
        { to: '/api', icon: <KeyRound size={16} />, label: 'SDKs & API' },
      ],
    },
  ];

  const toggleGroup = (id) => setOpenGroups(prev => ({ ...prev, [id]: !prev[id] }));

  const isItemActive = (to, exact = false) => {
    if (exact) return location.pathname === to;
    return location.pathname.startsWith(to) && to !== '/';
  };

  const handleMobileItemClick = () => setIsMobileOpen(false);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width >= 1024) {
        setIsMobileOpen(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const renderBadge = (count, variant = 'default') => {
    if (!count && count !== 0) return null;
    const variants = {
      default: 'bg-accent/20 text-accent border-accent/30',
      warning: 'bg-warning/20 text-warning border-warning/30',
      critical: 'bg-danger/20 text-danger border-danger/30',
    };
    return (
      <span
        className={cn(
          'ml-2 shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full',
          variants[variant]
        )}
        aria-label={`${count} items`}
      >
        {count > 99 ? '99+' : count}
      </span>
    );
  };

  const NavGroup = ({ group, isOpen, onToggle }) => {
    const [isAnimating, setIsAnimating] = useState(false);
    
    const handleToggle = () => {
      setIsAnimating(true);
      onToggle();
      setTimeout(() => setIsAnimating(false), 300);
    };

    return (
      <div className="mb-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={handleToggle}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors',
                'hover:bg-white/[0.04] hover:text-white',
                isCollapsed && 'justify-center px-2'
              )}
              aria-expanded={isOpen}
              aria-controls={`nav-group-${group.id}`}
            >
              <div className={cn('flex items-center gap-3', isCollapsed && 'justify-center')}>
                <span className="shrink-0 opacity-90" aria-hidden="true">{group.icon}</span>
                {!isCollapsed && <span className="truncate">{group.label}</span>}
              </div>
              {!isCollapsed && (
                <ChevronDown size={14} className={cn('transition-transform duration-200 ease-out shrink-0', isOpen && 'rotate-180')} aria-hidden="true" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" align="center" variant="rich" size="sm">
            {group.label}
          </TooltipContent>
        </Tooltip>
        {!isCollapsed && (
          <div
            id={`nav-group-${group.id}`}
            role="group"
            aria-label={`${group.label} navigation`}
            className={cn(
              'overflow-hidden transition-all duration-300 ease-out',
              isOpen ? 'max-h-[50vh] opacity-100 mt-1' : 'max-h-0 opacity-0 mt-0'
            )}
            style={{ 
              paddingLeft: isOpen ? '0.5rem' : '0.5rem',
            }}
          >
            <div className={cn(
              'flex flex-col gap-0.5',
              isAnimating ? 'animate-slide-up-fade' : ''
            )}>
              {group.items.map((item, index) => (
                <NavItem 
                  key={item.to} 
                  {...item} 
                  onClick={handleMobileItemClick} 
                  isActive={isItemActive(item.to, item.exact)} 
                  staggerDelay={index * 30}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const NavItem = ({ to, icon, label, badge, badgeVariant, onClick, isActive, exact, staggerDelay = 0 }) => {
    const isActiveRoute = isActive;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <NavLink
            to={to}
            onClick={onClick}
            end={exact}
            className={({ isActive }) => cn(
              'group flex w-full items-center justify-between rounded-lg px-3 py-2.5 transition-all duration-200 ease-out cursor-pointer',
              'hover:-translate-x-0.5',
              isCollapsed ? 'justify-center px-2' : '',
              isActive || isActiveRoute
                ? 'bg-accent/10 text-white border border-accent/25 shadow-[inset_3px_0_0_rgba(0,255,204,0.85)]'
                : 'border border-transparent text-textMuted hover:bg-white/[0.055] hover:text-white'
            )}
            aria-current={isActive || isActiveRoute ? 'page' : undefined}
            style={{ animationDelay: `${staggerDelay}ms` }}
          >
            <div className={cn('flex min-w-0 items-center gap-3', isCollapsed && 'justify-center')}>
              <span className={cn('shrink-0 opacity-90 group-hover:opacity-100 transition-opacity duration-200', isCollapsed && 'ml-0')} aria-hidden="true">{icon}</span>
              {!isCollapsed && <span className="truncate text-sm font-medium">{label}</span>}
            </div>
            {!isCollapsed && renderBadge(badge, badgeVariant)}
          </NavLink>
        </TooltipTrigger>
        <TooltipContent side="right" align="center" variant="default" size="sm">
          {label}
        </TooltipContent>
      </Tooltip>
    );
  };

  const handleToggleCollapse = () => {
    onToggleCollapse(prev => !prev);
    if (!isCollapsed) {
      setOpenGroups({
        command: false,
        identity: false,
        intelligence: false,
        response: false,
        admin: false,
      });
    }
  };

  const sidebarClasses = cn(
    'h-screen glass-panel border-y-0 border-l-0 border-r flex flex-col fixed left-0 top-0 z-40',
    'transition-all duration-300 ease-out',
    isCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED,
    isMobileOpen ? 'translate-x-0 animate-slide-in' : '-translate-x-full lg:translate-x-0',
    'bg-[#090d13]/95 lg:bg-[#090d13]/82'
  );

  return (
    <>
      <button
        onClick={() => setIsMobileOpen(true)}
        className={cn(
          'lg:hidden fixed top-4 left-4 z-50 p-2 glass-panel rounded-lg text-white cursor-pointer',
          'shadow-lg hover:bg-white/[0.05] transition-colors'
        )}
        aria-label="Open navigation menu"
        aria-expanded={isMobileOpen}
        aria-controls="sidebar-drawer"
      >
        <Menu size={20} />
      </button>

      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-40 backdrop-blur-sm cursor-pointer animate-fade-in"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
          role="presentation"
        />
      )}

      <aside
        id="sidebar-drawer"
        className={sidebarClasses}
        aria-label="Main navigation"
        role="navigation"
      >
        <div className={cn(
          'pt-4 pb-4 border-b border-white/10 transition-all duration-300',
          isCollapsed ? 'px-2 flex flex-col items-center gap-2' : 'px-4 flex items-center justify-between'
        )}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/25 bg-accent/10 shrink-0">
                  <Shield className="text-accent w-6 h-6" aria-hidden="true" />
                </div>
                {!isCollapsed && (
                  <div className="min-w-0">
                    <h1 className="text-lg font-bold tracking-wider text-white truncate">Sentinel<span className="text-accent">SOC</span></h1>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-textMuted">Security Console</p>
                  </div>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" variant="rich" size="sm">
              <div className="text-center">
                <p className="font-semibold text-white">SentinelSOC</p>
                <p className="text-xs text-textMuted">Security Operations Center</p>
              </div>
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleToggleCollapse}
                className={cn(
                  'p-1.5 rounded-lg text-textMuted hover:text-white hover:bg-white/5 transition-colors focus:outline-none focus:ring-2 focus:ring-accent cursor-pointer',
                  isCollapsed ? 'w-full flex items-center justify-center' : 'ml-auto'
                )}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!isCollapsed}
              >
                {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" size="sm">
              {isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </TooltipContent>
          </Tooltip>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-2 py-2 scrollbar-thin" aria-label="Main Navigation">
          {groups.map(group => (
            <NavGroup
              key={group.id}
              group={group}
              isOpen={openGroups[group.id] && !isCollapsed}
              onToggle={() => toggleGroup(group.id)}
            />
          ))}
        </nav>

        <div className={cn('p-3 shrink-0 border-t border-white/10', isCollapsed && 'px-2')}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className={cn('rounded-xl border p-3', isCollapsed && 'text-center')}>
                {!isCollapsed && (
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted">System Status</span>
                    <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgba(0,255,204,0.8)] animate-pulse" aria-hidden="true" />
                  </div>
                )}
                <div className={cn('grid grid-cols-2 gap-2 text-[10px]', isCollapsed && 'grid-cols-1 gap-1')}>
                  <div className={cn('flex items-center justify-between', isCollapsed && 'py-1')}>
                    <span className="text-textMuted truncate">Mode</span>
                    {!isCollapsed && <span className="text-right font-semibold text-accent">Online</span>}
                  </div>
                  <div className={cn('flex items-center justify-between', isCollapsed && 'py-1')}>
                    <span className="text-textMuted truncate">Version</span>
                    {!isCollapsed && <span className="text-right font-mono text-accent">v2.1.0</span>}
                  </div>
                  {isCollapsed && (
                    <div className="pt-2 border-t border-white/10" />
                  )}
                  {!isCollapsed && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-textMuted">Threats</span>
                        <span className="text-right font-semibold text-danger">{activeThreats}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-textMuted">Incidents</span>
                        <span className="text-right font-semibold text-warning">{incidentsCount}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" align="center" variant="rich" size="sm">
              <div className="text-center p-2">
                <p className="font-semibold text-white mb-1">System Status</p>
                <p className="text-xs text-textMuted">Online • v2.1.0</p>
                <div className="mt-2 flex justify-center gap-4 text-[11px]">
                  <span className="flex items-center gap-1 text-danger"><span className="h-1.5 w-1.5 rounded-full bg-danger" /> {activeThreats} Active</span>
                  <span className="flex items-center gap-1 text-warning"><span className="h-1.5 w-1.5 rounded-full bg-warning" /> {incidentsCount} Incidents</span>
                </div>
              </div>
            </TooltipContent>
          </Tooltip>
        </div>
      </aside>
    </>
  );
};

export default AppSidebar;