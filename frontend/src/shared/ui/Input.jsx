import { forwardRef, useId } from 'react';
import { cn } from '../utils/cn';

const Input = forwardRef(
  ({
    label,
    helperText,
    error,
    leftIcon,
    rightIcon,
    className,
    id: providedId,
    fullWidth,
    disabled,
    readOnly,
    required,
    type = 'text',
    ...props
  }, ref) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const helperId = `${id}-helper`;
    const errorId = `${id}-error`;

    const hasError = !!error;
    const hasHelper = !!helperText && !hasError;

    const baseInputStyles = `
      w-full bg-surface-panel border rounded-lg
      text-white text-sm placeholder:text-textMuted
      transition-all duration-fast
      focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent
      disabled:opacity-50 disabled:cursor-not-allowed
      read-only:bg-surface-base
    `;

    const inputWrapperStyles = fullWidth ? 'w-full' : '';

    return (
      <div className={cn('flex flex-col gap-1.5', inputWrapperStyles, className)}>
        {label && (
          <label
            htmlFor={id}
            className="text-xs font-medium text-text-secondary uppercase tracking-wider"
          >
            {label}
            {required && <span className="text-danger ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-textMuted">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={id}
            type={type}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : hasHelper ? helperId : undefined}
            className={cn(
              baseInputStyles,
              leftIcon && 'pl-10',
              rightIcon && 'pr-10',
              hasError && 'border-danger/50 focus:ring-danger/50',
              'border-border-subtle hover:border-border-emphasis'
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-textMuted">
              {rightIcon}
            </div>
          )}
        </div>
        {hasError && (
          <p id={errorId} className="text-xs text-danger flex items-center gap-1" role="alert">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {hasHelper && (
          <p id={helperId} className="text-xs text-textMuted">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

const Textarea = forwardRef(
  ({
    label,
    helperText,
    error,
    className,
    id: providedId,
    fullWidth,
    disabled,
    readOnly,
    required,
    rows = 3,
    ...props
  }, ref) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const helperId = `${id}-helper`;
    const errorId = `${id}-error`;

    const hasError = !!error;
    const hasHelper = !!helperText && !hasError;

    return (
      <div className={cn('flex flex-col gap-1.5', fullWidth && 'w-full', className)}>
        {label && (
          <label
            htmlFor={id}
            className="text-xs font-medium text-text-secondary uppercase tracking-wider"
          >
            {label}
            {required && <span className="text-danger ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={id}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : hasHelper ? helperId : undefined}
          rows={rows}
          className={cn(
            'w-full bg-surface-panel border border-border-subtle rounded-lg p-3',
            'text-white text-sm placeholder:text-textMuted',
            'transition-all duration-fast',
            'focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            'read-only:bg-surface-base',
            'hover:border-border-emphasis',
            hasError && 'border-danger/50 focus:ring-danger/50'
          )}
          {...props}
        />
        {hasError && (
          <p id={errorId} className="text-xs text-danger flex items-center gap-1" role="alert">
            <svg className="w-3 h-3 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            {error}
          </p>
        )}
        {hasHelper && (
          <p id={helperId} className="text-xs text-textMuted">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

export { Input, Textarea };