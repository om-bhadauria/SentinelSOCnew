import React, { forwardRef, useState, useRef, useEffect, useId, useImperativeHandle, cloneElement, isValidElement } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';

const placementClasses = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  'top-start': 'bottom-full left-0 mb-2',
  'top-end': 'bottom-full right-0 mb-2',
  'bottom-start': 'top-full left-0 mt-2',
  'bottom-end': 'top-full right-0 mt-2',
  'left-start': 'right-full top-0 mr-2',
  'left-end': 'right-full bottom-0 mr-2',
  'right-start': 'left-full top-0 ml-2',
  'right-end': 'left-full bottom-0 ml-2',
};

const arrowPlacementClasses = {
  top: 'top-full left-1/2 -translate-x-1/2 border-t-accent/90',
  bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-accent/90',
  left: 'left-full top-1/2 -translate-y-1/2 border-l-accent/90',
  right: 'right-full top-1/2 -translate-y-1/2 border-r-accent/90',
  'top-start': 'top-full left-4 border-t-accent/90',
  'top-end': 'top-full right-4 border-t-accent/90',
  'bottom-start': 'bottom-full left-4 border-b-accent/90',
  'bottom-end': 'bottom-full right-4 border-b-accent/90',
  'left-start': 'left-full top-4 border-l-accent/90',
  'left-end': 'left-full bottom-4 border-l-accent/90',
  'right-start': 'right-full top-4 border-r-accent/90',
  'right-end': 'right-full bottom-4 border-r-accent/90',
};

const Tooltip = forwardRef(
  (
    {
      content,
      children,
      placement = 'top',
      variant = 'default',
      size = 'md',
      delay = 200,
      hideDelay = 100,
      disabled = false,
      showArrow = true,
      className,
      trigger = 'hover',
      portalContainer,
      onOpenChange,
    },
    ref
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const tooltipRef = useRef(null);
    const triggerRef = useRef(null);
    const timeoutRef = useRef(null);
    const hideTimeoutRef = useRef(null);
    const contentId = useId();
    const isTouchDevice = typeof window !== 'undefined' && 'ontouchstart' in window;

    const clearTimeouts = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };

    const open = () => {
      if (disabled) return;
      clearTimeouts();
      timeoutRef.current = setTimeout(() => {
        setIsOpen(true);
        onOpenChange?.(true);
      }, delay);
    };

    const close = () => {
      clearTimeouts();
      hideTimeoutRef.current = setTimeout(() => {
        setIsOpen(false);
        onOpenChange?.(false);
      }, hideDelay);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
    };

    const handleFocus = () => {
      if (trigger === 'focus' || trigger === 'hover') {
        open();
      }
    };

    const handleBlur = () => {
      if (trigger === 'focus' || trigger === 'hover') {
        close();
      }
    };

    const handleMouseEnter = () => {
      if (trigger === 'hover' && !isTouchDevice) {
        open();
      }
    };

    const handleMouseLeave = () => {
      if (trigger === 'hover' && !isTouchDevice) {
        close();
      }
    };

    const handleClick = () => {
      if (trigger === 'click') {
        if (isOpen) {
          close();
        } else {
          open();
        }
      }
    };

    useEffect(() => {
      return () => clearTimeouts();
    }, []);

    const tooltipContent = isOpen && content && (
      <div
        ref={tooltipRef}
        id={contentId}
        role="tooltip"
        className={cn(
          'absolute z-50 pointer-events-none',
          placementClasses[placement],
          'transition-all duration-fast ease-out',
          'animate-scale-in'
        )}
        style={{
          transformOrigin: placement.startsWith('top') ? 'bottom' : 
                       placement.startsWith('bottom') ? 'top' :
                       placement.startsWith('left') ? 'right' : 'left',
        }}
        data-placement={placement}
      >
        <div
          className={cn(
            'relative px-3 py-1.5 text-white font-medium rounded-lg',
            'whitespace-nowrap',
            'shadow-[var(--elevation-popover)]',
            variant === 'default' && 'bg-surface-elevated border border-border-emphasis',
            variant === 'rich' && 'bg-surface-elevated border border-border-emphasis p-4 whitespace-normal max-w-xs',
            size === 'sm' && 'text-xs px-2 py-1',
            size === 'md' && 'text-sm',
            size === 'lg' && 'text-base px-4 py-2',
            className
          )}
          data-tooltip-content=""
        >
          {content}
        </div>
        {showArrow && (
          <div
            className={cn(
              'absolute w-0 h-0 border-4 border-transparent',
              arrowPlacementClasses[placement],
              variant === 'default' && '',
              variant === 'rich' && 'border-t-surface-elevated'
            )}
            aria-hidden="true"
          />
        )}
      </div>
    );

    const portalTarget = portalContainer || (typeof document !== 'undefined' ? document.body : null);

    // Trigger props to attach to the trigger element
    const triggerProps = {
      onFocus: handleFocus,
      onBlur: handleBlur,
      onMouseEnter: handleMouseEnter,
      onMouseLeave: handleMouseLeave,
      onClick: handleClick,
      onKeyDown: handleKeyDown,
      'aria-describedby': isOpen ? contentId : undefined,
      'data-tooltip-trigger': '',
    };

    const child = Array.isArray(children) ? children[0] : children;

    const renderTrigger = () => {
      if (isValidElement(child) && child.props.asChild) {
        const childRef = child.ref;
        const { asChild: _asChild, ...childProps } = child.props;
        const mergedRef = (el) => {
          triggerRef.current = el;
          if (typeof childRef === 'function') childRef(el);
          else if (childRef && typeof childRef === 'object') childRef.current = el;
        };
        return cloneElement(child, {
          ...childProps,
          ...triggerProps,
          ref: mergedRef,
        });
      }
      return (
        <span
          ref={triggerRef}
          style={{ display: 'contents' }}
          {...triggerProps}
        >
          {child}
        </span>
      );
    };

    useImperativeHandle(ref, () => ({
      open,
      close,
    }));

    return (
      <>
        {/* eslint-disable-next-line react-hooks/refs -- ref callback assigned in renderTrigger, not accessed during render */}
        {renderTrigger()}
        {portalTarget && createPortal(tooltipContent, portalTarget)}
      </>
    );
  }
);

