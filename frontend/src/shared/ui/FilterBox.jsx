import React from 'react';
import { cn } from '../utils/cn';

const FilterBox = ({ value, className }) => (
  <div className={cn('flex min-h-[44px] items-center rounded-lg border border-panel-border bg-black/35 px-4 font-mono text-sm text-gray-300', className)}>
    {value}
  </div>
);

FilterBox.displayName = 'FilterBox';

export { FilterBox };