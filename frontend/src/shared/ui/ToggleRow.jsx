import React from 'react';
import { cn } from '../utils/cn';

const ToggleRow = ({ label, active, onClick, description, className }) => (
  <button
    onClick={onClick}
    className={cn(
      'flex w-full items-center justify-between border-b border-white/10 py-4 text-left last:border-b-0',
      className
    )}
  >
    <div className="flex-1 min-w-0">
      <span className="font-semibold text-white truncate">{label}</span>
      {description && <p className="mt-1 text-xs text-textMuted truncate">{description}</p>}
    </div>
    <span className={cn(
      'rounded-full px-3 py-1 text-xs font-bold transition-colors',
      active
        ? 'bg-accent/10 text-accent border border-accent/30'
        : 'bg-white/5 text-textMuted border border-white/10'
    )}>
      {active ? 'Enabled' : 'Disabled'}
    </span>
  </button>
);

ToggleRow.displayName = 'ToggleRow';

export { ToggleRow };