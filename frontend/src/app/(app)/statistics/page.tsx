'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Loading } from '@/components/ui/Loading';
import {
  AccountabilitySection,
  AchievementsSection,
  DailyActivitySection,
  FlashcardSection,
  FocusHoursSection,
  GrammarSection,
  OverviewSection,
  PartnerToggle,
  PYQSection,
  RecentReportsSection,
  TimeFilterBar,
  VocabularySection,
  WaterSection,
} from '@/features/statistics/components';
import { useAuthStore } from '@/stores/auth-store';
import { queryKeys } from '@/lib/query-keys';
import {
  deriveAccountabilityStats,
  getAchievements,
  getDailyActivity,
  getFlashcardReviews,
  getFlashcardScheduleStats,
  getGrammarAttempts,
  getGrammarStats,
  getPartnerIdForCurrentUser,
  getPomodoroStats,
  getPYQStats,
  getReports,
  getUserStats,
  getVocabularyStats,
  getWaterStats,
  subscribeToStatistics,
  type TimeFilter,
} from '@/services/statistics.service';

export default function StatisticsPage() {
  const { user, profile } = useAuthStore();
  const queryClient = useQueryClient();

  const [viewingPartner, setViewingPartner] = useState(false);
  const [filter, setFilter] = useState<TimeFilter>('week');

  const partnerIdQuery = useQuery({
    queryKey: queryKeys.statsPartnerId,
    queryFn: getPartnerIdForCurrentUser,
    enabled: !!user,
    staleTime: 60_000,
  });

  const partnerId = partnerIdQuery.data ?? null;
  const targetUserId = viewingPartner ? partnerId : (user?.id ?? null);

  // Realtime sync across statistics tables for the viewed user
  useEffect(() => {
    if (!targetUserId) return;
    const channel = subscribeToStatistics(targetUserId, () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.statsUserStats(targetUserId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsAchievements(targetUserId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.statsDailyActivity(targetUserId, filter),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsReports(targetUserId, filter) });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsPYQ(targetUserId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsVocabulary(targetUserId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsGrammar(targetUserId) });
      queryClient.invalidateQueries({ queryKey: ['grammar-topics', targetUserId, filter] });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsWater(targetUserId, filter) });
      queryClient.invalidateQueries({ queryKey: queryKeys.statsFlashcardSchedule(targetUserId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.statsFlashcardReviews(targetUserId, filter),
      });
      queryClient.invalidateQueries({ queryKey: ['focus-sessions', targetUserId, filter] });
    });
    return () => {
      channel.unsubscribe();
    };
  }, [targetUserId, filter, queryClient]);

  const userStatsQuery = useQuery({
    queryKey: targetUserId ? queryKeys.statsUserStats(targetUserId) : ['stats', 'user-stats', 'none'],
    queryFn: () => getUserStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const achievementsQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsAchievements(targetUserId)
      : ['stats', 'achievements', 'none'],
    queryFn: () => getAchievements(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 60_000,
  });

  const activityQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsDailyActivity(targetUserId, filter)
      : ['stats', 'daily-activity', 'none'],
    queryFn: () => getDailyActivity(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const reportsQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsReports(targetUserId, filter)
      : ['stats', 'reports', 'none'],
    queryFn: () => getReports(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const accountabilityStats = useMemo(
    () => (reportsQuery.data ? deriveAccountabilityStats(reportsQuery.data) : null),
    [reportsQuery.data]
  );

  const pyqQuery = useQuery({
    queryKey: targetUserId ? queryKeys.statsPYQ(targetUserId) : ['stats', 'pyq', 'none'],
    queryFn: () => getPYQStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const vocabQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsVocabulary(targetUserId)
      : ['stats', 'vocab', 'none'],
    queryFn: () => getVocabularyStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const grammarQuery = useQuery({
    queryKey: targetUserId ? queryKeys.statsGrammar(targetUserId) : ['stats', 'grammar', 'none'],
    queryFn: () => getGrammarStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const grammarAttemptsQuery = useQuery({
    queryKey: ['grammar-topics', targetUserId, filter],
    queryFn: () => getGrammarAttempts(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 60_000,
  });

  const topicBreakdown = useMemo(() => {
    if (!grammarAttemptsQuery.data) return [];
    const map = new Map<string, number>();
    grammarAttemptsQuery.data.forEach((a) => {
      if (a.topic) map.set(a.topic, (map.get(a.topic) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([topic, attempts]) => ({ topic, attempts }))
      .sort((a, b) => b.attempts - a.attempts);
  }, [grammarAttemptsQuery.data]);

  const waterQuery = useQuery({
    queryKey: targetUserId ? queryKeys.statsWater(targetUserId, filter) : ['stats', 'water', 'none'],
    queryFn: () => getWaterStats(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const flashcardScheduleQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsFlashcardSchedule(targetUserId)
      : ['stats', 'fc-schedule', 'none'],
    queryFn: () => getFlashcardScheduleStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const flashcardReviewsQuery = useQuery({
    queryKey: targetUserId
      ? queryKeys.statsFlashcardReviews(targetUserId, filter)
      : ['stats', 'fc-reviews', 'none'],
    queryFn: () => getFlashcardReviews(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const focusQuery = useQuery({
    queryKey: ['focus-sessions', targetUserId, filter],
    queryFn: () => getPomodoroStats(targetUserId!, filter),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <HeaderTitleCard
          title={viewingPartner ? 'Partner Statistics' : 'Statistics'}
          subtitle="All study progress, analytics & history"
          backUrl="/home"
        />

        <PartnerToggle
          viewingPartner={viewingPartner}
          hasPartner={!!partnerId}
          onToggle={(v) => setViewingPartner(v)}
        />
      </div>

      {viewingPartner && !partnerId ? (
        <div className="neu-card rounded-[20px] p-6">
          <EmptyState
            title="No partner connected"
            description="Link with an accountability partner from your profile to view their statistics."
          />
        </div>
      ) : partnerIdQuery.isLoading && !userStatsQuery.data ? (
        <Loading message="Loading statistics..." />
      ) : (
        <div className="space-y-5">
          <TimeFilterBar value={filter} onChange={setFilter} />

          <OverviewSection
            userStats={userStatsQuery.data ?? null}
            achievements={achievementsQuery.data ?? []}
            activityRows={activityQuery.data ?? []}
            isLoading={userStatsQuery.isLoading}
            error={userStatsQuery.error ? String(userStatsQuery.error) : null}
            onRetry={() => userStatsQuery.refetch()}
            accountInfo={
              !viewingPartner
                ? { name: profile?.full_name, email: user?.email }
                : null
            }
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <AccountabilitySection
              stats={accountabilityStats}
              isLoading={reportsQuery.isLoading}
              error={reportsQuery.error ? String(reportsQuery.error) : null}
              onRetry={() => reportsQuery.refetch()}
            />

            <FocusHoursSection
              stats={focusQuery.data ?? null}
              isLoading={focusQuery.isLoading}
              error={focusQuery.error ? String(focusQuery.error) : null}
              onRetry={() => focusQuery.refetch()}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <PYQSection
              stats={pyqQuery.data ?? null}
              isLoading={pyqQuery.isLoading}
              error={pyqQuery.error ? String(pyqQuery.error) : null}
              onRetry={() => pyqQuery.refetch()}
            />

            <FlashcardSection
              scheduleStats={flashcardScheduleQuery.data ?? null}
              reviewsCount={(flashcardReviewsQuery.data ?? []).length}
              userStats={userStatsQuery.data ?? null}
              isLoading={flashcardScheduleQuery.isLoading || flashcardReviewsQuery.isLoading}
              error={
                flashcardScheduleQuery.error ? String(flashcardScheduleQuery.error) : null
              }
              onRetry={() => {
                flashcardScheduleQuery.refetch();
                flashcardReviewsQuery.refetch();
              }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <VocabularySection
              stats={vocabQuery.data ?? null}
              activityRows={activityQuery.data ?? []}
              isLoading={vocabQuery.isLoading}
              error={vocabQuery.error ? String(vocabQuery.error) : null}
              onRetry={() => vocabQuery.refetch()}
            />

            <GrammarSection
              stats={grammarQuery.data ?? null}
              topicBreakdown={topicBreakdown}
              isLoading={grammarQuery.isLoading}
              error={grammarQuery.error ? String(grammarQuery.error) : null}
              onRetry={() => grammarQuery.refetch()}
            />
          </div>

          <WaterSection
            waterRows={waterQuery.data ?? []}
            isLoading={waterQuery.isLoading}
            error={waterQuery.error ? String(waterQuery.error) : null}
            onRetry={() => waterQuery.refetch()}
          />

          <DailyActivitySection
            activityRows={activityQuery.data ?? []}
            isLoading={activityQuery.isLoading}
            error={activityQuery.error ? String(activityQuery.error) : null}
            onRetry={() => activityQuery.refetch()}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <RecentReportsSection
              reports={reportsQuery.data ?? []}
              isLoading={reportsQuery.isLoading}
              error={reportsQuery.error ? String(reportsQuery.error) : null}
              onRetry={() => reportsQuery.refetch()}
            />

            <AchievementsSection
              achievements={achievementsQuery.data ?? []}
              isLoading={achievementsQuery.isLoading}
              error={achievementsQuery.error ? String(achievementsQuery.error) : null}
              onRetry={() => achievementsQuery.refetch()}
            />
          </div>
        </div>
      )}
      </div>
    </AppShell>
  );
}
