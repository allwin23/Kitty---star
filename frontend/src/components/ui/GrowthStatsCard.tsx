'use client';
import React from 'react';
import { Flame, Clock, Target, Trophy } from 'lucide-react';
import { formatHoursShort } from '@/lib/format-hours';

interface StatsProps {
  stats: {
    xp: number;
    level: number;
    current_streak: number;
    approved_days: number;
    total_minutes: number;
  };
}

export function GrowthStatsCard({ stats }: StatsProps) {
  const currentXp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streak = stats?.current_streak ?? 0;
  const totalHours = formatHoursShort(stats?.total_minutes ?? 0);

  const xpInLevel = currentXp % 500;
  const progressPercent = Math.min(100, Math.round((xpInLevel / 500) * 100));

  return (
    <div className="relative overflow-hidden rounded-[18px] neu-card p-5 sm:p-6 space-y-4">
      {/* Subtle Corner Watermark */}
      <div className="absolute -right-3 -top-3 pointer-events-none opacity-[0.06]">
        <Trophy className="w-24 h-24 text-[var(--accent-secondary)]" />
      </div>

      {/* Top Header Row */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="neu-section-bar" />
          <div>
            <h4 className="micro-label">Study Progress &amp; Level</h4>
            <p className="text-base font-bold text-[var(--text-primary)] tabular">
              Level {level} Explorer • {currentXp} Lifetime XP
            </p>
          </div>
        </div>

        <span
          className="text-xs font-semibold tabular px-3 py-1 rounded-full"
          style={{
            backgroundColor: 'var(--accent-tertiary)',
            color: 'var(--accent-tertiary-ink)',
          }}
        >
          {500 - xpInLevel} XP to Level {level + 1}
        </span>
      </div>

      {/* Progress Track */}
      <div className="relative z-10 w-full h-2.5 rounded-full neu-recessed overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${progressPercent}%`,
            background:
              'linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
          }}
        />
      </div>

      {/* 3 Metric Wells */}
      <div className="relative z-10 grid grid-cols-3 gap-3 pt-1">
        {/* Streak */}
        <div className="flex flex-col items-center justify-center p-3.5 rounded-[14px] neu-well text-center">
          <div className="w-8 h-8 rounded-[10px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--semantic-warning)] mb-1.5">
            <Flame className="w-4 h-4 fill-current" />
          </div>
          <span className="text-xl font-bold text-[var(--text-primary)] tabular">{streak}</span>
          <span className="micro-label mt-0.5">Day Streak</span>
        </div>

        {/* Hours Completed */}
        <div className="flex flex-col items-center justify-center p-3.5 rounded-[14px] neu-well text-center">
          <div className="w-8 h-8 rounded-[10px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--accent-primary)] mb-1.5">
            <Clock className="w-4 h-4" />
          </div>
          <span className="text-xl font-bold text-[var(--text-primary)] tabular">{totalHours}</span>
          <span className="micro-label mt-0.5">Hours Studied</span>
        </div>

        {/* Approved Days */}
        <div className="flex flex-col items-center justify-center p-3.5 rounded-[14px] neu-well text-center">
          <div className="w-8 h-8 rounded-[10px] bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--semantic-success)] mb-1.5">
            <Target className="w-4 h-4" />
          </div>
          <span className="text-xl font-bold text-[var(--text-primary)] tabular">
            {stats?.approved_days ?? 0}
          </span>
          <span className="micro-label mt-0.5">Approved Days</span>
        </div>
      </div>
    </div>
  );
}
