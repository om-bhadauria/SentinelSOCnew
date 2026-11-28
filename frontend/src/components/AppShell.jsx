import React, { useState, useEffect } from 'react';
import AppSidebar from './AppSidebar';
import AppTopNav from './AppTopNav';
import { cn } from '../shared/utils/cn';
import { useSocket } from '../hooks/useSocket';
import { ConnectionStatus } from '../shared/ui';

const SIDEBAR_WIDTH_EXPANDED = 'w-72';
const SIDEBAR_WIDTH_COLLAPSED = 'w-[4.5rem]';

const AppShell = ({ currentUser, onLogout, children }) => {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sentinelsoc_sidebar_collapsed');
      return saved === 'true';
    }
    return false;
  });
  const { connected, reconnecting, connectionError, connect } = useSocket();

  useEffect(() => {
    if (currentUser) {
      connect();
    }
  }, [currentUser, connect]);

  useEffect(() => {
    localStorage.setItem('sentinelsoc_sidebar_collapsed', isSidebarCollapsed.toString());
  }, [isSidebarCollapsed]);

  return (
    <div className={cn('min-h-screen text-textMain flex', 'bg-gradient-to-br from-[#080b10] via-[#0f1115] to-[#10141b]')}>
      <AppSidebar
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={setIsSidebarCollapsed}
      />

      <div className={cn(
        'flex-1 flex flex-col min-w-0',
        'transition-all duration-300 ease-out'
      )}>
        <AppTopNav
          currentUser={currentUser}
          onLogout={onLogout}
          isSidebarCollapsed={isSidebarCollapsed}
        />

        <main className={cn(
          'flex-1 overflow-y-auto',
          'pt-16',
          'p-3 sm:p-4 md:p-6 lg:p-8',
          'ml-0',
          isSidebarCollapsed 
            ? 'lg:ml-[4.5rem]' 
            : 'lg:ml-72',
          'transition-all duration-300 ease-out'
        )}>
          <div className="xl:max-w-[1920px] mx-auto w-full min-h-[calc(100vh-4rem)]">
            <div className="fixed top-4 right-4 z-50">
              <ConnectionStatus 
                connected={connected} 
                reconnecting={reconnecting} 
                connectionError={connectionError} 
              />
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppShell;