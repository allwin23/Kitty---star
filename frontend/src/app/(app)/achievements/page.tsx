'use client';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Loading } from '@/components/ui/Loading';
import { achievementService } from '@/services/achievement.service';
import { Lock, CheckCircle2 } from 'lucide-react';
import clsx from 'clsx';

export default function AchievementsPage() {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const allBadgesQ = useQuery({
    queryKey: ['achievements-all'],
    queryFn: () => achievementService.getAllAchievements(),
  });

  const myBadgesQ = useQuery({
    queryKey: ['achievements-user'],
    queryFn: () => achievementService.getUserAchievements(),
  });

  const allBadges = (allBadgesQ.data ?? []) as any[];
  const userBadges = (myBadgesQ.data ?? []) as any[];
  const unlockedIds = new Set(userBadges.map((ub) => ub.achievement_id));

  // Fallback badges if DB is unseeded
  const fallbackBadges = [
    { id: 'b1', name: 'Early Bird', description: 'Complete a morning focus session before 8:00 AM.', icon: '🌅', xp_reward: 100 },
    { id: 'b2', name: 'Focus Master', description: 'Complete 5 hours of focused study in a single week.', icon: '⏱️', xp_reward: 150 },
    { id: 'b3', name: 'Streak Warrior', description: 'Maintain a 7-day study streak with your partner.', icon: '🔥', xp_reward: 250 },
    { id: 'b4', name: 'Century Club', description: 'Accumulate 100 total completed study tasks.', icon: '💯', xp_reward: 500 },
    { id: 'b5', name: 'Hydration Hero', description: 'Hit your daily water target 5 days in a row.', icon: '💧', xp_reward: 120 },
    { id: 'b6', name: 'Word Wizard', description: 'Learn 25 vocabulary words with flashcards.', icon: '📚', xp_reward: 180 },
    { id: 'b7', name: 'Mock Exam Ace', description: 'Score above 80% on a PYQ practice exam.', icon: '🎯', xp_reward: 300 },
    { id: 'b8', name: 'Perfect Peer', description: 'Verify your partner’s study proof for 5 consecutive days.', icon: '🤝', xp_reward: 200 },
  ];

  const displayBadges = allBadges.length > 0 ? allBadges : fallbackBadges;

  const filteredBadges = displayBadges.filter((b) => {
    const isUnlocked = unlockedIds.has(b.id);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <HeaderTitleCard
          title="Achievements & Badges Hub"
          subtitle="Unlock badges for focus consistency, streaks, and milestones"
        />

        {/* Recessed Ocean Filter Tray */}
        <div className="inline-flex rounded-[14px] neu-canvas-tray p-1.5 gap-1.5">
          {(['all', 'unlocked', 'locked'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                'px-4 py-1.5 rounded-[10px] text-xs font-bold capitalize transition-all',
                filter === f
                  ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                  : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
              )}
            >
              {f === 'all' ? 'All Badges' : f}
            </button>
          ))}
        </div>

        {allBadgesQ.isLoading ? (
          <Loading message="Loading achievement badges…" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredBadges.map((badge) => {
              const isUnlocked = unlockedIds.has(badge.id);
              return (
                <Card
                  key={badge.id}
                  hoverEffect={isUnlocked}
                  className={clsx(
                    'p-5 flex items-start gap-4 transition-all',
                    !isUnlocked && 'opacity-75'
                  )}
                >
                  <div
                    className={clsx(
                      'w-14 h-14 rounded-[16px] flex items-center justify-center text-2xl shrink-0',
                      isUnlocked
                        ? 'neu-raised-sm'
                        : 'neu-recessed text-[var(--text-faint)]'
                    )}
                  >
                    {isUnlocked ? badge.icon || '🏆' : <Lock className="w-5 h-5 text-[var(--text-faint)]" />}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-[var(--text-primary)] font-heading">
                        {badge.name}
                      </h4>
                      <span
                        className="text-[10px] font-bold tabular px-2.5 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-primary-soft)',
                          color: 'var(--accent-signal-text)',
                        }}
                      >
                        +{badge.xp_reward ?? 100} XP
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {badge.description}
                    </p>

                    {isUnlocked && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--semantic-success)] pt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                      </span>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
