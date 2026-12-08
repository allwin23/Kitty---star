import React from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'tertiary' | 'danger' | 'teal';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  inOverlay?: boolean;
}

export function Button({
  children,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  icon,
  inOverlay = false,
  ...props
}: ButtonProps) {
  const baseStyles =
    'inline-flex items-center justify-center font-semibold transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer active:translate-y-px';

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-2 rounded-[10px] gap-1.5',
    md: 'text-sm px-4 py-2.5 rounded-[12px] gap-2',
    lg: 'text-sm px-6 py-3 rounded-[14px] gap-2',
  };

  const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-text)] text-[#FFEFC4] border border-transparent shadow-[0_2px_6px_rgba(4,34,50,0.20)] active:shadow-[inset_0_1px_3px_rgba(4,30,44,0.35)]',
    secondary: inOverlay
      ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-control)] hover:bg-[var(--surface-well)]'
      : 'neu-raised-sm text-[var(--text-primary)] hover:bg-[var(--surface-well)] active:shadow-[var(--shadow-pressed)]',
    teal:
      'bg-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] text-white border border-transparent shadow-[0_2px_6px_rgba(4,34,50,0.18)] active:shadow-[inset_0_1px_3px_rgba(4,30,44,0.30)]',
    outline:
      'bg-transparent text-[var(--accent-primary-text)] border-[1.5px] border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]',
    tertiary:
      'bg-transparent text-[var(--text-muted)] hover:text-[var(--accent-primary-text)] hover:bg-[var(--surface-well)]',
    danger:
      'bg-[var(--semantic-danger)] hover:opacity-90 text-white border border-transparent shadow-[0_2px_6px_rgba(4,34,50,0.18)]',
  };

  return (
    <button
      className={clsx(baseStyles, sizeStyles[size], variantStyles[variant], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
}
