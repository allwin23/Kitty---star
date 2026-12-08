import React from 'react';
import clsx from 'clsx';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  glass?: boolean;
  hoverEffect?: boolean;
  inOverlay?: boolean;
}

export function Card({
  children,
  className,
  glass: _glass = true,
  hoverEffect = false,
  inOverlay = false,
  ...props
}: CardProps) {
  return (
    <div
      className={clsx(
        'rounded-[20px] p-5 sm:p-6 transition-all duration-200',
        inOverlay
          ? 'bg-[var(--surface-elevated)] border border-[var(--border-hairline)]'
          : 'neu-card',
        hoverEffect && !inOverlay && 'neu-lift cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
