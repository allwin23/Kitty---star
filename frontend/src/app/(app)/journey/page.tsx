'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Loading } from '@/components/ui/Loading';
import {
  JourneyHeader,
  JourneyHistoryCard,
  JourneyNode,
  JourneyProgressCard,
  JourneyViewSwitcher,
  LockedRewardCard,
  PartnerRewardEditor,
  RewardRevealModal,
  UnlockedRewardCard,
} from '@/features/journey/components';
import { queryKeys } from '@/lib/query-keys';
import {
  journeyService,
  type AttachChallengeInput,
  type EditMilestoneInput,
  type MilestoneWithChallenge,
} from '@/services/journey.service';
import {
  getDailyActivity,
  getPartnerIdForCurrentUser,
  getUserStats,
} from '@/services/statistics.service';
import { useAuthStore } from '@/stores/auth-store';
import { emitCompanionEvent } from '@/stores/companion-store';

export default function JourneyPage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'my' | 'partner'>('my');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [revealMilestoneId, setRevealMilestoneId] = useState<string | null>(null);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const partnerIdQuery = useQuery({
    queryKey: queryKeys.statsPartnerId,
    queryFn: getPartnerIdForCurrentUser,
    enabled: !!user,
    staleTime: 60_000,
  });

  const partnerId = partnerIdQuery.data ?? null;
  const targetUserId = viewMode === 'partner' ? partnerId : (user?.id ?? null);

  const journeyQuery = useQuery({
    queryKey: targetUserId ? queryKeys.journey(targetUserId) : ['journey', 'none'],
    queryFn: () => journeyService.getOrCreateJourney(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const journey = journeyQuery.data ?? null;

  const milestonesQuery = useQuery({
    queryKey: journey ? queryKeys.journeyMilestones(journey.id) : ['journey-milestones', 'none'],
    queryFn: () => journeyService.getMilestones(journey!.id),
    enabled: !!journey?.id,
    staleTime: 10_000,
  });

  const eventsQuery = useQuery({
    queryKey: journey ? queryKeys.journeyEvents(journey.id) : ['journey-events', 'none'],
    queryFn: () => journeyService.getEvents(journey!.id),
    enabled: !!journey?.id,
    staleTime: 20_000,
  });

  const userStatsQuery = useQuery({
    queryKey: targetUserId ? queryKeys.statsUserStats(targetUserId) : ['stats-user-stats', 'none'],
    queryFn: () => getUserStats(targetUserId!),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  const activityQuery = useQuery({
    queryKey: ['stats', 'today-xp', targetUserId],
    queryFn: () => getDailyActivity(targetUserId!, 'day'),
    enabled: !!targetUserId,
    staleTime: 30_000,
  });

  // Realtime sync across journeys, milestones, challenges, and events
  useEffect(() => {
    if (!journey?.id) return;
    const channel = journeyService.subscribeToJourney(journey.id, () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.journey(targetUserId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.journeyMilestones(journey.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.journeyEvents(journey.id) });
    });
    return () => {
      channel.unsubscribe();
    };
  }, [journey?.id, targetUserId, queryClient]);

  const milestones = useMemo(() => milestonesQuery.data ?? [], [milestonesQuery.data]);
  const currentXP = userStatsQuery.data?.xp ?? 0;
  const currentLevel = userStatsQuery.data?.level ?? 1;
  const todayXP = (activityQuery.data ?? []).reduce((s, r) => s + r.xp_earned, 0);

  // Auto-select first unlocked unclaimed milestone, or first milestone
  useEffect(() => {
    if (milestones.length === 0) {
      setSelectedMilestoneId(null);
      return;
    }
    const stillExists = milestones.some((m) => m.id === selectedMilestoneId);
    if (!selectedMilestoneId || !stillExists) {
      const unclaimedUnlocked = milestones.find((m) => m.is_unlocked && !m.is_claimed);
      setSelectedMilestoneId((unclaimedUnlocked ?? milestones[0]).id);
    }
  }, [milestones, selectedMilestoneId]);

  const selectedMilestone = useMemo(
    () => milestones.find((m) => m.id === selectedMilestoneId) ?? null,
    [milestones, selectedMilestoneId]
  );
  const revealMilestone = useMemo(
    () => milestones.find((m) => m.id === revealMilestoneId) ?? null,
    [milestones, revealMilestoneId]
  );
  const editingMilestone = useMemo(
    () => milestones.find((m) => m.id === editingMilestoneId) ?? null,
    [milestones, editingMilestoneId]
  );

  // Next checkpoint math matching original Expo app/(app)/journey.tsx
  const nextMilestone = useMemo(
    () => milestones.find((m) => !m.is_unlocked) ?? null,
    [milestones]
  );
  const unlockedMilestones = useMemo(
    () => milestones.filter((m) => m.is_unlocked),
    [milestones]
  );
  const prevMilestoneXP =
    unlockedMilestones.length > 0
      ? unlockedMilestones[unlockedMilestones.length - 1].required_xp
      : 0;
  const nextMilestoneXP =
    nextMilestone?.required_xp ??
    (milestones.length > 0 ? milestones[milestones.length - 1].required_xp : 100);
  const remainingXP = Math.max(0, nextMilestoneXP - currentXP);

  // Mutations
  const claimMutation = useMutation({
    mutationFn: (milestoneId: string) => journeyService.claimReward(milestoneId),
    onSuccess: (data) => {
      setActionError(null);
      if (targetUserId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.journey(targetUserId) });
      }
      if (journey?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyMilestones(journey.id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyEvents(journey.id) });
      }
      setRevealMilestoneId(null);
      emitCompanionEvent('PartnerSentAward', {
        headline: 'Reward Claimed!',
        subtext: `Claimed "${data.reward_title}" at ${data.required_xp} XP!`,
      });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Failed to claim reward.');
    },
  });

  const editMutation = useMutation({
    mutationFn: (input: EditMilestoneInput) => journeyService.editMilestone(input),
    onSuccess: () => {
      setActionError(null);
      if (journey?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyMilestones(journey.id) });
      }
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Failed to update milestone.');
    },
  });

  const attachChallengeMutation = useMutation({
    mutationFn: (input: AttachChallengeInput) => journeyService.attachChallenge(input),
    onSuccess: () => {
      setActionError(null);
      if (journey?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyMilestones(journey.id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyEvents(journey.id) });
      }
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Failed to attach challenge.');
    },
  });

  const expandMutation = useMutation({
    mutationFn: () => journeyService.expandJourney(journey!.id, 5),
    onSuccess: () => {
      setActionError(null);
      if (journey?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyMilestones(journey.id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.journeyEvents(journey.id) });
      }
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Failed to add more checkpoints.');
    },
  });

  const handleNodePress = (m: MilestoneWithChallenge) => {
    setSelectedMilestoneId(m.id);
    if (viewMode === 'my' && m.is_unlocked && !m.is_claimed) {
      setRevealMilestoneId(m.id);
    } else if (viewMode === 'partner') {
      setEditingMilestoneId(m.id);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <HeaderTitleCard
          title="XP Journey"
          subtitle="Every step unlocks a surprise milestone reward"
          backUrl="/home"
        />

        <JourneyViewSwitcher
          viewMode={viewMode}
          hasPartner={!!partnerId}
          onChange={(mode) => {
            setViewMode(mode);
            setSelectedMilestoneId(null);
            setActionError(null);
          }}
        />
      </div>

      {actionError && (
        <div className="neu-card rounded-[16px] p-3 border border-[var(--semantic-danger)]/40 text-xs font-semibold text-[var(--semantic-danger)]">
          {actionError}
        </div>
      )}

      {viewMode === 'partner' && !partnerId ? (
        <Card>
          <EmptyState
            title="No partner linked yet"
            description="Connect with a partner from your profile to manage their rewards."
          />
        </Card>
      ) : journeyQuery.error ? (
        <Card>
          <ErrorState
            message={
              journeyQuery.error instanceof Error
                ? journeyQuery.error.message
                : 'Failed to load journey.'
            }
            onRetry={() => journeyQuery.refetch()}
          />
        </Card>
      ) : (journeyQuery.isLoading || milestonesQuery.isLoading) && milestones.length === 0 ? (
        <Loading message="Loading journey path..." />
      ) : (
        <div className="space-y-5">
          <JourneyHeader
            currentXP={currentXP}
            level={currentLevel}
            todayXP={todayXP}
            nextMilestoneXP={nextMilestoneXP}
            remainingXP={remainingXP}
            isPartnerView={viewMode === 'partner'}
          />

          {nextMilestone && (
            <JourneyProgressCard
              currentXP={currentXP}
              prevXP={prevMilestoneXP}
              nextXP={nextMilestone.required_xp}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Reward Path Timeline */}
            <div className="lg:col-span-6">
              <Card>
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="neu-section-bar bg-[var(--accent-tertiary)]" />
                      <h2 className="text-base font-bold text-[var(--text-primary)] font-heading">
                        Reward Path
                      </h2>
                    </div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Tap any milestone to inspect{viewMode === 'partner' ? ' or edit' : ''}
                    </span>
                  </div>

                  {milestones.length === 0 ? (
                    <EmptyState
                      title="No milestones yet"
                      description="Expand checkpoints to start your reward journey."
                    />
                  ) : (
                    <div className="relative py-2 flex flex-col items-center">
                      <div
                        aria-hidden="true"
                        className="absolute top-8 bottom-8 w-1 rounded-full bg-[var(--surface-recessed)]"
                      />
                      <div className="relative z-10 w-full flex flex-col items-center gap-2">
                        {milestones.map((m) => (
                          <JourneyNode
                            key={m.id}
                            milestone={m}
                            isNextTarget={nextMilestone?.id === m.id}
                            isSelected={selectedMilestone?.id === m.id}
                            isPartner={viewMode === 'partner'}
                            onPress={() => handleNodePress(m)}
                            onEdit={
                              viewMode === 'partner'
                                ? () => setEditingMilestoneId(m.id)
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {viewMode === 'my' && journey && (
                    <div className="pt-2 flex justify-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => expandMutation.mutate()}
                        loading={expandMutation.isPending}
                      >
                        {expandMutation.isPending ? 'Expanding...' : '+ Add 5 More Checkpoints'}
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Selected Milestone Detail & History */}
            <div className="lg:col-span-6 space-y-5">
              {selectedMilestone && (
                <>
                  {!selectedMilestone.is_unlocked && viewMode === 'my' ? (
                    <LockedRewardCard milestone={selectedMilestone} currentXP={currentXP} />
                  ) : (
                    <UnlockedRewardCard
                      milestone={selectedMilestone}
                      onClaim={
                        viewMode === 'my'
                          ? () => claimMutation.mutate(selectedMilestone.id)
                          : undefined
                      }
                      isClaiming={claimMutation.isPending}
                      isPartnerView={viewMode === 'partner'}
                      onEdit={
                        viewMode === 'partner'
                          ? () => setEditingMilestoneId(selectedMilestone.id)
                          : undefined
                      }
                    />
                  )}
                </>
              )}

              <JourneyHistoryCard events={eventsQuery.data ?? []} />
            </div>
          </div>
        </div>
      )}

      <RewardRevealModal
        milestone={revealMilestone}
        isOpen={!!revealMilestone}
        onClose={() => setRevealMilestoneId(null)}
        onClaim={() => {
          if (revealMilestone) {
            claimMutation.mutate(revealMilestone.id);
          }
        }}
        isClaiming={claimMutation.isPending}
      />

      <PartnerRewardEditor
        milestone={editingMilestone}
        isOpen={!!editingMilestone}
        onClose={() => setEditingMilestoneId(null)}
        onSave={async (data) => {
          if (!editingMilestone) return;
          await editMutation.mutateAsync({
            milestone_id: editingMilestone.id,
            ...data,
          });
        }}
        onAttachChallenge={async (challengeData) => {
          if (!editingMilestone) return;
          await attachChallengeMutation.mutateAsync({
            milestone_id: editingMilestone.id,
            ...challengeData,
          });
        }}
        isSaving={editMutation.isPending || attachChallengeMutation.isPending}
      />
      </div>
    </AppShell>
  );
}