Tooltip.displayName = 'Tooltip';

const TooltipTrigger = forwardRef(
  ({ children, asChild, ...props }, ref) => {
    if (asChild && isValidElement(children)) {
      const childRef = children.ref;
      const { asChild: _asChild, ...childProps } = children.props;
      const mergedRef = (el) => {
        if (typeof childRef === 'function') {
          childRef(el);
        } else if (childRef && typeof childRef === 'object') {
          // eslint-disable-next-line react-hooks/immutability -- standard ref forwarding pattern
          childRef.current = el;
        }
        if (typeof ref === 'function') {
          ref(el);
        } else if (ref && typeof ref === 'object') {
          ref.current = el;
        }
      };
      return cloneElement(children, {
        ...childProps,
        ...props,
        ref: mergedRef,
      });
    }
    return (
      <span ref={ref} {...props}>
        {children}
      </span>
    );
  }
);

TooltipTrigger.displayName = 'TooltipTrigger';

const TooltipContent = forwardRef(
  ({ children, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'bg-surface-elevated border border-border-emphasis rounded-lg px-3 py-1.5',
          'text-white text-sm font-medium whitespace-nowrap',
          'shadow-[var(--elevation-popover)]',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TooltipContent.displayName = 'TooltipContent';

const TooltipArrow = forwardRef(
  ({ className, side = 'top', ...props }, ref) => {
    const sideClasses = {
      top: 'border-t-surface-elevated',
      bottom: 'border-b-surface-elevated',
      left: 'border-l-surface-elevated',
      right: 'border-r-surface-elevated',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'absolute w-0 h-0 border-4 border-transparent',
          sideClasses[side],
          className
        )}
        {...props}
        aria-hidden="true"
      />
    );
  }
);

TooltipArrow.displayName = 'TooltipArrow';

const TooltipContext = React.createContext({ delay: 200, hideDelay: 100 });

const TooltipProvider = ({ children, delay = 200, hideDelay = 100 }) => {
  return (
    <TooltipContext.Provider value={{ delay, hideDelay }}>
      {children}
    </TooltipContext.Provider>
  );
};

export { Tooltip, TooltipTrigger, TooltipContent, TooltipArrow, TooltipProvider, TooltipContext };