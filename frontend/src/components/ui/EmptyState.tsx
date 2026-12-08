import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center rounded-[20px] neu-well">
      {icon && (
        <div className="w-16 h-16 rounded-full neu-recessed flex items-center justify-center mb-4 text-[var(--accent-secondary)] text-2xl">
          {icon}
        </div>
      )}
      <h4 className="text-base font-bold text-[var(--text-primary)] font-heading mb-1">
        {title}
      </h4>
      <p className="text-xs text-[var(--text-muted)] max-w-sm mb-4 leading-relaxed">
        {description}
      </p>
      {action}
    </div>
  );
}
