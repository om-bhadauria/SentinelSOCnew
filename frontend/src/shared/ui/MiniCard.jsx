import React from 'react';
import { cn } from '../utils/cn';

const MiniCard = ({ label, value, icon, trend, trendDirection, className }) => (
  <div className={cn('rounded-lg border border-white/10 bg-black/25 p-3', className)}>
    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-textMuted">{label}</p>
    <div className="mt-2 flex items-center justify-between">
      <p className="font-semibold text-white">{value}</p>
      {icon && <span className="text-accent">{icon}</span>}
    </div>
    {trend && (
      <p className={cn('mt-1 text-xs', trendDirection === 'up' ? 'text-success' : trendDirection === 'down' ? 'text-danger' : 'text-textMuted')}>
        {trend}
      </p>
    )}
  </div>
);

MiniCard.displayName = 'MiniCard';

export { MiniCard };