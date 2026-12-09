import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { format } from 'date-fns';
import { CalendarDays, Flag, ChevronRight } from 'lucide-react-native';

import {
  Card,
  CreativeToolsGrid,
  HeaderTitleCard,
  HomeStatsBar,
  Loading,
  NotificationBadge,
  Screen,
} from '@/components/ui';
import { CompanionStage } from '@/features/companion/components/companion-stage';
import { notificationService, reportService } from '@/services/backend';
import { getCurrentPlan } from '@/services/planner-read.service';
import { getUserStats } from '@/services/statistics.service';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import { useAuthStore } from '@/stores';
import { useCampaignStore } from '@/stores/campaign-store';
import { spacing } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const campaignShowOnHome = useCampaignStore((s) => s.showOnHome);
  const campaignTitle = useCampaignStore((s) => s.campaignTitle);
  const channelRef = useRef<ReturnType<typeof notificationService.subscribe> | null>(null);
  const today = todayIso();

  const statsQ = useQuery({
    queryKey: queryKeys.userStats,
    queryFn: () => getUserStats(user?.id),
    enabled: !!user,
  });

  const planQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  useFocusEffect(
    useCallback(() => {
      void statsQ.refetch();
      void planQ.refetch();
    }, [statsQ, planQ]),
  );

  // Notifications
  useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => notificationService.listUnread(),
    enabled: !!user,
  });

  useEffect(() => {
    channelRef.current = notificationService.subscribe((notification) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
      void queryClient.invalidateQueries({ queryKey: queryKeys.achievements });
      void queryClient.invalidateQueries({ queryKey: queryKeys.mascotFeed });
      void queryClient.invalidateQueries({ queryKey: queryKeys.mascotUnread });
      if (
        notification.type === 'submission_approved' ||
        notification.type === 'submission_rejected'
      ) {
        void queryClient.invalidateQueries({ queryKey: ['reports'] });
        void queryClient.invalidateQueries({ queryKey: ['current-plan'] });
        void queryClient.invalidateQueries({ queryKey: ['initial-plan'] });
        void queryClient.invalidateQueries({ queryKey: ['my-submission'] });
      }
    });
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [queryClient]);

  const stats = statsQ.data;
  const firstName = profile?.full_name?.split(' ')[0] ?? 'there';
  const todayTasks = ((planQ.data as any)?.current_tasks ?? []) as {
    completed_minutes?: number | null;
    estimated_minutes?: number | null;
  }[];

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[16], paddingBottom: 120 }}>
          {/* Top Coastal Header Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <HeaderTitleCard
              style={{ flex: 1, minWidth: 0 }}
              title={`Hello, ${firstName}`}
              subtitle="Study Space"
              rightContent={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: '#FFEFC4',
                      borderWidth: 1,
                      borderColor: 'rgba(6, 59, 84, 0.12)',
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                    }}
                  >
                    <CalendarDays size={11} color="#086288" strokeWidth={2.4} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#063B54' }}>
                      {format(new Date(), 'MMM d')}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: '#086288',
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFEFC4' }}>
                      Lv.{stats?.level ?? 1}
                    </Text>
                  </View>
                </View>
              }
            />
            <NotificationBadge />
          </View>

          {/* Synchronized Companion Stage (Starry Beige + Separated Photo Frame) */}
          <CompanionStage />

          {/* Compact Progress Summary Strip */}
          {statsQ.isLoading && !stats ? (
            <Loading />
          ) : (
            <HomeStatsBar
              todayTasks={todayTasks}
              totalMinutes={stats?.total_minutes ?? 0}
              approvedDays={stats?.approved_days ?? 0}
              streak={stats?.current_streak ?? 0}
            />
          )}

          {/* Optional Pinned Campaign Shortcut */}
          {campaignShowOnHome ? (
            <Pressable onPress={() => router.push('/(app)/campaign')}>
              <Card>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        backgroundColor: '#F2DFAC',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Flag size={16} color="#086288" strokeWidth={2.3} />
                    </View>
                    <View>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#2E5E76' }}>
                        PINNED CAMPAIGN
                      </Text>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                        {campaignTitle}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={16} color="#086288" />
                </View>
              </Card>
            </Pressable>
          ) : null}

          {/* Tools Grid Header + 8 Inverted Coastal Tiles */}
          <View style={{ gap: spacing[8] }}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '800',
                color: '#FFEFC4',
                letterSpacing: 1.0,
                textTransform: 'uppercase',
              }}
            >
              STUDY SPACE & TOOLS
            </Text>
            <CreativeToolsGrid />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
