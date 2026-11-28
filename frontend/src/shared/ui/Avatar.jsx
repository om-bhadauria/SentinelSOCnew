import { forwardRef, useState } from 'react';
import { cn } from '../utils/cn';
import { User } from 'lucide-react';

const sizeClasses = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-base',
  lg: 'w-12 h-12 text-lg',
  xl: 'w-16 h-16 text-xl',
  '2xl': 'w-20 h-20 text-2xl',
};

const statusSizeClasses = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
  xl: 'w-3.5 h-3.5',
  '2xl': 'w-4 h-4',
};

const statusPositionClasses = {
  'bottom-right': {
    xs: 'bottom-0 right-0',
    sm: 'bottom-0 right-0',
    md: 'bottom-0.5 right-0.5',
    lg: 'bottom-1 right-1',
    xl: 'bottom-1.5 right-1.5',
    '2xl': 'bottom-2 right-2',
  },
  'bottom-left': {
    xs: 'bottom-0 left-0',
    sm: 'bottom-0 left-0',
    md: 'bottom-0.5 left-0.5',
    lg: 'bottom-1 left-1',
    xl: 'bottom-1.5 left-1.5',
    '2xl': 'bottom-2 left-2',
  },
  'top-right': {
    xs: 'top-0 right-0',
    sm: 'top-0 right-0',
    md: 'top-0.5 right-0.5',
    lg: 'top-1 right-1',
    xl: 'top-1.5 right-1.5',
    '2xl': 'top-2 right-2',
  },
  'top-left': {
    xs: 'top-0 left-0',
    sm: 'top-0 left-0',
    md: 'top-0.5 left-0.5',
    lg: 'top-1 left-1',
    xl: 'top-1.5 left-1.5',
    '2xl': 'top-2 left-2',
  },
};

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const Avatar = forwardRef(
  ({
    src,
    alt,
    name,
    size = 'md',
    status,
    statusPosition = 'bottom-right',
    className,
    shape = 'circle',
    fallbackIcon,
    onError,
    ...props
  }, ref) => {
    const [imageError, setImageError] = useState(false);
    const [imageLoading, setImageLoading] = useState(true);

    const handleImageError = (e) => {
      setImageError(true);
      setImageLoading(false);
      onError?.(e);
    };

    const handleImageLoad = () => {
      setImageLoading(false);
    };

    const showFallback = !src || imageError;
    const initials = name ? getInitials(name) : undefined;
    const fallback = fallbackIcon || (initials ? null : <User className="w-full h-full" aria-hidden="true" />);

    const statusColors = {
      online: 'bg-status-online',
      warning: 'bg-status-warning',
      offline: 'bg-status-offline',
      success: 'bg-status-success',
      busy: 'bg-severity-critical',
      away: 'bg-status-warning',
    };

    const statusBorderColors = {
      online: 'border-status-online',
      warning: 'border-status-warning',
      offline: 'border-status-offline',
      success: 'border-status-success',
      busy: 'border-severity-critical',
      away: 'border-status-warning',
    };

    const shapeClasses = {
      circle: 'rounded-full',
      square: 'rounded-lg',
      rounded: 'rounded-xl',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'relative inline-flex shrink-0 overflow-hidden',
          'bg-surface-panel border border-border-subtle',
          shapeClasses[shape],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {src && !imageError && (
          <img
            src={src}
            alt={alt || (name ? `${name}'s avatar` : 'Avatar')}
            onError={handleImageError}
            onLoad={handleImageLoad}
            className={cn(
              'w-full h-full object-cover transition-opacity duration-fast',
              imageLoading && 'opacity-0'
            )}
            loading="lazy"
          />
        )}
        {showFallback && (
          <div
            className={cn(
              'w-full h-full flex items-center justify-center',
              'bg-primary-muted text-accent font-medium',
              'select-none'
            )}
            aria-hidden={!!initials}
          >
            {initials ? (
              <span>{initials}</span>
            ) : (
              fallback
            )}
          </div>
        )}
        {status && (
          <span
            className={cn(
              'absolute rounded-full border-2 border-surface-base',
              statusColors[status],
              statusBorderColors[status],
              statusSizeClasses[size],
              statusPositionClasses[statusPosition]?.[size]
            )}
            aria-label={`Status: ${status}`}
            role="img"
          />
        )}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';

const AvatarGroup = forwardRef(
  ({
    children,
    className,
    max = 5,
    overlap = true,
    size = 'md',
    ...props
  }, ref) => {
    const childrenArray = Array.isArray(children) ? children : [children];
    const visibleChildren = childrenArray.slice(0, max);
    const remainingCount = childrenArray.length - max;

    return (
      <div
        ref={ref}
        className={cn('flex items-center', overlap && '-space-x-2', className)}
        role="group"
        aria-label={`${childrenArray.length} users`}
        {...props}
      >
        {visibleChildren.map((child, index) => (
          <span
            key={index}
            className={cn(
              'transition-transform duration-fast',
              'hover:z-10 hover:scale-105',
              index === 0 && 'z-10'
            )}
          >
            {child}
          </span>
        ))}
        {remainingCount > 0 && (
          <span
            className={cn(
              'flex items-center justify-center',
              'bg-surface-panel border-2 border-surface-base',
              'font-medium text-textMuted',
              sizeClasses[size]
            )}
            aria-label={`${remainingCount} more users`}
          >
            +{remainingCount}
          </span>
        )}
      </div>
    );
  }
);

AvatarGroup.displayName = 'AvatarGroup';

export { Avatar, AvatarGroup };