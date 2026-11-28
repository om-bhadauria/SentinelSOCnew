import React from 'react';
import { cn } from '../utils/cn';

const PageShell = ({ icon, title, subtitle, children, actions, className }) => (
  <div className={cn('flex flex-col gap-5 pb-20', className)}>
    <div className="flex items-start gap-3 border-l-2 border-accent pl-4">
      <div className="mt-1 text-accent">{icon}</div>
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="mt-1 text-sm text-textMuted">{subtitle}</p>
      </div>
      {actions && <div className="ml-auto flex items-center">{actions}</div>}
    </div>
    {children}
  </div>
);

PageShell.displayName = 'PageShell';

export { PageShell };