'use client';

import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Flame, Hourglass } from 'lucide-react';
import { StarryBeigeBackdrop } from '@/components/ui/StarryBeigeBackdrop';
import { syncAndroidWidgetTasks } from '@/lib/android-widget-bridge';
import { formatHoursLabel, formatHoursRatio } from '@/lib/format-hours';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import { getCurrentPlan } from '@/services/planner-read.service';
import { getUserStats } from '@/services/statistics.service';
import { useAuthStore } from '@/stores';

interface PlanTaskHours {
  completed_minutes?: number | null;
  estimated_minutes?: number | null;
}

export function HomeStatsBar() {
  const { user } = useAuthStore();
  const today = todayIso();

  const userStatsQuery = useQuery({
    queryKey: user?.id ? queryKeys.statsUserStats(user.id) : ['stats-user-stats', 'anon'],
    queryFn: () => getUserStats(user!.id),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const currentPlanQuery = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const tasks = (((currentPlanQuery.data as { current_tasks?: any[] } | null)
    ?.current_tasks ?? []) as PlanTaskHours[]);

  useEffect(() => {
    if (!currentPlanQuery.data) return;
    const rawTasks =
      (currentPlanQuery.data as unknown as { current_tasks?: any[] })?.current_tasks ?? [];
    void syncAndroidWidgetTasks(rawTasks, today);
  }, [currentPlanQuery.data, today]);

  const todayCompletedMinutes = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0),
    0,
  );
  const todayPlannedMinutes = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
    0,
  );

  const totalMinutes = userStatsQuery.data?.total_minutes ?? 0;
  const approvedDays = userStatsQuery.data?.approved_days ?? 0;
  const currentStreak = userStatsQuery.data?.current_streak ?? 0;

  return (
    <div
      aria-label="Study summary stats"
      className="relative overflow-hidden rounded-[20px] neu-card p-3 sm:p-4"
      style={{ backgroundColor: 'var(--surface-well)' }}
    >
      <StarryBeigeBackdrop outlineBeigeStars />

      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {/* Today Completed / Planned Hours */}
        <div
          className="rounded-[14px] bg-[var(--surface-card)] border border-[var(--accent-primary)]/15 px-3 py-2.5 flex items-center gap-2.5 min-w-0"
          style={{ boxShadow: 'var(--shadow-raised-sm)' }}
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] flex items-center justify-center shrink-0">
            <Hourglass className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Today Done / Plan
            </div>
            <div className="text-sm sm:text-base font-extrabold text-[var(--accent-signal-text)] tabular truncate">
              {formatHoursRatio(todayCompletedMinutes, todayPlannedMinutes)}
            </div>
          </div>
        </div>

        {/* Overall Total Study Hours */}
        <div
          className="rounded-[14px] bg-[var(--surface-card)] border border-[var(--accent-primary)]/15 px-3 py-2.5 flex items-center gap-2.5 min-w-0"
          style={{ boxShadow: 'var(--shadow-raised-sm)' }}
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--surface-well)] border border-[var(--border-hairline)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Total Hours
            </div>
            <div className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tabular truncate">
              {formatHoursLabel(totalMinutes)}
            </div>
          </div>
        </div>

        {/* Approved Days */}
        <div
          className="rounded-[14px] bg-[var(--surface-card)] border border-[var(--accent-primary)]/15 px-3 py-2.5 flex items-center gap-2.5 min-w-0"
          style={{ boxShadow: 'var(--shadow-raised-sm)' }}
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--semantic-success-soft)] text-[var(--semantic-success)] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Approved Days
            </div>
            <div className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tabular truncate">
              {approvedDays} {approvedDays === 1 ? 'day' : 'days'}
            </div>
          </div>
        </div>

        {/* Current Streak */}
        <div
          className="rounded-[14px] bg-[var(--surface-card)] border border-[var(--accent-primary)]/15 px-3 py-2.5 flex items-center gap-2.5 min-w-0"
          style={{ boxShadow: 'var(--shadow-raised-sm)' }}
        >
          <div className="w-8 h-8 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4 fill-current" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Streak
            </div>
            <div className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tabular truncate">
              {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
