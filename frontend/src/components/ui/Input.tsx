import React from 'react';
import clsx from 'clsx';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon, className, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label className="block micro-label">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {icon && (
            <span className="absolute left-3.5 text-[var(--text-faint)] pointer-events-none">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            className={clsx(
              'w-full neu-input rounded-[12px] text-sm font-medium',
              icon ? 'pl-10 pr-4 py-2.5' : 'px-4 py-2.5',
              error && 'border-[var(--semantic-danger)]',
              className
            )}
            {...props}
          />
        </div>
        {error && (
          <p className="text-xs font-semibold text-[var(--semantic-danger)] pl-1">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
