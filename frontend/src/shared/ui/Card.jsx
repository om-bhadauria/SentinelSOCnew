import { forwardRef } from 'react';
import { cn } from '../utils/cn';

const cardVariants = {
  elevated: 'bg-surface-elevated border border-border-subtle shadow-[var(--elevation-3)]',
  glass: 'glass-panel',
  outlined: 'bg-surface-base border border-border-emphasis',
  interactive: 'glass-panel cursor-pointer transition-panel hover:glass-panel-hover',
  transparent: 'bg-transparent border border-transparent',
};

const Card = forwardRef(
  ({ variant = 'glass', className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('rounded-xl', cardVariants[variant], className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

const CardHeader = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('px-5 pt-5 pb-3 border-b border-border-subtle', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardHeader.displayName = 'CardHeader';

const CardTitle = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <h3
        ref={ref}
        className={cn('text-lg font-semibold text-white truncate', className)}
        {...props}
      >
        {children}
      </h3>
    );
  }
);

CardTitle.displayName = 'CardTitle';

const CardDescription = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <p
        ref={ref}
        className={cn('mt-1 text-sm text-textMuted', className)}
        {...props}
      >
        {children}
      </p>
    );
  }
);

CardDescription.displayName = 'CardDescription';

const CardContent = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('p-5', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardContent.displayName = 'CardContent';

const CardFooter = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('px-5 pb-5 pt-3 flex items-center gap-2 border-t border-border-subtle', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardFooter.displayName = 'CardFooter';

const CardActions = forwardRef(
  ({ className, children, align = 'end', ...props }, ref) => {
    const alignClasses = {
      start: 'justify-start',
      center: 'justify-center',
      end: 'justify-end',
      between: 'justify-between',
    };

    return (
      <div
        ref={ref}
        className={cn('flex items-center gap-2', alignClasses[align], className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

CardActions.displayName = 'CardActions';

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, CardActions };