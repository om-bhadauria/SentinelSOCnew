import { forwardRef, useEffect, useRef, useId, useState } from 'react';
import { cn } from '../utils/cn';
import { X } from 'lucide-react';

const responsiveSizeVariants = {
  sm: 'max-w-[90vw] sm:max-w-md',
  md: 'max-w-[95vw] sm:max-w-lg',
  lg: 'max-w-[95vw] sm:max-w-xl lg:max-w-2xl',
  xl: 'max-w-[95vw] sm:max-w-2xl lg:max-w-4xl',
  full: 'max-w-[100vw] sm:max-w-[95vw]',
};

const ModalOverlay = forwardRef(
  ({ className, isOpen, onClose, children, ...props }, ref) => {
    const previouslyFocused = useRef(null);
    const overlayRef = ref;
    const isExitingRef = useRef(false);
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
      if (!isOpen) {
        return;
      }

      previouslyFocused.current = document.activeElement;
      document.body.style.overflow = 'hidden';

      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          onClose?.();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      overlayRef.current?.focus();

      return () => {
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleKeyDown);
        previouslyFocused.current?.focus?.();
      };
    }, [isOpen, onClose, overlayRef]);

    useEffect(() => {
      if (!isOpen) {
        isExitingRef.current = true;
        const timer = setTimeout(() => {
          if (isExitingRef.current) {
            setIsExiting(true);
          }
        }, 0);
        const timer2 = setTimeout(() => {
          isExitingRef.current = false;
          setIsExiting(false);
        }, 200);
        return () => {
          clearTimeout(timer);
          clearTimeout(timer2);
        };
      } else {
        const timer = setTimeout(() => {
          setIsExiting(false);
        }, 0);
        return () => clearTimeout(timer);
      }
    }, [isOpen]);

    if (!isOpen && !isExiting) return null;

    return (
      <div
        ref={overlayRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        className={cn(
          'fixed inset-0 z-50 flex items-center justify-center p-4',
          'bg-black/60 backdrop-blur-sm',
          'transition-opacity duration-200 ease-out',
          isOpen ? 'opacity-100 animate-fade-in' : 'opacity-0 animate-fade-out',
          className
        )}
        onClick={(e) => {
          if (e.target === overlayRef.current) {
            isExitingRef.current = true;
            setIsExiting(true);
            setTimeout(() => onClose?.(), 200);
          }
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);

ModalOverlay.displayName = 'ModalOverlay';

const ModalContent = forwardRef(
  ({
    size = 'md',
    className,
    children,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    ...props
  }, ref) => {
    return (
      <div
        ref={ref}
        role="document"
        className={cn(
          'w-full glass-panel-elevated transition-all duration-300 ease-out',
          'animate-scale-in sm:animate-slide-up-fade',
          responsiveSizeVariants[size],
          'sm:rounded-xl',
          className
        )}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        {...props}
      >
        {children}
      </div>
    );
  }
);

ModalContent.displayName = 'ModalContent';

const ModalHeader = forwardRef(
  ({ title, description, className, children, showClose = true, onClose, closeAriaLabel = 'Close', ...props }, ref) => {
    const titleId = useId();
    const descId = useId();

    return (
      <div
        ref={ref}
        className={cn('px-5 pt-5 pb-3 border-b border-border-subtle flex items-start justify-between gap-4', className)}
        {...props}
      >
        <div className="flex-1 min-w-0">
          {title && (
            <h2
              id={titleId}
              className="text-lg font-semibold text-white truncate"
            >
              {title}
            </h2>
          )}
          {description && (
            <p
              id={descId}
              className="mt-1 text-sm text-textMuted"
            >
              {description}
            </p>
          )}
        </div>
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'flex-shrink-0 p-1 rounded-lg text-textMuted',
              'hover:text-white hover:bg-white/5 hover:rotate-90',
              'transition-all duration-200 ease-out',
              'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-darkBg'
            )}
            aria-label={closeAriaLabel}
          >
            <X className="w-5 h-5 transition-transform duration-200" aria-hidden="true" />
          </button>
        )}
        {children}
      </div>
    );
  }
);

ModalHeader.displayName = 'ModalHeader';

const ModalBody = forwardRef(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('p-5 overflow-y-auto', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

ModalBody.displayName = 'ModalBody';

const ModalFooter = forwardRef(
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
        className={cn(
          'px-5 pb-5 pt-3 flex items-center gap-2 border-t border-border-subtle',
          alignClasses[align],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

ModalFooter.displayName = 'ModalFooter';

const ModalClose = forwardRef(
  ({ className, children, onClick, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          'inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg',
          'bg-white/5 text-white border border-white/10',
          'hover:bg-white/10 hover:border-white/20',
          'transition-colors duration-fast',
          'focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-darkBg',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        onClick={onClick}
        {...props}
      >
        {children}
      </button>
    );
  }
);

ModalClose.displayName = 'ModalClose';

const ModalAction = forwardRef(
  ({ variant = 'primary', className, children, onClick, ...props }, ref) => {
    const variantClasses = {
      primary: 'bg-accent text-darkBg hover:bg-accent-hover active:bg-accent/80 border border-accent/30',
      secondary: 'bg-white/5 text-white hover:bg-white/10 active:bg-white/15 border border-white/10',
      danger: 'bg-danger/20 text-danger hover:bg-danger/30 active:bg-danger/40 border border-danger/30',
      ghost: 'bg-transparent text-white hover:bg-white/5 active:bg-white/10 border border-transparent',
    };

    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          'inline-flex items-center justify-center px-4 py-2 text-sm font-semibold rounded-lg',
          'transition-all duration-200 ease-out',
          'hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(0,0,0,0.3)]',
          'active:scale-[0.98] active:translate-y-0',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-darkBg',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          variantClasses[variant],
          className
        )}
        onClick={onClick}
        {...props}
      >
        {children}
      </button>
    );
  }
);

ModalAction.displayName = 'ModalAction';

export { ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalClose, ModalAction };