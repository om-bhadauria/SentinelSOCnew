import { forwardRef, useEffect, useState } from 'react';
import { cn } from '../utils/cn';

const KPICard = forwardRef(
  ({
    icon,
    title,
    value,
    trend,
    trendDirection,
    variant = 'default',
    size = 'md',
    className,
    loading = false,
    error = null,
    staggerDelay = 0,
    ...props
  }, ref) => {
    const sizeClasses = {
      sm: 'p-3 gap-2 sm:p-4',
      md: 'p-4 gap-3 sm:p-5',
      lg: 'p-5 gap-4 sm:p-6',
    };

    const variantClasses = {
      default: 'bg-white/[0.03] border-white/10',
      primary: 'bg-accent/10 border-accent/20',
      warning: 'bg-warning/10 border-warning/20',
      danger: 'bg-danger/10 border-danger/20',
      success: 'bg-success/10 border-success/20',
      info: 'bg-blue-500/10 border-blue-500/20',
    };

    const trendColorClasses = {
      up: 'text-success',
      down: 'text-danger',
      neutral: 'text-textMuted',
    };

    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
      const timer = setTimeout(() => setIsVisible(true), staggerDelay);
      return () => clearTimeout(timer);
    }, [staggerDelay]);

    if (loading) {
      return (
        <div
          ref={ref}
          className={cn('glass-panel animate-pulse', sizeClasses[size], className)}
          {...props}
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 sm:w-32 bg-white/10 rounded" />
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-white/10 rounded" />
          </div>
          <div className="mt-4 h-8 w-32 sm:w-40 bg-white/10 rounded" />
          <div className="mt-4 h-3 w-20 sm:w-24 bg-white/10 rounded" />
        </div>
      );
    }

    if (error) {
      return (
        <div
          ref={ref}
          className={cn('glass-panel border-danger/30 bg-danger/5 animate-slide-up-fade', sizeClasses[size], className)}
          {...props}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted">{title}</p>
              <p className="mt-2 text-lg font-bold text-danger">Error</p>
            </div>
            <div className={cn('rounded-lg border p-2', variantClasses[variant])}>
              {icon}
            </div>
          </div>
          <p className="mt-3 text-xs text-danger">{error}</p>
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={cn(
          'glass-panel relative overflow-hidden transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-white/20 hover:shadow-[0_8px_24px_rgba(0,0,0,0.3)]',
          'focus-within:ring-2 focus-within:ring-accent/50 focus-within:ring-offset-2 focus-within:ring-offset-darkBg',
          sizeClasses[size],
          variantClasses[variant],
          className,
          isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        )}
        style={{ transitionDelay: `${staggerDelay}ms` }}
        {...props}
        tabIndex={0}
        role="region"
        aria-label={title}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-[0.18em] text-textMuted truncate transition-colors duration-fast group-hover:text-textSecondary">{title}</h3>
            <div className="mt-2 transition-transform duration-300 group-hover:scale-[1.02]">{value}</div>
          </div>
          <div className={cn('shrink-0 rounded-lg border p-2 sm:p-3 transition-all duration-300 ease-spring group-hover:scale-110 group-hover:rotate-3', variantClasses[variant])}>
            {icon}
          </div>
        </div>
        {(trend || trendDirection) && (
          <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 animate-slide-up-fade" style={{ animationDelay: `${staggerDelay + 100}ms` }}>
            <p className={cn('text-xs font-medium transition-colors duration-fast', trendDirection && trendColorClasses[trendDirection])}>
              {trend}
            </p>
            {trendDirection && (
              <span className={cn('flex items-center gap-1 text-xs font-bold transition-transform duration-200', trendColorClasses[trendDirection])}>
                {trendDirection === 'up' ? '↑' : trendDirection === 'down' ? '↓' : '—'}
              </span>
            )}
          </div>
        )}
        {/* Subtle shine effect on hover */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-[-100%] w-[50%] h-full bg-gradient-to-r from-transparent via-white/5 to-transparent transition-transform duration-700 ease-out group-hover:left-[120%]" />
        </div>
      </div>
    );
  }
);

KPICard.displayName = 'KPICard';

export { KPICard };