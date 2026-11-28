import { cn } from '../utils/cn';

const Progress = ({
  value = 0,
  max = 100,
  variant = 'default',
  size = 'default',
  showLabel = false,
  label,
  className,
  'aria-label': ariaLabel,
  ...props
}) => {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  const variantColors = {
    default: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    critical: 'bg-danger',
    high: 'bg-[var(--color-severity-high)]',
    medium: 'bg-warning',
    low: 'bg-accent',
  };

  const sizeClasses = {
    sm: 'h-1.5',
    default: 'h-2',
    lg: 'h-3',
    xl: 'h-4',
  };

  const getVariant = (val) => {
    if (variant !== 'default') return variant;
    const pct = (val / max) * 100;
    if (pct >= 70) return 'critical';
    if (pct >= 50) return 'high';
    if (pct >= 30) return 'medium';
    return 'low';
  };

  const currentVariant = getVariant(value);
  const colorClass = variantColors[currentVariant] || variantColors.default;

  return (
    <div className={cn('w-full', className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={ariaLabel || label} {...props}>
      <div className={cn('w-full bg-gray-700 rounded-full overflow-hidden', sizeClasses[size])}>
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            colorClass
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {(showLabel || label) && (
        <div className="flex items-center justify-between mt-1.5">
          <span className="text-xs font-medium text-textMuted">{label || `${Math.round(percentage)}%`}</span>
          {showLabel && <span className="text-xs font-mono font-bold text-white">{Math.round(percentage)}%</span>}
        </div>
      )}
    </div>
  );
};

Progress.displayName = 'Progress';

export { Progress };