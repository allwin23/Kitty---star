import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center p-6 text-center rounded-[20px] border border-[var(--border-hairline)]"
      style={{ backgroundColor: 'var(--semantic-danger-soft)' }}
    >
      <AlertCircle className="w-8 h-8 text-[var(--semantic-danger)] mb-2" />
      <p className="text-sm font-semibold text-[var(--semantic-danger)] mb-3">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
