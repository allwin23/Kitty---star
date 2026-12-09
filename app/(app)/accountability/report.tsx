/**
 * Report Detail Screen
 * Shows the complete finalized daily_report with report_tasks.
 */
import { Pressable, ScrollView, Text, useColorScheme, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format } from 'date-fns';

import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';
import { Card, ErrorState, Loading, Screen, HeaderTitleCard } from '@/components/ui';
import { colors, spacing, typography } from '@/theme';
import { formatHoursLabel, formatHoursRatio } from '@/frontend/src/lib/format-hours';

async function fetchReport(id: string) {
  const { data, error } = await supabase
    .from('daily_reports')
    .select('*, report_tasks(*)')
    .eq('id', id)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export default function ReportDetailScreen() {
  const colorScheme = useColorScheme();
  const palette = colors[colorScheme === 'dark' ? 'dark' : 'light'];
  const cardText = colors.light.text;
  const cardMutedText = colors.light.mutedText;
  const cardPrimary = colors.light.primary;
  const cardBorder = 'rgba(8, 98, 136, 0.20)';
  const router = useRouter();
  const { reportId } = useLocalSearchParams<{ reportId: string }>();

  const reportQ = useQuery({
    queryKey: queryKeys.report(reportId),
    queryFn: () => fetchReport(reportId),
    enabled: !!reportId,
  });

  const r = reportQ.data as unknown as {
    id: string;
    date: string;
    planned_minutes: number;
    completed_minutes: number;
    planned_tasks: number;
    completed_tasks: number;
    total_pomodoros: number;
    approval_status: string;
    review_comment: string | null;
    xp_earned: number;
    streak_after_day: number;
    report_tasks: {
      id: string;
      title: string;
      estimated_minutes: number;
      completed_minutes: number;
      completed: boolean;
      pomodoros: number;
      order: number;
    }[];
  } | null;

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing.lg, paddingBottom: 120 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
              <Text style={{ color: palette.text, fontSize: 20, fontWeight: '800' }}>
                ←
              </Text>
            </Pressable>
            <HeaderTitleCard title="Report Detail" showWavingHand={false} />
          </View>

          {reportQ.isLoading ? (
            <Loading />
          ) : reportQ.error ? (
            <ErrorState
              error={(reportQ.error as Error).message}
              onRetry={() => void reportQ.refetch()}
            />
          ) : r ? (
            <>
              {/* Summary */}
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <Text style={[typography.title, { color: cardText }]}>
                    {format(new Date(r.date), 'EEEE, d MMMM yyyy')}
                  </Text>
                  <Text
                    style={{
                      color: r.approval_status === 'approved' ? '#16a34a' : cardPrimary,
                      fontWeight: '700',
                      textTransform: 'capitalize',
                      fontSize: 16,
                    }}
                  >
                    {r.approval_status === 'approved' ? '✓ Approved' : '✗ Rejected'}
                  </Text>
                  {r.review_comment ? (
                    <Text style={{ color: cardMutedText, fontSize: 14 }}>
                      Partner note: &quot;{r.review_comment}&quot;
                    </Text>
                  ) : null}

                  {/* Stats grid */}
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      gap: spacing.md,
                      marginTop: spacing.sm,
                    }}
                  >
                    {[
                      { label: 'Tasks Done', value: `${r.completed_tasks}/${r.planned_tasks}` },
                      { label: 'Hours Done', value: formatHoursLabel(r.completed_minutes) },
                      { label: 'Study Time', value: `${r.completed_minutes}m` },
                      { label: 'XP Earned', value: `+${r.xp_earned}` },
                      { label: 'Streak', value: `${r.streak_after_day}d` },
                    ].map((s) => (
                      <View key={s.label} style={{ alignItems: 'center', minWidth: 80 }}>
                        <Text style={{ fontWeight: '700', fontSize: 20, color: cardPrimary }}>
                          {s.value}
                        </Text>
                        <Text style={{ color: cardMutedText, fontSize: 11 }}>{s.label}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </Card>

              {/* Task breakdown */}
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <Text style={{ color: cardText, fontWeight: '700', fontSize: 16 }}>
                    Task Breakdown
                  </Text>
                  {r.report_tasks
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((t) => (
                      <View
                        key={t.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: spacing.sm,
                          borderBottomColor: cardBorder,
                          borderBottomWidth: 1,
                          paddingVertical: spacing.xs,
                        }}
                      >
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 4,
                            backgroundColor: t.completed ? cardPrimary : 'transparent',
                            borderWidth: 2,
                            borderColor: t.completed ? cardPrimary : cardBorder,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginTop: 2,
                          }}
                        >
                          {t.completed ? (
                            <Text
                              style={{
                                color: palette.primaryText,
                                fontSize: 10,
                                fontWeight: '700',
                              }}
                            >
                              ✓
                            </Text>
                          ) : null}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: cardText,
                              textDecorationLine: t.completed ? 'line-through' : 'none',
                              opacity: t.completed ? 0.6 : 1,
                            }}
                          >
                            {t.title}
                          </Text>
                          <Text style={{ color: cardMutedText, fontSize: 12 }}>
                            {formatHoursRatio(t.completed_minutes, t.estimated_minutes)} (
                            {t.completed_minutes}/{t.estimated_minutes} min)
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: t.completed ? '#16a34a' : cardPrimary,
                            fontSize: 12,
                            fontWeight: '600',
                          }}
                        >
                          {t.completed ? 'Done' : 'Pending'}
                        </Text>
                      </View>
                    ))}
                </View>
              </Card>
            </>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
