import React from 'react';
import { Loader2 } from 'lucide-react';

export function Loading({ message = 'Loading Study Space…' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10">
      <div className="inline-flex items-center gap-3 px-5 py-3 rounded-[16px] neu-card">
        <Loader2 className="w-5 h-5 text-[var(--accent-primary)] animate-spin shrink-0" />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{message}</p>
      </div>
    </div>
  );
}
