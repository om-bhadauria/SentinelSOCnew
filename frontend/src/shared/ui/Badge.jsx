import { cn } from '../utils/cn';

const severityVariants = {
  critical: 'badge-critical',
  high: 'badge-high',
  medium: 'badge-medium',
  low: 'badge-low',
};

const statusVariants = {
  online: 'badge-online',
  warning: 'badge-warning',
  offline: 'badge-offline',
  success: 'badge-success',
};

const sizeVariants = {
  xs: 'px-1.5 py-0.5 text-[10px]',
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-sm',
  lg: 'px-3 py-1 text-base',
};

const Badge = ({
  variant = 'neutral',
  size = 'sm',
  className,
  children,
  dot,
  removable,
  onRemove,
  ...props
}) => {
  const isSeverity = ['critical', 'high', 'medium', 'low'].includes(variant);
  const isStatus = ['online', 'warning', 'offline', 'success'].includes(variant);

  let variantClass = '';
  if (isSeverity) {
    variantClass = severityVariants[variant];
  } else if (isStatus) {
    variantClass = statusVariants[variant];
  } else {
    variantClass = 'bg-white/5 text-white border-white/10';
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 font-semibold rounded-full border',
        'uppercase tracking-wider',
        sizeVariants[size],
        variantClass,
        removable && 'pr-1 cursor-pointer',
        className
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn(
            'rounded-full',
            size === 'xs' && 'w-1 h-1',
            size === 'sm' && 'w-1.5 h-1.5',
            size === 'md' && 'w-2 h-2',
            size === 'lg' && 'w-2.5 h-2.5'
          )}
          aria-hidden="true"
        />
      )}
      <span className="truncate">{children}</span>
      {removable && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove?.();
          }}
          className={cn(
            'ml-0.5 rounded-full p-0.5 hover:bg-white/10 transition-colors',
            size === 'xs' && 'w-4 h-4',
            size === 'sm' && 'w-5 h-5',
            size === 'md' && 'w-6 h-6',
            size === 'lg' && 'w-7 h-7'
          )}
          aria-label={`Remove ${children}`}
        >
          <svg
            className="w-3 h-3"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </span>
  );
};

export { Badge };