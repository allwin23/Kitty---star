'use client';
import React, { useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import { AuthGate } from './AuthGate';
import { usePomodoroStore, shouldKeepScreenAwake } from '@/stores/pomodoro-store';
import { requestScreenWakeLock } from '@/lib/wake-lock';

export function Providers({ children }: { children: React.ReactNode }) {
  // Global Pomodoro timer synchronizer & background ticker
  useEffect(() => {
    // 1. Sync timer on mount
    usePomodoroStore.getState().syncBackgroundTime();

    // 2. Periodic tick every 250ms so every second decrement renders smoothly without skipped seconds
    const interval = setInterval(() => {
      const { isRunning, isPaused } = usePomodoroStore.getState();
      if (isRunning && !isPaused) {
        usePomodoroStore.getState().tick();
      }
    }, 250);

    // 3. Tab visibility change sync + WakeLock re-acquire
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const state = usePomodoroStore.getState();
        state.syncBackgroundTime();
        if (shouldKeepScreenAwake(state)) {
          void requestScreenWakeLock();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate>{children}</AuthGate>
    </QueryClientProvider>
  );
}
