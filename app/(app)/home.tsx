import { useCallback, useEffect, useRef } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useFocusEffect } from 'expo-router';
import { format } from 'date-fns';
import { ArrowRight, CalendarDays, CheckCircle2, Sparkles, Users } from 'lucide-react-native';
import { Platform } from 'react-native';

import {
  Button,
  Card,
  CreativeToolsGrid,
  HeaderTitleCard,
  HomeStatsBar,
  Loading,
  NotificationBadge,
  Screen,
} from '@/components/ui';
import { CampaignProgressCard } from '@/features/campaign/campaign-progress-card';
import { CompanionStage } from '@/features/companion/components/companion-stage';
import { notificationService } from '@/services/backend';
import { getCurrentPlan } from '@/services/planner-read.service';
import { getUserStats } from '@/services/statistics.service';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import { useAuthStore } from '@/stores';
import { useCampaignStore } from '@/stores/campaign-store';
import { neuRaisedSmStyle, spacing } from '@/theme';

export default function HomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const campaignShowOnHome = useCampaignStore((s) => s.showOnHome);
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
              subtitle="Daily Study Space"
              rightContent={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View
                    style={[
                      neuRaisedSmStyle,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: '#F2DFAC',
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        borderTopColor: 'rgba(255, 253, 244, 0.92)',
                        borderBottomColor: 'rgba(180, 155, 95, 0.55)',
                      },
                    ]}
                  >
                    <CalendarDays size={11} color="#086288" strokeWidth={2.4} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#086288' }}>
                      {format(new Date(), 'MMM d')}
                    </Text>
                  </View>
                  <View
                    style={[
                      neuRaisedSmStyle,
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 3,
                        backgroundColor: '#FFE4CE',
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 999,
                        borderTopColor: 'rgba(255, 248, 240, 0.92)',
                        borderBottomColor: 'rgba(184, 110, 65, 0.48)',
                        ...(Platform.OS === 'web'
                          ? ({
                              boxShadow:
                                '2px 3px 6px rgba(184, 110, 65, 0.35), -2px -2px 5px rgba(255, 253, 244, 0.85)',
                            } as any)
                          : {}),
                      },
                    ]}
                  >
                    <Sparkles size={10} color="#B84208" strokeWidth={2.4} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#B84208' }}>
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

          {/* Optional Pinned Inline Campaign Progress Card */}
          {campaignShowOnHome ? <CampaignProgressCard showManageLink /> : null}

          {/* Partner Connection Banner when no partner linked */}
          {!profile?.partner_id ? (
            <Card>
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: '#4D8DBA',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Users size={22} color="#FFFFFF" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: '#063B54' }}>
                      Dual Accountability Study Buddy
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '500', color: '#2E5E76', marginTop: 2 }}>
                      Link with your study partner to review each other's daily proof photos and lock streaks.
                    </Text>
                  </View>
                </View>
                <Button
                  size="md"
                  icon={<ArrowRight size={15} color="#FFEFC4" strokeWidth={2.4} />}
                  onPress={() => router.push('/(auth)/partner-linking' as any)}
                >
                  Connect Partner
                </Button>
              </View>
            </Card>
          ) : null}

          {/* Tools Grid Header + 8 Inverted Coastal Tiles */}
          <View style={{ gap: spacing[8] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 4, height: 14, borderRadius: 99, backgroundColor: '#FFEFC4' }} />
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: '#FFEFC4',
                    letterSpacing: 0.9,
                    textTransform: 'uppercase',
                  }}
                >
                  Study Space & Specialized Tools
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <CheckCircle2 size={13} color="#FFEFC4" strokeWidth={2.2} />
                <Text
                  onPress={() => router.push('/(app)/accountability')}
                  style={{ fontSize: 11, fontWeight: '800', color: '#FFEFC4' }}
                >
                  Today's Plan
                </Text>
              </View>
            </View>
            <CreativeToolsGrid />
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
