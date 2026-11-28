import { forwardRef } from 'react';
import { cn } from '../utils/cn';

const Skeleton = forwardRef(
  ({
    variant = 'text',
    width,
    height,
    className,
    animated = true,
    animation = 'pulse',
    count,
    ...props
  }, ref) => {
    const baseStyles = 'bg-white/10 rounded transition-opacity duration-fast';
    
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    const renderSkeleton = () => {
      const skeletonElement = (
        <div
          ref={ref}
          className={cn(
            baseStyles,
            animationClasses[animation],
            variant === 'text' && 'h-4',
            variant === 'circular' && 'rounded-full',
            variant === 'rectangular' && 'rounded-lg',
            className
          )}
          style={{
            width: width || (variant === 'text' ? '100%' : undefined),
            height: height || (variant === 'circular' || variant === 'rectangular' ? undefined : '1rem'),
            ...(variant === 'circular' && { width: width || '3rem', height: height || '3rem' }),
            ...(variant === 'rectangular' && { width: width || '100%', height: height || '4rem' }),
          }}
          aria-hidden="true"
          {...props}
        />
      );

      if (count && count > 1) {
        return (
          <div className={cn('space-y-2', className)} role="status" aria-label="Loading content">
            {Array.from({ length: count }).map((_, index) => (
              <div
                key={index}
                className={cn(
                  baseStyles,
                  animationClasses[animation],
                  variant === 'text' && 'h-4',
                  variant === 'circular' && 'rounded-full',
                  variant === 'rectangular' && 'rounded-lg'
                )}
                style={{
                  width: width || (variant === 'text' ? '100%' : undefined),
                  height: height || (variant === 'circular' || variant === 'rectangular' ? undefined : '1rem'),
                  ...(variant === 'circular' && { width: width || '3rem', height: height || '3rem' }),
                  ...(variant === 'rectangular' && { width: width || '100%', height: height || '4rem' }),
                }}
                aria-hidden="true"
              />
            ))}
          </div>
        );
      }

      return skeletonElement;
    };

    return renderSkeleton();
  }
);

Skeleton.displayName = 'Skeleton';

const SkeletonText = forwardRef(
  ({
    lines = 3,
    lineHeight = 'h-4',
    spacing = 'space-y-2',
    width = '100%',
    lastLineWidth = '60%',
    className,
    animated = true,
    animation = 'pulse',
    ...props
  }, ref) => {
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    return (
      <div
        ref={ref}
        className={cn('space-y-2', spacing, className)}
        role="status"
        aria-label="Loading text content"
        {...props}
      >
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={cn(
              'bg-white/10 rounded',
              lineHeight,
              animationClasses[animation],
              index === lines - 1 && 'w-[60%]',
              index === lines - 1 && lastLineWidth
            )}
            style={{ width: index === lines - 1 ? lastLineWidth : width }}
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }
);

SkeletonText.displayName = 'SkeletonText';

const SkeletonCard = forwardRef(
  ({
    className,
    animated = true,
    animation = 'pulse',
    showHeader = true,
    showAvatar = false,
    showActions = false,
    lineCount = 3,
    ...props
  }, ref) => {
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'glass-panel p-5 space-y-4',
          className
        )}
        role="status"
        aria-label="Loading card content"
        {...props}
      >
        {(showHeader || showAvatar) && (
          <div className={cn('flex items-center gap-3', animationClasses[animation])}>
            {showAvatar && (
              <div className="w-10 h-10 rounded-full bg-white/10" aria-hidden="true" />
            )}
            {showHeader && (
              <div className="flex-1 space-y-1">
                <div className="h-4 w-3/4 bg-white/10 rounded" aria-hidden="true" />
                <div className="h-3 w-1/2 bg-white/10 rounded" aria-hidden="true" />
              </div>
            )}
          </div>
        )}
        <div className={cn('space-y-2', animationClasses[animation])}>
          {Array.from({ length: lineCount }).map((_, index) => (
            <div
              key={index}
              className={cn(
                'h-4 bg-white/10 rounded',
                index === lineCount - 1 && 'w-3/4'
              )}
              aria-hidden="true"
            />
          ))}
        </div>
        {showActions && (
          <div className={cn('flex items-center justify-end gap-2 pt-2 border-t border-border-subtle', animationClasses[animation])}>
            <div className="h-8 w-20 bg-white/10 rounded-lg" aria-hidden="true" />
            <div className="h-8 w-20 bg-primary-muted rounded-lg" aria-hidden="true" />
          </div>
        )}
      </div>
    );
  }
);

SkeletonCard.displayName = 'SkeletonCard';

