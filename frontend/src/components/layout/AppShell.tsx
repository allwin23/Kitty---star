'use client';
import React from 'react';
import { CherryBackground } from '@/components/ui/CherryBackground';
import { BottomNav } from './BottomNav';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col font-body relative selection:bg-[var(--accent-primary)] selection:text-white">
      <CherryBackground />
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 pt-6 pb-28 neu-fade-up">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
