import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  CheckCircle2,
  LayoutGrid,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react-native';

import { Button, Card, HeaderTitleCard, Screen, StarryBeigeBackdrop } from '@/components/ui';
import { getCurrentPlan, getPartnerProfile } from '@/services/planner-read.service';
import { testingService } from '@/services/backend';
import { supabase } from '@/lib/supabase';
import { todayIso } from '@/lib/supabase-helpers';
import {
  getWidgetSupportStatus,
  refreshWidgetFromCurrentPlan,
  requestPinTodoWidget,
  type WidgetSupportStatus,
} from '@/lib/widget-bridge';
import { buildWidgetTasksPayload } from '@/lib/widget-payload';
import { useAuthStore } from '@/stores';
import { neuCardStyle, neuRaisedSmStyle, spacing } from '@/theme';

export default function ProfileToolsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, logout } = useAuthStore();
  const [resetting, setResetting] = useState(false);
  const [widgetBusy, setWidgetBusy] = useState(false);
  const [widgetStatus, setWidgetStatus] = useState<WidgetSupportStatus>({
    supported: false,
    canPin: false,
    widgetCount: 0,
  });
  const today = todayIso();

  const partnerQ = useQuery({
    queryKey: ['partner-profile'],
    queryFn: () => getPartnerProfile(),
    enabled: !!user,
  });

  const todayPlanQ = useQuery({
    queryKey: ['current-plan', today],
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  useEffect(() => {
    void getWidgetSupportStatus().then(setWidgetStatus);
  }, []);

  const previewTasks = buildWidgetTasksPayload(
    ((todayPlanQ.data as { current_tasks?: any[] } | null)?.current_tasks ?? []) as any[],
    4,
  );

  const handleAddWidgetToHomeScreen = async () => {
    setWidgetBusy(true);
    try {
      const result = await requestPinTodoWidget();
      if (result.status === 'requested') {
        Alert.alert(
          'Adding Widget',
          'Confirm on Android to add "Today\'s To-Do & Focus" onto your mobile home screen.',
        );
        setTimeout(() => {
          void getWidgetSupportStatus().then(setWidgetStatus);
        }, 1000);
      } else {
        Alert.alert(
          'Add to Mobile Home Screen',
          'Long-press your phone Home Screen → tap Widgets → select "Timer23" → drag "Today\'s To-Do & Focus" onto your home screen.',
        );
      }
    } finally {
      setWidgetBusy(false);
    }
  };

  const handleSyncWidget = async () => {
    setWidgetBusy(true);
    try {
      await todayPlanQ.refetch();
      const ok = await refreshWidgetFromCurrentPlan(today);
      const next = await getWidgetSupportStatus();
      setWidgetStatus(next);
      Alert.alert(
        ok ? 'Widget Synced' : 'Preview Updated',
        ok
          ? "Today's tasks are updated on your home-screen widget."
          : 'Tasks refreshed. Rebuild Android APK if native widget receiver is missing.',
      );
    } finally {
      setWidgetBusy(false);
    }
  };

  const handleResetData = async () => {
    const confirmed =
      Platform.OS === 'web'
        ? window.confirm('Reset all daily plans, tasks, submissions, reports, and notifications?')
        : await new Promise<boolean>((resolve) => {
            Alert.alert(
              'Reset All Study Data?',
              'This clears all daily plans, tasks, submissions, reports, and notification history.',
              [
                { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
                { text: 'Reset', style: 'destructive', onPress: () => resolve(true) },
              ],
            );
          });

    if (!confirmed) return;
    setResetting(true);
    try {
      await testingService.resetAllData();
      queryClient.clear();
      Alert.alert('Success', 'Database reset to a clean slate.');
    } catch (err: any) {
      Alert.alert('Reset Failed', err?.message || 'Could not reset study data.');
    } finally {
      setResetting(false);
    }
  };

  const partner = partnerQ.data;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[16], paddingBottom: 120 }}>
          <HeaderTitleCard
            title="Settings"
            subtitle="Profile, Adding Widget & study preferences"
          />

          {/* Account Summary Card */}
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: 16,
                  backgroundColor: '#064B68',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: '#FFEFC4', fontSize: 22, fontWeight: '800' }}>
                  {profile?.full_name ? profile.full_name[0].toUpperCase() : 'K'}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: '#063B54' }}>
                  {profile?.full_name || 'Study Explorer'}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: '600', color: '#2E5E76' }}>
                  {user?.email}
                </Text>
              </View>
            </View>
          </Card>

          {/* Adding Widget Card (Mobile Home Screen Widget) */}
          <Card>
            <View style={{ gap: 12 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <LayoutGrid size={17} color="#086288" strokeWidth={2.4} />
                  <Text style={{ fontSize: 15, fontWeight: '800', color: '#063B54' }}>
                    Adding Widget
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: widgetStatus.widgetCount > 0 ? '#DAF3E9' : '#FFEFC4',
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '800',
                      color: widgetStatus.widgetCount > 0 ? '#187958' : '#086288',
                    }}
                  >
                    {widgetStatus.widgetCount > 0
                      ? `${widgetStatus.widgetCount} On Home Screen`
                      : 'Mobile Home Screen'}
                  </Text>
                </View>
              </View>

              <Text style={{ fontSize: 12, color: '#2E5E76', lineHeight: 17 }}>
                Add Today&apos;s To-Do &amp; Focus directly to your phone&apos;s home screen. Tap any task
                on the widget to launch Pomodoro for that task in full-screen Swiss takeover mode.
              </Text>

              {/* Preview with 3D pop-out Task & Done cards over animated Blue/Beige Starfield */}
              <View
                style={[
                  neuCardStyle,
                  {
                    backgroundColor: '#FFEFC4',
                    borderRadius: 18,
                    padding: 12,
                    gap: 8,
                    position: 'relative',
                    overflow: 'hidden',
                  },
                ]}
              >
                <StarryBeigeBackdrop outlineBeigeStars />

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    zIndex: 10,
                  }}
                >
                  <View
                    style={[
                      neuRaisedSmStyle,
                      {
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 999,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#086288' }}>
                      Today&apos;s To-Do &amp; Focus
                    </Text>
                  </View>

                  <View
                    style={[
                      neuRaisedSmStyle,
                      {
                        backgroundColor: '#EAF6F0',
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      },
                    ]}
                  >
                    <CheckCircle2 size={12} color="#187958" strokeWidth={2.5} />
                    <Text style={{ fontSize: 10, fontWeight: '800', color: '#187958' }}>
                      {`${previewTasks.filter((t) => t.status === 'completed').length}/${previewTasks.length} Done`}
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 8, zIndex: 10 }}>
                  {previewTasks.length === 0 ? (
                    <View
                      style={[
                        neuRaisedSmStyle,
                        { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
                      ]}
                    >
                      <Text style={{ fontSize: 12, color: '#2E5E76', fontWeight: '600' }}>
                        No tasks scheduled yet — tasks added in Plan appear here automatically.
                      </Text>
                    </View>
                  ) : (
                    previewTasks.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <View
                          key={task.id}
                          style={[
                            neuRaisedSmStyle,
                            {
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              backgroundColor: done ? '#EAF6F0' : '#FFF6DC',
                              borderRightColor: done
                                ? 'rgba(24, 121, 88, 0.28)'
                                : 'rgba(185, 162, 104, 0.48)',
                              borderBottomColor: done
                                ? 'rgba(24, 121, 88, 0.34)'
                                : 'rgba(185, 162, 104, 0.54)',
                              borderRadius: 13,
                              paddingHorizontal: 11,
                              paddingVertical: 9,
                              gap: 8,
                            },
                          ]}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                            <CheckCircle2
                              size={16}
                              color={done ? '#187958' : '#086288'}
                              strokeWidth={2.4}
                            />
                            <Text
                              numberOfLines={1}
                              style={{
                                flex: 1,
                                fontSize: 12,
                                fontWeight: '800',
                                color: done ? '#187958' : '#063B54',
                                textDecorationLine: done ? 'line-through' : 'none',
                              }}
                            >
                              {task.title}
                            </Text>
                          </View>

                          {done ? (
                            <View
                              style={{
                                backgroundColor: '#DAF3E9',
                                borderRadius: 999,
                                paddingHorizontal: 9,
                                paddingVertical: 3,
                              }}
                            >
                              <Text style={{ color: '#187958', fontSize: 10, fontWeight: '800' }}>
                                Done
                              </Text>
                            </View>
                          ) : (
                            <Pressable
                              onPress={() =>
                                router.push(
                                  `/(app)/pomodoro?taskId=${encodeURIComponent(task.id)}&autoStart=1&fullScreen=1` as any,
                                )
                              }
                              style={[
                                neuRaisedSmStyle,
                                {
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 4,
                                  backgroundColor: '#086288',
                                  borderTopColor: 'rgba(125, 186, 224, 0.55)',
                                  borderBottomColor: 'rgba(4, 34, 50, 0.45)',
                                  borderRadius: 9,
                                  paddingHorizontal: 9,
                                  paddingVertical: 5,
                                },
                              ]}
                            >
                              <Play size={10} color="#FFEFC4" fill="#FFEFC4" />
                              <Text style={{ color: '#FFEFC4', fontSize: 10, fontWeight: '800' }}>
                                {task.estimatedMinutes}m
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  style={{ flex: 1 }}
                  disabled={widgetBusy}
                  onPress={() => void handleAddWidgetToHomeScreen()}
                >
                  {widgetBusy ? 'Adding…' : 'Adding Widget'}
                </Button>
                <Pressable
                  disabled={widgetBusy}
                  onPress={() => void handleSyncWidget()}
                  style={[
                    neuRaisedSmStyle,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      backgroundColor: '#FFEFC4',
                      borderRadius: 14,
                      paddingHorizontal: 14,
                      justifyContent: 'center',
                    },
                  ]}
                >
                  <RefreshCw size={14} color="#086288" strokeWidth={2.4} />
                  <Text style={{ color: '#086288', fontWeight: '800', fontSize: 12 }}>Sync</Text>
                </Pressable>
              </View>
            </View>
          </Card>

          {/* Study Partner Card */}
          <Card>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Users size={16} color="#086288" strokeWidth={2.4} />
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#063B54' }}>
                  Connected Study Partner
                </Text>
              </View>
              {partner ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: '#FFEFC4',
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                      {partner.full_name || 'Partner'}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#2E5E76' }}>{partner.email}</Text>
                  </View>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={async () => {
                      await supabase.from('profiles').update({ partner_id: null }).eq('id', user!.id);
                      void partnerQ.refetch();
                    }}
                  >
                    Unlink
                  </Button>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <Text style={{ flex: 1, fontSize: 12, color: '#2E5E76' }}>
                    No partner paired yet. Link up to verify daily goals together.
                  </Text>
                  <Button size="sm" onPress={() => router.push('/(auth)/partner-linking')}>
                    Link Partner
                  </Button>
                </View>
              )}
            </View>
          </Card>

          {/* Notification & Reminder Settings Shortcut */}
          <Card>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Bell size={17} color="#086288" strokeWidth={2.4} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                    Notifications &amp; Focus Profiles
                  </Text>
                  <Text style={{ fontSize: 11, color: '#2E5E76' }}>
                    Configure study alerts &amp; widget pin options
                  </Text>
                </View>
              </View>
              <Button
                size="sm"
                variant="secondary"
                onPress={() => router.push('/(app)/notifications-settings')}
              >
                Open
              </Button>
            </View>
          </Card>

          {/* Developer Reset */}
          <Card>
            <View style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <RotateCcw size={15} color="#B43228" />
                <Text style={{ fontSize: 13, fontWeight: '800', color: '#B43228' }}>
                  Developer &amp; Reset Tools
                </Text>
              </View>
              <Button
                size="sm"
                variant="secondary"
                disabled={resetting}
                onPress={() => void handleResetData()}
              >
                {resetting ? 'Resetting…' : 'Reset Database (Unseed)'}
              </Button>
            </View>
          </Card>

          {/* Sign Out */}
          <Button variant="destructive" onPress={() => void logout()}>
            Sign Out of StudyPartner
          </Button>
        </View>
      </ScrollView>
    </Screen>
  );
}
