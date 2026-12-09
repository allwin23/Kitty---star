import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  FileText,
  Flame,
  MessageSquare,
  Sparkles,
  XCircle,
} from 'lucide-react-native';

import { notificationService, plannerService, reportService } from '@/services/backend';
import { getPartnerProfile } from '@/services/planner-read.service';
import { queryKeys } from '@/lib/query-keys';
import { formatHoursRatio } from '@/frontend/src/lib/format-hours';
import { useAuthStore } from '@/stores';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeaderTitleCard,
  Loading,
  Screen,
} from '@/components/ui';
import { neuCanvasTrayStyle, neuRaisedSmStyle, neuWellStyle, spacing } from '@/theme';

interface ReportTaskRow {
  id: string;
  title: string;
  estimated_minutes?: number | null;
  completed_minutes?: number | null;
  completed?: boolean | null;
  order?: number | null;
}

interface ReportItem {
  id: string;
  user_id: string;
  date: string;
  planned_tasks: number;
  completed_tasks: number;
  planned_minutes?: number | null;
  completed_minutes: number;
  approval_status: string;
  xp_earned: number;
  streak_after_day: number;
  review_comment?: string | null;
  report_tasks?: ReportTaskRow[] | ReportTaskRow | null;
}

export default function ReportsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const partnerId = profile?.partner_id ?? null;

  const [selectedTab, setSelectedTab] = useState<'my' | 'partner'>('my');
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  const channelRef = useRef<ReturnType<typeof notificationService.subscribe> | null>(null);
  const reportsChannelRef = useRef<ReturnType<typeof reportService.subscribeToReports> | null>(
    null,
  );

  const reportsQ = useQuery({
    queryKey: queryKeys.reports,
    queryFn: () => reportService.list(),
    enabled: !!user,
  });

  const partnerProfileQ = useQuery({
    queryKey: queryKeys.partnerProfile,
    queryFn: getPartnerProfile,
    enabled: !!user,
  });

  const partnerName =
    partnerProfileQ.data?.full_name?.trim() ||
    partnerProfileQ.data?.email?.split('@')[0] ||
    'Partner';

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;

    reportsChannelRef.current = reportService.subscribeToReports(userId, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
      void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
    });

    channelRef.current = notificationService.subscribe((notification) => {
      if (
        notification.user_id === userId &&
        (notification.type === 'submission_approved' || notification.type === 'submission_rejected')
      ) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
        void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
      }
    });

    return () => {
      if (reportsChannelRef.current) {
        plannerService.unsubscribe(reportsChannelRef.current);
      }
      channelRef.current?.unsubscribe();
    };
  }, [userId, queryClient]);

  const allReports = (reportsQ.data ?? []) as unknown as ReportItem[];
  const myReports = user?.id ? allReports.filter((r) => r.user_id === user.id) : allReports;
  const partnerReports = partnerId ? allReports.filter((r) => r.user_id === partnerId) : [];
  const activeReports = selectedTab === 'partner' && partnerId ? partnerReports : myReports;

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={reportsQ.isFetching}
            onRefresh={() => void reportsQ.refetch()}
          />
        }
      >
        <View style={{ gap: spacing[16], paddingBottom: 140 }}>
          {/* Revamped Header matching Next.js Reports History */}
          <HeaderTitleCard
            title="Daily Accountability Reports"
            subtitle="Complete record of approved & reviewed study days"
            backUrl="/(app)/accountability"
          />

          {/* Coastal Ocean Tab Switcher (My Reports vs Partner's Reports) */}
          {partnerId ? (
            <View style={styles.tabTray}>
              <Pressable
                onPress={() => setSelectedTab('my')}
                style={[styles.tabPill, selectedTab === 'my' && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, selectedTab === 'my' && styles.tabTextActive]}>
                  {`My Reports (${myReports.length})`}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSelectedTab('partner')}
                style={[styles.tabPill, selectedTab === 'partner' && styles.tabPillActive]}
              >
                <Text style={[styles.tabText, selectedTab === 'partner' && styles.tabTextActive]}>
                  {`${partnerName}'s Reports (${partnerReports.length})`}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {reportsQ.isLoading ? (
            <Loading message="Loading reports history..." />
          ) : reportsQ.error ? (
            <ErrorState
              error={(reportsQ.error as Error).message}
              onRetry={() => void reportsQ.refetch()}
            />
          ) : activeReports.length === 0 ? (
            <Card>
              <EmptyState
                icon={<FileText size={28} color="#086288" />}
                title="No past reports yet"
                description={
                  selectedTab === 'partner'
                    ? `${partnerName} has no approved or rejected report history yet.`
                    : 'Submit daily proof and get it verified by your partner to compile your first report!'
                }
              />
            </Card>
          ) : (
            <View style={{ gap: 14 }}>
              {activeReports.map((rep) => {
                const isApproved = rep.approval_status === 'approved';
                const isExpanded = expandedReportId === rep.id;
                const rawTasks = Array.isArray(rep.report_tasks)
                  ? rep.report_tasks
                  : rep.report_tasks
                    ? [rep.report_tasks]
                    : [];
                const tasks = [...rawTasks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
                const plannedMins = Math.max(
                  0,
                  Number(rep.planned_minutes) ||
                    tasks.reduce((s, t) => s + Math.max(0, Number(t.estimated_minutes) || 0), 0),
                );

                return (
                  <Card key={rep.id}>
                    <View style={{ gap: 14 }}>
                      {/* Header Row */}
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 }}>
                          <View style={styles.statusIconBox}>
                            {isApproved ? (
                              <CheckCircle2 size={20} color="#187958" strokeWidth={2.2} />
                            ) : (
                              <XCircle size={20} color="#B43228" strokeWidth={2.2} />
                            )}
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.dateTitle} numberOfLines={1}>
                              {format(new Date(rep.date + 'T00:00:00'), 'EEEE, MMM d, yyyy')}
                            </Text>
                            <Text style={styles.dateSubtitle} numberOfLines={1}>
                              {`${rep.completed_tasks}/${rep.planned_tasks} tasks • ${formatHoursRatio(rep.completed_minutes, plannedMins)} studied`}
                            </Text>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={[
                              styles.statusPill,
                              { backgroundColor: isApproved ? '#DAF3E9' : '#FCE3E0' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusPillText,
                                { color: isApproved ? '#187958' : '#B43228' },
                              ]}
                            >
                              {rep.approval_status.toUpperCase()}
                            </Text>
                          </View>

                          <Pressable
                            onPress={() => setExpandedReportId(isExpanded ? null : rep.id)}
                            accessibilityLabel={isExpanded ? 'Hide report details' : 'View report details'}
                            style={styles.expandBtn}
                          >
                            {isExpanded ? (
                              <ChevronUp size={16} color="#063B54" strokeWidth={2.3} />
                            ) : (
                              <ChevronDown size={16} color="#063B54" strokeWidth={2.3} />
                            )}
                          </Pressable>
                        </View>
                      </View>

                      {/* 2x2 Metrics Grid */}
                      <View style={styles.metricsGrid}>
                        <View style={styles.metricWell}>
                          <Text style={styles.microLabel}>TASKS DONE</Text>
                          <Text style={styles.metricVal}>
                            {`${rep.completed_tasks} / ${rep.planned_tasks}`}
                          </Text>
                        </View>

                        <View style={styles.metricWell}>
                          <Text style={styles.microLabel}>HOURS STUDIED</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                            <Clock size={13} color="#4D8DBA" strokeWidth={2.3} />
                            <Text style={styles.metricVal}>
                              {formatHoursRatio(rep.completed_minutes, plannedMins)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricWell}>
                          <Text style={styles.microLabel}>XP EARNED</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                            <Sparkles size={13} color="#4D8DBA" strokeWidth={2.3} />
                            <Text style={[styles.metricVal, { color: '#086288' }]}>
                              {`+${rep.xp_earned} XP`}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.metricWell}>
                          <Text style={styles.microLabel}>STREAK</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                            <Flame size={13} color="#086288" strokeWidth={2.3} />
                            <Text style={styles.metricVal}>{`${rep.streak_after_day}d`}</Text>
                          </View>
                        </View>
                      </View>

                      {/* Partner Comment */}
                      {rep.review_comment ? (
                        <View style={styles.commentWell}>
                          <MessageSquare size={14} color="#086288" strokeWidth={2.2} />
                          <Text style={styles.commentText}>
                            <Text style={{ fontWeight: '800' }}>Partner note: </Text>
                            {`"${rep.review_comment}"`}
                          </Text>
                        </View>
                      ) : null}

                      {/* Expandable Task Breakdown + Report Detail Link */}
                      {isExpanded ? (
                        <View style={styles.breakdownSection}>
                          <Text style={styles.microLabel}>{`TASK BREAKDOWN (${tasks.length})`}</Text>
                          {tasks.length === 0 ? (
                            <Text style={{ fontSize: 12, color: '#2E5E76' }}>
                              No individual task breakdown stored for this day.
                            </Text>
                          ) : (
                            <View style={{ gap: 6 }}>
                              {tasks.map((task) => {
                                const done = Boolean(task.completed);
                                return (
                                  <View key={task.id} style={styles.taskRow}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                                      {done ? (
                                        <CheckCircle2 size={15} color="#187958" strokeWidth={2.2} />
                                      ) : (
                                        <Circle size={15} color="#5D8296" strokeWidth={2} />
                                      )}
                                      <Text
                                        numberOfLines={1}
                                        style={[
                                          styles.taskRowTitle,
                                          !done && { color: '#2E5E76' },
                                        ]}
                                      >
                                        {task.title}
                                      </Text>
                                    </View>
                                    <Text style={styles.taskRowTime}>
                                      {formatHoursRatio(
                                        task.completed_minutes ?? 0,
                                        task.estimated_minutes ?? 0,
                                      )}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          )}

                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() =>
                              router.push({
                                pathname: '/(app)/accountability/report',
                                params: { reportId: rep.id },
                              })
                            }
                          >
                            Open Full Day Report →
                          </Button>
                        </View>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabTray: {
    ...neuCanvasTrayStyle,
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: '#FFF6DC',
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFEFC4',
  },
  tabTextActive: {
    color: '#086288',
  },
  statusIconBox: {
    ...neuRaisedSmStyle,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
  dateSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E5E76',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  expandBtn: {
    ...neuRaisedSmStyle,
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricWell: {
    ...neuWellStyle,
    width: '48%',
    flexGrow: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#2E5E76',
    textTransform: 'uppercase',
  },
  metricVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
  commentWell: {
    ...neuWellStyle,
    borderRadius: 12,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  commentText: {
    fontSize: 12,
    color: '#063B54',
    flex: 1,
    lineHeight: 17,
  },
  breakdownSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
    gap: 10,
  },
  taskRow: {
    ...neuWellStyle,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  taskRowTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#063B54',
    flex: 1,
  },
  taskRowTime: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2E5E76',
    fontVariant: ['tabular-nums'],
  },
});
