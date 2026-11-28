import { forwardRef, useState, useRef } from 'react';
import { cn } from '../utils/cn';

const buttonVariants = {
  primary: 'bg-accent text-darkBg hover:bg-accent-hover active:bg-accent/80 border border-accent/30',
  secondary: 'bg-white/5 text-white hover:bg-white/10 active:bg-white/15 border border-white/10',
  ghost: 'bg-transparent text-white hover:bg-white/5 active:bg-white/10 border border-transparent',
  danger: 'bg-danger/20 text-danger hover:bg-danger/30 active:bg-danger/40 border border-danger/30',
  warning: 'bg-warning/20 text-warning hover:bg-warning/30 active:bg-warning/40 border border-warning/30',
  outline: 'bg-transparent text-white hover:bg-white/5 active:bg-white/10 border border-white/20',
  success: 'bg-success/20 text-success hover:bg-success/30 active:bg-success/40 border border-success/30',
};

const sizeVariants = {
  xs: 'px-2 py-1 text-xs gap-1',
  sm: 'px-3 py-1.5 text-sm gap-1.5',
  md: 'px-4 py-2 text-base gap-2',
  lg: 'px-6 py-3 text-lg gap-2',
  icon: 'p-2',
};

const Button = forwardRef(
  (
    {
      variant = 'primary',
      size = 'md',
      className,
      children,
      disabled,
      loading,
      leftIcon,
      rightIcon,
      fullWidth,
      ...props
    },
    ref
  ) => {
    const [isPressed, setIsPressed] = useState(false);
    const [ripple, setRipple] = useState(null);
    const buttonRef = useRef(null);

    const baseStyles = `
      inline-flex items-center justify-center font-semibold rounded-lg
      transition-all duration-fast ease-out
      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-darkBg
      disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none
      select-none
      relative overflow-hidden
    `;

    const isLoading = loading && !disabled;

    const handleMouseDown = (e) => {
      if (disabled || isLoading) return;
      setIsPressed(true);
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect) {
        setRipple({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      }
    };

    const handleMouseUp = () => {
      setIsPressed(false);
      setTimeout(() => setRipple(null), 300);
    };

    const handleMouseLeave = () => {
      setIsPressed(false);
    };

    return (
      <button
        ref={(el) => { ref?.(el); buttonRef.current = el; }}
        className={cn(baseStyles, buttonVariants[variant], sizeVariants[size], fullWidth && 'w-full', className)}
        disabled={disabled || isLoading}
        aria-busy={isLoading}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        {ripple && (
          <span
            className="absolute w-8 h-8 bg-white/20 rounded-full pointer-events-none animate-scale-out"
            style={{
              left: ripple.x - 16,
              top: ripple.y - 16,
              transformOrigin: 'center',
            }}
          />
        )}
        {isLoading ? (
          <svg
            className="animate-spin h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : (
          <>
            {leftIcon && <span className={cn('flex-shrink-0 transition-transform duration-200', isPressed && 'scale-90')} aria-hidden="true">{leftIcon}</span>}
            <span className="truncate">{children}</span>
            {rightIcon && <span className={cn('flex-shrink-0 transition-transform duration-200', isPressed && 'scale-90')} aria-hidden="true">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export { Button };