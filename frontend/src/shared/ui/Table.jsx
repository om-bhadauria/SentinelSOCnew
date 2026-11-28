import { forwardRef, useState, useEffect } from 'react';
import { cn } from '../utils/cn';
import { ChevronUp, ChevronDown } from 'lucide-react';

const Table = forwardRef(
  ({ className, children, density = 'comfortable', responsive = true, ...props }, ref) => {
    const densityClasses = {
      compact: 'text-xs sm:text-sm',
      comfortable: 'text-sm',
      spacious: 'text-base',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'w-full glass-panel',
          responsive && 'overflow-x-auto',
          densityClasses[density],
          className
        )}
        {...props}
      >
        <div className={cn(responsive && 'min-w-max')}>
          <table className="w-full border-collapse" role="grid">
            {children}
          </table>
        </div>
      </div>
    );
  }
);

Table.displayName = 'Table';

const TableHeader = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <thead
        ref={ref}
        className={cn('bg-surface-panel border-b border-border-subtle', className)}
        {...props}
      >
        {children}
      </thead>
    );
  }
);

TableHeader.displayName = 'TableHeader';

const TableBody = forwardRef(
  ({ className, children, striped = false, ...props }, ref) => {
    return (
      <tbody
        ref={ref}
        className={cn(
          'divide-y divide-border-subtle',
          striped && 'even:bg-white/[0.02]',
          className
        )}
        {...props}
      >
        {children}
      </tbody>
    );
  }
);

TableBody.displayName = 'TableBody';

const TableRow = forwardRef(
  ({
    className,
    children,
    selected = false,
    clickable = false,
    staggerDelay = 0,
    ...props
  }, ref) => {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
      const timer = setTimeout(() => setIsVisible(true), staggerDelay);
      return () => clearTimeout(timer);
    }, [staggerDelay]);

    return (
      <tr
        ref={ref}
        className={cn(
          'transition-all duration-200 ease-out',
          selected && 'bg-primary-muted',
          clickable && 'cursor-pointer hover:bg-white/5 hover:shadow-[inset_4px_0_0_rgba(0,255,204,0.3)]',
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
          className
        )}
        style={{ transitionDelay: `${staggerDelay}ms` }}
        role="row"
        {...props}
      >
        {children}
      </tr>
    );
  }
);

TableRow.displayName = 'TableRow';

const TableHead = forwardRef(
  ({
    className,
    children,
    align = 'left',
    sortable = false,
    sortDirection,
    onSort,
    density = 'comfortable',
    ...props
  }, ref) => {
    const padding = {
      compact: 'px-2 py-1.5 sm:px-3',
      comfortable: 'px-3 py-2 sm:px-4',
      spacious: 'px-4 py-3 sm:px-5',
    };

    const alignClasses = {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right',
    };

    const handleClick = () => {
      if (sortable && onSort) {
        onSort();
      }
    };

    return (
      <th
        ref={ref}
        scope="col"
        className={cn(
          'font-medium text-textSecondary uppercase tracking-wider whitespace-nowrap',
          alignClasses[align],
          padding[density],
          sortable && 'cursor-pointer select-none hover:text-white',
          sortable && 'transition-colors duration-fast',
          className
        )}
        aria-sort={sortDirection ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
        onClick={handleClick}
        {...props}
      >
        <div className="flex items-center gap-1.5">
          {children}
          {sortable && (
            <span className="flex-shrink-0" aria-hidden="true">
              {sortDirection === 'asc' ? (
                <ChevronUp className="w-4 h-4 text-accent" />
              ) : sortDirection === 'desc' ? (
                <ChevronDown className="w-4 h-4 text-accent" />
              ) : (
                <div className="w-4 h-4 flex items-center justify-center">
                  <ChevronUp className="w-3 h-3 text-textMuted" />
                  <ChevronDown className="w-3 h-3 text-textMuted" />
                </div>
              )}
            </span>
          )}
        </div>
      </th>
    );
  }
);

TableHead.displayName = 'TableHead';

const TableCell = forwardRef(
  ({
    className,
    children,
    align = 'left',
    density = 'comfortable',
    monospace = false,
    truncate = false,
    ...props
  }, ref) => {
    const padding = {
      compact: 'px-2 py-1.5 sm:px-3',
      comfortable: 'px-3 py-2 sm:px-4',
      spacious: 'px-4 py-3 sm:px-5',
    };

    const alignClasses = {
      left: 'text-left',
      center: 'text-center',
      right: 'text-right',
    };

    return (
      <td
        ref={ref}
        className={cn(
          'text-white whitespace-nowrap',
          alignClasses[align],
          padding[density],
          monospace && 'font-mono',
          truncate && 'truncate max-w-[200px] sm:max-w-[300px]',
          className
        )}
        role="gridcell"
        {...props}
      >
        {children}
      </td>
    );
  }
);

TableCell.displayName = 'TableCell';

const TableFooter = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <tfoot
        ref={ref}
        className={cn('bg-surface-panel border-t border-border-subtle font-medium', className)}
        {...props}
      >
        {children}
      </tfoot>
    );
  }
);

TableFooter.displayName = 'TableFooter';

const TableCaption = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <caption
        ref={ref}
        className={cn('px-4 py-2 text-sm text-textMuted text-left', className)}
        {...props}
      >
        {children}
      </caption>
    );
  }
);

TableCaption.displayName = 'TableCaption';

const TableEmpty = ({ className, message = 'No data available', icon, ...props }) => {
  return (
    <tr {...props}>
      <td
        colSpan={99}
        className={cn(
          'px-4 py-12 text-center text-textMuted',
          className
        )}
      >
        <div className="flex flex-col items-center gap-3">
          {icon && (
            <div className="w-12 h-12 text-textDim" aria-hidden="true">
              {icon}
            </div>
          )}
          <span>{message}</span>
        </div>
      </td>
    </tr>
  );
};

const TableSkeleton = ({ rows = 5, columns = 4, density = 'comfortable' }) => {
  const padding = {
    compact: 'px-2 py-1.5 sm:px-3',
    comfortable: 'px-3 py-2 sm:px-4',
    spacious: 'px-4 py-3 sm:px-5',
  };

  return (
    <tbody>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="animate-pulse">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <td key={colIndex} className={cn('text-white', padding[density])}>
              <div className="h-4 bg-white/10 rounded w-3/4 animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
};

export {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableFooter,
  TableCaption,
  TableEmpty,
  TableSkeleton,
};