const SkeletonTable = forwardRef(
  ({
    rows = 5,
    columns = 4,
    className,
    animated = true,
    animation = 'pulse',
    showHeader = true,
    rowHeight = 'h-10',
    ...props
  }, ref) => {
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    const columnWidths = [
      'w-1/4',
      'w-1/3',
      'w-1/5',
      'w-1/6',
      'w-1/4',
      'w-1/3',
      'w-1/5',
      'w-1/4',
    ];

    return (
      <div
        ref={ref}
        className={cn('glass-panel overflow-hidden', className)}
        role="status"
        aria-label="Loading table data"
        {...props}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse" role="table">
            {showHeader && (
              <thead className="bg-surface-panel border-b border-border-subtle">
                <tr role="row">
                  {Array.from({ length: columns }).map((_, colIndex) => (
                    <th
                      key={colIndex}
                      scope="col"
                      className={cn('px-4 py-3 text-left', animationClasses[animation])}
                      aria-hidden="true"
                    >
                      <div
                        className={cn(
                          'h-4 bg-white/10 rounded',
                          columnWidths[colIndex] || 'w-1/3'
                        )}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody className="divide-y divide-border-subtle">
              {Array.from({ length: rows }).map((_, rowIndex) => (
                <tr key={rowIndex} role="row">
                  {Array.from({ length: columns }).map((_, colIndex) => (
                    <td
                      key={colIndex}
                      className={cn('px-4', rowHeight, animationClasses[animation])}
                      role="gridcell"
                      aria-hidden="true"
                    >
                      <div
                        className={cn(
                          'h-4 bg-white/10 rounded',
                          columnWidths[colIndex] || 'w-1/3'
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
);

SkeletonTable.displayName = 'SkeletonTable';

const SkeletonChart = forwardRef(
  ({
    className,
    animated = true,
    animation = 'wave',
    height = 'h-64',
    showAxes = true,
    showGrid = true,
    ...props
  }, ref) => {
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    return (
      <div
        ref={ref}
        className={cn('glass-panel p-5', height, className)}
        role="status"
        aria-label="Loading chart data"
        {...props}
      >
        {showGrid && (
          <div className={cn('absolute inset-0 grid grid-cols-5 grid-rows-4 gap-0 opacity-20', animationClasses[animation])}>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="border-r border-white/10" />
            ))}
            {[...Array(4)].map((_, i) => (
              <div key={i} className="border-t border-white/10" />
            ))}
          </div>
        )}
        <div className={cn('relative h-full flex items-end justify-between gap-1 px-2 pb-2', animationClasses[animation])}>
          {[40, 65, 35, 80, 55, 90, 45, 70].map((h, i) => (
            <div
              key={i}
              className="bg-accent/50 rounded-t transition-all duration-500"
              style={{ width: '10%', height: `${h}%` }}
              aria-hidden="true"
            />
          ))}
        </div>
        {showAxes && (
          <div className={cn('absolute bottom-0 left-0 right-0 h-8 flex items-end justify-between px-2', animationClasses[animation])}>
            <div className="w-1/5 h-px bg-white/10" />
            <div className="w-1/5 h-px bg-white/10" />
            <div className="w-1/5 h-px bg-white/10" />
            <div className="w-1/5 h-px bg-white/10" />
            <div className="w-1/5 h-px bg-white/10" />
          </div>
        )}
      </div>
    );
  }
);

SkeletonChart.displayName = 'SkeletonChart';

const SkeletonList = forwardRef(
  ({
    items = 5,
    className,
    animated = true,
    animation = 'pulse',
    showAvatar = true,
    showAction = false,
    lineCount = 2,
    ...props
  }, ref) => {
    const animationClasses = {
      pulse: animated && 'animate-pulse',
      wave: animated && 'animate-[shimmer_1.5s_ease-in-out_infinite]',
      none: '',
    };

    return (
      <div
        ref={ref}
        className={cn('space-y-3', className)}
        role="status"
        aria-label="Loading list items"
        {...props}
      >
        {Array.from({ length: items }).map((_, index) => (
          <div
            key={index}
            className={cn('glass-panel p-4 flex items-center gap-4', animationClasses[animation])}
          >
            {showAvatar && (
              <div className="w-12 h-12 rounded-full bg-white/10 flex-shrink-0" aria-hidden="true" />
            )}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-4 w-1/3 bg-white/10 rounded" aria-hidden="true" />
              {Array.from({ length: lineCount }).map((_, lineIndex) => (
                <div
                  key={lineIndex}
                  className={cn(
                    'h-3 bg-white/10 rounded',
                    lineIndex === lineCount - 1 && 'w-1/2'
                  )}
                  aria-hidden="true"
                />
              ))}
            </div>
            {showAction && (
              <div className="h-8 w-20 bg-white/10 rounded-lg flex-shrink-0" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    );
  }
);

SkeletonList.displayName = 'SkeletonList';

export {
  Skeleton,
  SkeletonText,
  SkeletonCard,
  SkeletonTable,
  SkeletonChart,
  SkeletonList,
};