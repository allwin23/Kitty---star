/**
 * Accountability Screen
 *
 * Clear sections:
 *  1. Prior Planning (Tomorrow) — edit draft tasks for TOMORROW only
 *  2. My Initial Plan — read-only snapshot created at day start
 *  3. My Today Tasks — live editable checklist with submit button
 *  4. Partner's Live Tasks — real-time read-only view of partner's task progress
 *  5. Partner Submission — partner's pending submission with review button
 *
 * Auto-start: If today has a draft but no plan, auto-duplicate into plans on mount.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { format, addDays } from 'date-fns';
import {
  BookmarkPlus,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  ListChecks,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';

import { plannerService, notificationService } from '@/services/backend';
import {
  getDraft,
  getInitialPlan,
  getCurrentPlan,
  getPartnerCurrentPlan,
  getPartnerSubmission,
  getPartnerProfile,
  getReviewDeadline,
} from '@/services/planner-read.service';
import { queryKeys } from '@/lib/query-keys';
import { syncTodoWidgetTasks } from '@/lib/widget-bridge';
import { useAuthStore, usePomodoroStore } from '@/stores';
import {
  selectAutoAppliedDates,
  selectDefaultTemplate,
  selectUserTemplates,
  usePlanTemplateStore,
  type PlanTemplate,
} from '@/stores/plan-template-store';
import { shouldAutoApplyDefaultTemplate } from '@/frontend/src/stores/plan-template-rules';
import { formatHoursLabel, formatHoursRatio } from '@/frontend/src/lib/format-hours';
import { supabase } from '@/lib/supabase';
import { CompanionBus } from '@/features/companion/event-bus';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeaderTitleCard,
  Loading,
  Screen,
} from '@/components/ui';
import { TodoList, type TodoTask } from '@/features/accountability/todo-list';
import { PomodoroModal } from '@/features/accountability/pomodoro-modal';
import { palette, radius, spacing } from '@/theme';

const getTodayStr = () => format(new Date(), 'yyyy-MM-dd');
const getTomorrowStr = (dateStr: string) =>
  format(addDays(new Date(dateStr + 'T00:00:00'), 1), 'yyyy-MM-dd');

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      style={{ color: palette.textPrimary, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }}
    >
      {children}
    </Text>
  );
}

export default function AccountabilityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const selectTaskForFocus = usePomodoroStore((s) => s.selectTaskForFocus);

  const userIdKey = user?.id ?? 'anon';
  const planTemplateState = usePlanTemplateStore();
  const userTemplates = selectUserTemplates(planTemplateState, userIdKey);
  const defaultTemplate = selectDefaultTemplate(planTemplateState, userIdKey);
  const autoAppliedDates = selectAutoAppliedDates(planTemplateState, userIdKey);

  const [today, setToday] = useState(getTodayStr);
  const tomorrow = getTomorrowStr(today);

  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [showInitialSnapshot, setShowInitialSnapshot] = useState(false);
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateDefault, setNewTemplateDefault] = useState(true);

  const [pomodoroTask, setPomodoroTask] = useState<TodoTask | null>(null);
  const [savingTaskId, setSavingTaskId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const autoStartRef = useRef(false);

  // Check midnight date change dynamically
  const checkMidnightRefresh = useCallback(() => {
    const freshToday = getTodayStr();
    if (freshToday !== today) {
      setToday(freshToday);
      autoStartRef.current = false;
      return true;
    }
    return false;
  }, [today]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkMidnightRefresh();
    }, 10000);
    return () => clearInterval(interval);
  }, [checkMidnightRefresh]);

  // ─── Partner Profile Query ────────────────────────────────────────────────
  const partnerProfileQ = useQuery({
    queryKey: queryKeys.partnerProfile,
    queryFn: getPartnerProfile,
    enabled: !!user,
  });

  const partnerProfile = partnerProfileQ.data;
  const partnerName =
    partnerProfile?.full_name?.trim() || partnerProfile?.email?.split('@')[0] || 'Your partner';

  // ─── My Queries ─────────────────────────────────────────────────────────────

  const currentPlanQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const currentPlan = currentPlanQ.data as {
    id: string;
    status: 'editing' | 'submitted';
    current_tasks: {
      id: string;
      title: string;
      estimated_minutes: number;
      completed_minutes: number;
      completed_pomodoros: number;
      status: 'pending' | 'completed';
      order: number;
    }[];
  } | null;

  // Prior planning is ALWAYS for tomorrow
  const draftQ = useQuery({
    queryKey: queryKeys.draft(tomorrow),
    queryFn: () => getDraft(tomorrow),
    enabled: !!user,
  });

  // Check if today has a draft (for auto-start when the day rolls over)
  const todayDraftQ = useQuery({
    queryKey: queryKeys.draft(today),
    queryFn: () => getDraft(today),
    enabled: !!user && !currentPlan && !currentPlanQ.isLoading,
  });

  const initialPlanQ = useQuery({
    queryKey: queryKeys.initialPlan(today),
    queryFn: () => getInitialPlan(today),
    enabled: !!user,
  });

  const todayReportQ = useQuery({
    queryKey: ['today-report', today],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('daily_reports')
        .select('*, report_tasks(*)')
        .eq('date', today)
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const todayReport = todayReportQ.data;

  useFocusEffect(
    useCallback(() => {
      checkMidnightRefresh();
      void currentPlanQ.refetch();
      void todayReportQ.refetch();
    }, [checkMidnightRefresh, currentPlanQ, todayReportQ]),
  );

  // ─── Auto-start: duplicate today's draft into plans ─────────────────────────

  const startDayMutation = useMutation({
    mutationFn: async () => {
      try {
        return await plannerService.createDailyPlans(today);
      } catch (e: any) {
        // Fallback: create default draft if needed and retry plan creation
        await plannerService.createDraft(today, [
          { title: 'Daily Focus Session', estimated_minutes: 25 },
        ]);
        return await plannerService.createDailyPlans(today);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.initialPlan(today) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
      void queryClient.invalidateQueries({ queryKey: ['draft'] });
      void queryClient.invalidateQueries({ queryKey: ['today-report', today] });
    },
    onError: (e: Error) => {
      autoStartRef.current = false;
      Alert.alert('Error starting day', e.message);
    },
  });

  const todayDraft = todayDraftQ.data as {
    id: string;
    draft_tasks?: { id: string; title: string; estimated_minutes: number; order: number }[];
  } | null;

  const hasTodayDraftTasks = (todayDraft?.draft_tasks ?? []).length > 0;
  const hasTodayReport = !!todayReport;

  useEffect(() => {
    // Auto-start: if today has a draft with tasks but no plan exists, and not finalized yet
    if (
      !currentPlan &&
      !currentPlanQ.isLoading &&
      hasTodayDraftTasks &&
      !todayDraftQ.isLoading &&
      !hasTodayReport &&
      !todayReportQ.isLoading &&
      !autoStartRef.current &&
      !startDayMutation.isPending
    ) {
      autoStartRef.current = true;
      void startDayMutation.mutateAsync();
    }
  }, [
    currentPlan,
    currentPlanQ.isLoading,
    hasTodayDraftTasks,
    todayDraftQ.isLoading,
    hasTodayReport,
    todayReportQ.isLoading,
    startDayMutation,
  ]);

  // ─── Partner Queries ────────────────────────────────────────────────────────

  const partnerPlanQ = useQuery({
    queryKey: queryKeys.partnerPlan(today),
    queryFn: () => getPartnerCurrentPlan(today),
    enabled: !!user,
    refetchInterval: 30000, // Poll every 30s for live updates
  });

  const partnerQ = useQuery({
    queryKey: queryKeys.partnerSubmission,
    queryFn: getPartnerSubmission,
    enabled: !!user,
  });

  const partnerLatestReportQ = useQuery({
    queryKey: ['partner-latest-report', profile?.partner_id],
    queryFn: async () => {
      const pId = profile?.partner_id;
      if (!pId) return null;
      const { data, error } = await supabase
        .from('daily_reports')
        .select('*, report_tasks(*)')
        .eq('user_id', pId)
        .order('date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.partner_id,
  });

  const myLatestReportQ = useQuery({
    queryKey: ['my-latest-report', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('daily_reports')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as { date: string; approval_status: 'approved' | 'rejected'; review_comment: string | null } | null;
    },
    enabled: !!user?.id,
  });

  // ─── Cache invalidation ─────────────────────────────────────────────────────

  const invalidateAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['draft'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.initialPlan(today) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.partnerPlan(today) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.partnerSubmission });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
    void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
    void queryClient.invalidateQueries({ queryKey: ['today-report', today] });
    void queryClient.invalidateQueries({ queryKey: ['partner-latest-report', profile?.partner_id] });
    void queryClient.invalidateQueries({ queryKey: ['my-latest-report', user?.id] });
  }, [queryClient, today, profile?.partner_id, user?.id]);

  // Realtime: listen for notifications to auto-refresh on review events
  const channelRef = useRef<ReturnType<typeof notificationService.subscribe> | null>(null);
  useEffect(() => {
    channelRef.current = notificationService.subscribe(() => {
      invalidateAll();
    });
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [invalidateAll]);

  // Realtime: subscribe to partner's changes (plans, tasks, submissions) for live visibility
  const partnerChannelRef = useRef<ReturnType<
    typeof plannerService.subscribeToPartnerChanges
  > | null>(null);
  const partnerId = profile?.partner_id;
  useEffect(() => {
    if (!partnerId) return;
    partnerChannelRef.current = plannerService.subscribeToPartnerChanges(partnerId, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.partnerPlan(today) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.partnerSubmission });

      CompanionBus.emit({
        eventType: 'PartnerCompletedTask',
        priority: 'high',
        payload: { partnerName, subject: 'Daily Plan' },
      });
    });
    return () => {
      if (partnerChannelRef.current) {
        plannerService.unsubscribe(partnerChannelRef.current);
      }
    };
  }, [partnerId, queryClient]);

  const onRefresh = async () => {
    setRefreshing(true);
    invalidateAll();
    setRefreshing(false);
  };

  // ─── Draft / Prior Planning mutations (always for TOMORROW) ─────────────────

  const draftTasks: TodoTask[] = (
    (
      draftQ.data as {
        draft_tasks?: { id: string; title: string; estimated_minutes: number; order: number }[];
      } | null
    )?.draft_tasks ?? []
  )
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((t) => ({ ...t, status: 'pending' as const }));

  const saveDraftMutation = useMutation({
    mutationFn: (tasks: { title: string; estimated_minutes: number }[]) =>
      plannerService.createDraft(tomorrow, tasks),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.draft(tomorrow) });
    },
    onError: (e: Error) => Alert.alert('Error saving draft', e.message),
  });

  const handleDraftAdd = async (title: string, minutes: number) => {
    const current = draftTasks.map((t) => ({
      title: t.title,
      estimated_minutes: t.estimated_minutes,
    }));
    await saveDraftMutation.mutateAsync([...current, { title, estimated_minutes: minutes }]);
  };

  const handleDraftEdit = async (task: TodoTask, title: string, minutes: number) => {
    const updated = draftTasks.map((t) =>
      t.id === task.id
        ? { title, estimated_minutes: minutes }
        : { title: t.title, estimated_minutes: t.estimated_minutes },
    );
    await saveDraftMutation.mutateAsync(updated);
  };

  const handleDraftDelete = async (taskId: string) => {
    const remaining = draftTasks
      .filter((t) => t.id !== taskId)
      .map((t) => ({ title: t.title, estimated_minutes: t.estimated_minutes }));
    await saveDraftMutation.mutateAsync(remaining);
  };

  // ─── Manual "Start Empty Day" for users who didn't plan ahead ───────────────

  const startEmptyDayMutation = useMutation({
    mutationFn: async () => {
      // Create an empty draft for today, then duplicate into plans
      await plannerService.createDraft(today, [{ title: 'New task', estimated_minutes: 25 }]);
      return plannerService.createDailyPlans(today);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.initialPlan(today) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
      void queryClient.invalidateQueries({ queryKey: ['draft'] });
    },
    onError: (e: Error) => Alert.alert('Error starting day', e.message),
  });

  // ─── My Live Todo mutations ─────────────────────────────────────────────────

  const currentTasks: TodoTask[] = (currentPlan?.current_tasks ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      id: t.id,
      title: t.title,
      estimated_minutes: t.estimated_minutes,
      completed_minutes: t.completed_minutes,
      status: t.status,
      completed_pomodoros: t.completed_pomodoros,
      order: t.order,
    }));

  useEffect(() => {
    if (!currentPlan) return;
    void syncTodoWidgetTasks(currentTasks, today);
  }, [currentPlan, currentTasks, today]);

  const handleTaskEdit = async (task: TodoTask, title: string, minutes: number) => {
    setSavingTaskId(task.id);
    try {
      await plannerService.updateTask(task.id, {
        title,
        estimated_minutes: minutes,
        order: task.order,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    } finally {
      setSavingTaskId(null);
    }
  };

  const handleTaskDelete = async (taskId: string) => {
    await plannerService.deleteTask(taskId);
    void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
  };

  const handleTaskAdd = async (title: string, minutes: number) => {
    if (!currentPlan) return;
    const maxOrder = currentTasks.reduce((m, t) => Math.max(m, t.order), -1) + 1;
    await plannerService.addTask({
      plan_id: currentPlan.id,
      title,
      estimated_minutes: minutes,
      order: maxOrder,
    });
    void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
  };

  // ─── Initial plan tasks ──────────────────────────────────────────────────────

  const initialPlan = initialPlanQ.data as {
    id: string;
    initial_tasks: { id: string; title: string; estimated_minutes: number; order: number }[];
  } | null;

  const initialTasks: TodoTask[] = (initialPlan?.initial_tasks ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((t) => ({ ...t, status: 'pending' as const }));

  // ─── Partner live tasks ──────────────────────────────────────────────────────

  const todayPlannedMins = currentTasks.reduce((s, t) => s + (Number(t.estimated_minutes) || 0), 0);
  const todayCompletedMins = currentTasks.reduce((s, t) => s + (Number(t.completed_minutes) || 0), 0);
  const todayHoursPct =
    todayPlannedMins > 0
      ? Math.min(100, Math.round((todayCompletedMins / todayPlannedMins) * 100))
      : 0;
  const tomorrowPlannedMins = draftTasks.reduce((s, t) => s + (Number(t.estimated_minutes) || 0), 0);

  // Auto-apply default morning template to Tomorrow when empty and not yet auto-applied
  useEffect(() => {
    if (
      draftQ.isLoading ||
      saveDraftMutation.isPending ||
      !user ||
      !shouldAutoApplyDefaultTemplate({
        defaultTemplate,
        existingTasksCount: draftTasks.length,
        targetDate: tomorrow,
        autoAppliedDates,
      })
    ) {
      return;
    }
    if (!defaultTemplate) return;
    planTemplateState.markDateAutoApplied(userIdKey, tomorrow);
    void saveDraftMutation.mutateAsync(
      defaultTemplate.tasks.map((t) => ({
        title: t.title,
        estimated_minutes: t.estimated_minutes,
      })),
    );
  }, [
    draftQ.isLoading,
    draftTasks.length,
    tomorrow,
    defaultTemplate,
    autoAppliedDates,
    saveDraftMutation,
    user,
    userIdKey,
    planTemplateState,
  ]);

  const handleFocusTask = (task: TodoTask) => {
    selectTaskForFocus(task);
    router.push('/(app)/pomodoro');
  };

  const handleSaveCurrentAsTemplate = () => {
    const sourceTasks = activeTab === 'tomorrow' ? draftTasks : currentTasks;
    const cleanName = newTemplateName.trim();
    if (!cleanName) {
      Alert.alert('Template Name Required', 'Enter a short name for this plan template.');
      return;
    }
    if (sourceTasks.length === 0) {
      Alert.alert(
        'No Tasks to Save',
        `Add at least one task in ${activeTab === 'tomorrow' ? 'Plan Tomorrow' : "Today's Plan"} first.`,
      );
      return;
    }
    planTemplateState.saveTemplate(userIdKey, {
      name: cleanName,
      tasks: sourceTasks.map((t) => ({
        title: t.title,
        estimated_minutes: Math.max(1, Number(t.estimated_minutes) || 30),
      })),
      makeDefault: newTemplateDefault,
    });
    setNewTemplateName('');
    Alert.alert('Template Saved', `"${cleanName}" is ready for one-tap planning.`);
  };

  const handleApplyTemplateToTarget = async (tpl: PlanTemplate, target: 'today' | 'tomorrow') => {
    if (target === 'tomorrow') {
      await saveDraftMutation.mutateAsync(
        tpl.tasks.map((t) => ({
          title: t.title,
          estimated_minutes: t.estimated_minutes,
        })),
      );
      setActiveTab('tomorrow');
      setTemplatesModalOpen(false);
      return;
    }

    if (!currentPlan) {
      await plannerService.createDraft(
        today,
        tpl.tasks.map((t) => ({
          title: t.title,
          estimated_minutes: t.estimated_minutes,
        })),
      );
      await startDayMutation.mutateAsync();
    } else if (currentPlan.status === 'editing') {
      let maxOrder = currentTasks.reduce((m, t) => Math.max(m, t.order), -1);
      for (const task of tpl.tasks) {
        maxOrder += 1;
        await plannerService.addTask({
          plan_id: currentPlan.id,
          title: task.title,
          estimated_minutes: task.estimated_minutes,
          order: maxOrder,
        });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    }
    setActiveTab('today');
    setTemplatesModalOpen(false);
  };

  const partnerPlan = partnerPlanQ.data as {
    id: string;
    status: 'editing' | 'submitted';
    user_id: string;
    current_tasks: {
      id: string;
      title: string;
      estimated_minutes: number;
      completed_minutes: number;
      completed_pomodoros: number;
      status: 'pending' | 'completed';
      order: number;
    }[];
  } | null;

  const partnerTasks: TodoTask[] = (partnerPlan?.current_tasks ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      id: t.id,
      title: t.title,
      estimated_minutes: t.estimated_minutes,
      status: t.status,
      completed_pomodoros: t.completed_pomodoros,
      order: t.order,
    }));

  const partnerCompletedCount = partnerTasks.filter((t) => t.status === 'completed').length;

  // ─── Partner submission ──────────────────────────────────────────────────────

  const partnerSub = partnerQ.data as {
    id: string;
    submitted_at: string;
    status: string;
    profiles?: { full_name: string | null; avatar_url: string | null } | null;
    current_plans?: { current_tasks: { title: string; status: string }[] } | null;
  } | null;

  // ─── Render ──────────────────────────────────────────────────────────────────

  const tomorrowFormatted = format(new Date(tomorrow + 'T00:00:00'), 'dd MMM');
  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
        }
      >
        <View style={{ gap: spacing.lg, paddingBottom: 160 }}>
          {/* Header + Templates action */}
          <HeaderTitleCard
            title="Daily Plan"
            subtitle={format(new Date(), 'EEEE, d MMMM yyyy')}
            rightContent={
              <Pressable
                onPress={() => setTemplatesModalOpen(true)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 5,
                  backgroundColor: '#FFEFC4',
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: 'rgba(6, 59, 84, 0.14)',
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }}
              >
                <BookmarkPlus size={13} color="#086288" strokeWidth={2.3} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#086288' }}>
                  Templates{userTemplates.length > 0 ? ` (${userTemplates.length})` : ''}
                </Text>
              </Pressable>
            }
          />

          {/* Coastal Segmented Switcher: Today's Tasks | Plan Tomorrow (Zero Orange!) */}
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: '#064D6B',
              borderRadius: 16,
              padding: 4,
              borderWidth: 1,
              borderColor: 'rgba(255, 246, 220, 0.22)',
              gap: 4,
            }}
          >
            <Pressable
              onPress={() => setActiveTab('today')}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: activeTab === 'today' ? '#FFF6DC' : 'transparent',
              }}
            >
              <ListChecks
                size={15}
                color={activeTab === 'today' ? '#086288' : '#FFEFC4'}
                strokeWidth={2.3}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '800',
                  color: activeTab === 'today' ? '#086288' : '#FFEFC4',
                }}
              >
                Today's Tasks ({currentTasks.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('tomorrow')}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: activeTab === 'tomorrow' ? '#FFF6DC' : 'transparent',
              }}
            >
              <CalendarDays
                size={15}
                color={activeTab === 'tomorrow' ? '#086288' : '#FFEFC4'}
                strokeWidth={2.3}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '800',
                  color: activeTab === 'tomorrow' ? '#086288' : '#FFEFC4',
                }}
              >
                Plan Tomorrow ({draftTasks.length})
              </Text>
            </Pressable>
          </View>

          {activeTab === 'tomorrow' ? (
            <>
              {/* ─── Plan Tomorrow View ─── */}
              <Card>
                <View style={{ gap: spacing.md }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <SectionTitle>{`Plan Tomorrow (${tomorrowFormatted})`}</SectionTitle>
                    <View
                      style={{
                        backgroundColor: '#FFEFC4',
                        borderRadius: 999,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderWidth: 1,
                        borderColor: 'rgba(6, 59, 84, 0.14)',
                      }}
                    >
                      <Text style={{ color: '#086288', fontSize: 11, fontWeight: '800' }}>
                        {formatHoursLabel(tomorrowPlannedMins)} planned
                      </Text>
                    </View>
                  </View>

                  <Text style={{ color: palette.mutedText, fontSize: 13 }}>
                    Draft tomorrow's focus blocks now. At midnight, this becomes your Initial Plan
                    snapshot and Today's active checklist.
                  </Text>

                  {draftQ.isLoading ? (
                    <Loading />
                  ) : draftQ.error ? (
                    <ErrorState
                      error={(draftQ.error as Error).message}
                      onRetry={() => void draftQ.refetch()}
                    />
                  ) : (
                    <TodoList
                      tasks={draftTasks}
                      onAdd={handleDraftAdd}
                      onEdit={handleDraftEdit}
                      onDelete={handleDraftDelete}
                      savingId={saveDraftMutation.isPending ? 'all' : null}
                    />
                  )}

                  {saveDraftMutation.isPending ? (
                    <Text style={{ color: palette.mutedText, fontSize: 12 }}>{'Saving\u2026'}</Text>
                  ) : null}

                  <View
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: 'rgba(6, 59, 84, 0.10)',
                      paddingTop: 10,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: palette.textSecondary, fontSize: 12, fontWeight: '600' }}>
                      {defaultTemplate
                        ? `Auto-default: ${defaultTemplate.name}`
                        : 'Save or load repeatable morning plans'}
                    </Text>
                    <Pressable onPress={() => setTemplatesModalOpen(true)}>
                      <Text style={{ color: '#086288', fontSize: 12, fontWeight: '800' }}>
                        Manage Templates
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </Card>
            </>
          ) : (
            <>
              {/* ─── Today's Hours Progress Bar (Ocean Blue only!) ─── */}
              {currentPlan && currentTasks.length > 0 ? (
                <Card>
                  <View style={{ gap: 8 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: '#063B54' }}>
                        Today's Focus Progress
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#086288' }}>
                        {formatHoursRatio(todayCompletedMins, todayPlannedMins)} • {todayHoursPct}%
                      </Text>
                    </View>
                    <View
                      style={{
                        width: '100%',
                        height: 10,
                        borderRadius: 999,
                        backgroundColor: '#F2DFAC',
                        overflow: 'hidden',
                        padding: 1.5,
                      }}
                    >
                      <View
                        style={{
                          width: `${todayHoursPct}%`,
                          height: '100%',
                          borderRadius: 999,
                          backgroundColor: '#086288',
                        }}
                      />
                    </View>
                  </View>
                </Card>
              ) : null}

              {/* Start Empty Day Button if no plan & no draft */}
              {!currentPlan && !hasTodayDraftTasks && !todayReport && !initialPlanQ.isLoading && (
                <Pressable
                  accessibilityRole="button"
                  disabled={startEmptyDayMutation.isPending}
                  onPress={() => void startEmptyDayMutation.mutateAsync()}
                  style={({ pressed }) => ({
                    opacity: startEmptyDayMutation.isPending ? 0.55 : pressed ? 0.88 : 1,
                    transform: [{ scale: pressed && !startEmptyDayMutation.isPending ? 0.97 : 1 }],
                    width: '100%',
                  })}
                >
                  <View
                    style={{
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#086288',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 239, 196, 0.28)',
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                    }}
                  >
                    <Text
                      style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 16, letterSpacing: 0.2 }}
                    >
                      {startEmptyDayMutation.isPending ? 'Starting...' : 'Start Empty Day'}
                    </Text>
                  </View>
                </Pressable>
              )}

              {/* ─── My Today Tasks ─── */}
              <Card>
                <View style={{ gap: spacing.md }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <SectionTitle>{"My Today's Tasks"}</SectionTitle>
                    {currentPlan?.status === 'submitted' ? (
                      <Text
                        style={{
                          color: palette.primary,
                          fontSize: 12,
                          fontWeight: '600',
                          borderWidth: 1,
                          borderColor: palette.primary,
                          borderRadius: 4,
                          paddingHorizontal: 8,
                          paddingVertical: 2,
                        }}
                      >
                        Submitted
                      </Text>
                    ) : null}
                  </View>

                  {currentPlanQ.isLoading || startDayMutation.isPending || todayReportQ.isLoading ? (
                    <Loading />
                  ) : currentPlanQ.error ? (
                    <ErrorState
                      error={(currentPlanQ.error as Error).message}
                      onRetry={() => void currentPlanQ.refetch()}
                    />
                  ) : todayReport ? (
                    <View style={{ gap: spacing.sm }}>
                      <TodoList
                        tasks={(Array.isArray(todayReport.report_tasks)
                          ? todayReport.report_tasks
                          : []
                        ).map((t: any) => ({
                          id: t.id,
                          title: t.title,
                          estimated_minutes: t.estimated_minutes,
                          completed_minutes: t.completed_minutes,
                          status: t.completed ? 'completed' : 'pending',
                          completed_pomodoros: t.pomodoros,
                          order: t.order ?? 0,
                        }))}
                        readOnly
                        showPomodoro
                      />
                    </View>
                  ) : !currentPlan ? (
                    <View style={{ gap: spacing.sm, alignItems: 'center' }}>
                      <EmptyState
                        title="Today's Plan Not Started"
                        description="Start today's plan or load a morning template to add tasks and start focus sessions."
                      />
                    </View>
                  ) : currentPlan.status === 'submitted' ? (
                    <View style={{ gap: spacing.sm }}>
                      <TodoList tasks={currentTasks} readOnly showPomodoro />
                      <Text style={{ color: palette.mutedText, fontSize: 13, textAlign: 'center' }}>
                        Day submitted. Awaiting partner review.
                      </Text>
                    </View>
                  ) : (
                    <TodoList
                      tasks={currentTasks}
                      onEdit={handleTaskEdit}
                      onDelete={handleTaskDelete}
                      onAdd={handleTaskAdd}
                      onPomodoro={handleFocusTask}
                      savingId={savingTaskId}
                      showPomodoro
                    />
                  )}
                </View>
              </Card>

              {/* Collapsible Initial Plan Snapshot */}
              {initialTasks.length > 0 ? (
                <Card>
                  <View style={{ gap: 10 }}>
                    <Pressable
                      onPress={() => setShowInitialSnapshot((prev) => !prev)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                        Initial Plan Snapshot ({initialTasks.length} tasks)
                      </Text>
                      {showInitialSnapshot ? (
                        <ChevronUp size={16} color="#086288" />
                      ) : (
                        <ChevronDown size={16} color="#086288" />
                      )}
                    </Pressable>
                    {showInitialSnapshot ? <TodoList tasks={initialTasks} readOnly /> : null}
                  </View>
                </Card>
              ) : null}

              {/* Start Today's Plan Button */}
              {!currentPlan && !todayReport && !currentPlanQ.isLoading && !todayReportQ.isLoading && (
                <Pressable
                  accessibilityRole="button"
                  disabled={startDayMutation.isPending}
                  onPress={() => void startDayMutation.mutateAsync()}
                  style={({ pressed }) => ({
                    opacity: startDayMutation.isPending ? 0.55 : pressed ? 0.88 : 1,
                    transform: [{ scale: pressed && !startDayMutation.isPending ? 0.97 : 1 }],
                    width: '100%',
                  })}
                >
                  <View
                    style={{
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#086288',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 239, 196, 0.28)',
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                    }}
                  >
                    <Text
                      style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 16, letterSpacing: 0.2 }}
                    >
                      {startDayMutation.isPending ? 'Starting Today...' : "Start Today's Plan"}
                    </Text>
                  </View>
                </Pressable>
              )}

              {/* Submit button */}
              {currentPlan && currentTasks.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/accountability/submit',
                      params: { planId: currentPlan.id },
                    })
                  }
                  style={({ pressed }) => ({
                    opacity: pressed ? 0.88 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                    width: '100%',
                  })}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      width: '100%',
                      backgroundColor: '#086288',
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 239, 196, 0.28)',
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                    }}
                  >
                    <Send size={18} color="#FFEFC4" strokeWidth={2.4} />
                    <Text
                      style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 16, letterSpacing: 0.2 }}
                    >
                      {currentPlan.status === 'submitted'
                        ? 'View Submission & Proofs \u2192'
                        : 'Submit To Partner \u2192'}
                    </Text>
                  </View>
                </Pressable>
              ) : null}
            </>
          )}

          {/* ─── Section 4: Partner's Live Tasks ─── */}
          <Card>
            <View style={{ gap: spacing.md }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <SectionTitle>{`${partnerName}'s Today Tasks`}</SectionTitle>
                {partnerPlan ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                    <View
                      style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#34d399' }}
                    />
                    <Text style={{ color: palette.mutedText, fontSize: 12 }}>
                      {partnerCompletedCount}/{partnerTasks.length} done
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={{ color: palette.mutedText, fontSize: 13 }}>
                {`Live view of ${partnerName}'s task progress. Updates in real-time.`}
              </Text>

              {partnerPlanQ.isLoading ? (
                <Loading />
              ) : partnerLatestReportQ.data && partnerLatestReportQ.data.date === today ? (
                <View style={{ gap: spacing.sm }}>
                  <TodoList
                    tasks={(Array.isArray(partnerLatestReportQ.data.report_tasks)
                      ? partnerLatestReportQ.data.report_tasks
                      : []
                    ).map((t: any) => ({
                      id: t.id,
                      title: t.title,
                      estimated_minutes: t.estimated_minutes,
                      completed_minutes: t.completed_minutes,
                      status: t.completed ? 'completed' : 'pending',
                      completed_pomodoros: t.pomodoros,
                      order: t.order ?? 0,
                    }))}
                    readOnly
                    showPomodoro
                  />
                  <Text style={{ color: palette.mutedText, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
                    {`${partnerName} completed their day: ${partnerLatestReportQ.data.approval_status}! \u2728`}
                  </Text>
                </View>
              ) : !partnerPlan ? (
                <EmptyState
                  title="No tasks yet"
                  description={`${partnerName} hasn't started their day yet.`}
                />
              ) : partnerTasks.length === 0 ? (
                <EmptyState
                  title="No tasks"
                  description={`${partnerName} has no tasks in their plan.`}
                />
              ) : (
                <TodoList tasks={partnerTasks} readOnly showPomodoro />
              )}
            </View>
          </Card>

          {/* ─── Section 5: Partner Submission (pending review) ─── */}
          <Card>
            <View style={{ gap: spacing.md }}>
              <SectionTitle>{`${partnerName}'s Submission`}</SectionTitle>

              {partnerQ.isLoading ? (
                <Loading />
              ) : partnerQ.error ? (
                <ErrorState
                  error={(partnerQ.error as Error).message}
                  onRetry={() => void partnerQ.refetch()}
                />
              ) : !partnerSub ? (
                <View style={{ gap: spacing.sm }}>
                  {partnerLatestReportQ.data && partnerLatestReportQ.data.date === today ? (
                    <EmptyState
                      title="Day Finalized"
                      description={`You reviewed and finalized ${partnerName}'s day today.`}
                    />
                  ) : (
                    <EmptyState
                      title="No submission"
                      description={`${partnerName} hasn't submitted today's plan yet.`}
                    />
                  )}
                  <View style={{ marginTop: spacing.md, gap: spacing.md }}>
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14, textAlign: 'center' }}>
                      Latest Review Results
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md }}>
                      {/* My Latest Report */}
                      {myLatestReportQ.data ? (
                        <View style={{ alignItems: 'center', gap: 4 }}>
                          <Text style={{ color: palette.mutedText, fontSize: 11 }}>
                            My Last Day:
                          </Text>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              backgroundColor: myLatestReportQ.data.approval_status === 'approved' ? 'rgba(22, 163, 74, 0.08)' : 'rgba(8, 98, 136, 0.08)',
                              borderColor: myLatestReportQ.data.approval_status === 'approved' ? '#16a34a' : '#086288',
                              borderWidth: 1.5,
                              borderRadius: 20,
                              paddingVertical: 8,
                              paddingHorizontal: 16,
                            }}
                          >
                            <Text
                              style={{
                                color: myLatestReportQ.data.approval_status === 'approved' ? '#16a34a' : '#086288',
                                fontWeight: '800',
                                fontSize: 12,
                                textTransform: 'uppercase',
                              }}
                            >
                              {`${format(new Date(myLatestReportQ.data.date + 'T00:00:00'), 'MMM d')} ${myLatestReportQ.data.approval_status}`}
                            </Text>
                          </View>
                        </View>
                      ) : null}

                      {/* Partner's Latest Report */}
                      {partnerLatestReportQ.data ? (
                        <View style={{ alignItems: 'center', gap: 4 }}>
                          <Text style={{ color: palette.mutedText, fontSize: 11 }}>
                            {`${partnerName}'s Last Day:`}
                          </Text>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              backgroundColor: partnerLatestReportQ.data.approval_status === 'approved' ? 'rgba(22, 163, 74, 0.08)' : 'rgba(8, 98, 136, 0.08)',
                              borderColor: partnerLatestReportQ.data.approval_status === 'approved' ? '#16a34a' : '#086288',
                              borderWidth: 1.5,
                              borderRadius: 20,
                              paddingVertical: 8,
                              paddingHorizontal: 16,
                            }}
                          >
                            <Text
                              style={{
                                color: partnerLatestReportQ.data.approval_status === 'approved' ? '#16a34a' : '#086288',
                                fontWeight: '800',
                                fontSize: 12,
                                textTransform: 'uppercase',
                              }}
                            >
                              {`${format(new Date(partnerLatestReportQ.data.date + 'T00:00:00'), 'MMM d')} ${partnerLatestReportQ.data.approval_status}`}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              ) : (
                <View style={{ gap: spacing.sm }}>
                  <Text style={{ color: palette.text, fontWeight: '600' }}>
                    {partnerSub.profiles?.full_name ?? partnerName}
                  </Text>
                  <Text style={{ color: palette.mutedText, fontSize: 12 }}>
                    Submitted {format(new Date(partnerSub.submitted_at), 'dd MMM HH:mm')}
                  </Text>
                  {partnerSub.status === 'pending' ? (
                    <View
                      style={{
                        backgroundColor: 'rgba(8, 98, 136, 0.10)',
                        borderColor: 'rgba(8, 98, 136, 0.30)',
                        borderWidth: 1,
                        borderRadius: radius.md,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        marginVertical: 4,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Clock size={12} color={palette.danger} strokeWidth={2.4} />
                        <Text style={{ color: palette.danger, fontSize: 11, fontWeight: '800' }}>
                          Review Deadline:{' '}
                          {format(getReviewDeadline(partnerSub.submitted_at), 'dd MMM, 11:00 a')}{' '}
                          (Auto-rejects if unreviewed)
                        </Text>
                      </View>
                    </View>
                  ) : null}
                  <Text
                    style={{
                      color:
                        partnerSub.status === 'pending'
                          ? palette.primary
                          : partnerSub.status === 'approved'
                            ? 'green'
                            : palette.danger,
                      fontWeight: '600',
                      textTransform: 'capitalize',
                    }}
                  >
                    {partnerSub.status}
                  </Text>
                  {(partnerSub.current_plans?.current_tasks ?? []).slice(0, 3).map((t, i) => (
                    <Text key={i} style={{ color: palette.mutedText, fontSize: 13 }}>
                      {'\u00B7'} {t.title} {t.status === 'completed' ? '\u2713' : ''}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          </Card>

          {/* Review Partner Submission Button (Placed after Card!) */}
          {partnerSub && partnerSub.status === 'pending' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/(app)/accountability/review',
                  params: { submissionId: partnerSub.id },
                })
              }
              style={({ pressed }) => ({
                opacity: pressed ? 0.88 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
                width: '100%',
                marginTop: spacing.md,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  width: '100%',
                  backgroundColor: '#086288',
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 239, 196, 0.28)',
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                }}
              >
                <Text
                  style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 16, letterSpacing: 0.2 }}
                >
                  {'Review Partner Submission \u2192'}
                </Text>
              </View>
            </Pressable>
          ) : null}

          {/* Reports History link */}
          <Button
            variant="primary"
            size="lg"
            onPress={() => router.push('/(app)/accountability/reports')}
            style={{
              backgroundColor: '#086288',
              borderRadius: 20,
            }}
          >
            {'View Report History \u2192'}
          </Button>
        </View>
      </ScrollView>

      {/* Morning Plan Templates Modal */}
      <Modal
        visible={templatesModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTemplatesModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(4, 34, 50, 0.55)',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFF6DC',
              borderRadius: 20,
              borderWidth: 1,
              borderColor: 'rgba(6, 59, 84, 0.16)',
              padding: 18,
              maxHeight: '85%',
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#063B54' }}>
                  Morning Plan Templates
                </Text>
                <Text style={{ fontSize: 12, color: '#2E5E76' }}>
                  Save your routine & auto-load empty days
                </Text>
              </View>
              <Pressable onPress={() => setTemplatesModalOpen(false)}>
                <X size={18} color="#063B54" />
              </Pressable>
            </View>

            {/* Save Current Tasks as Template */}
            <View
              style={{
                backgroundColor: '#FFEFC4',
                borderRadius: 14,
                padding: 12,
                borderWidth: 1,
                borderColor: 'rgba(6, 59, 84, 0.10)',
                gap: 8,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#086288' }}>
                SAVE {activeTab === 'tomorrow' ? "TOMORROW'S DRAFT" : "TODAY'S PLAN"} AS TEMPLATE
              </Text>
              <TextInput
                placeholder="e.g. Deep Study Weekday"
                placeholderTextColor="#5C7F91"
                value={newTemplateName}
                onChangeText={setNewTemplateName}
                style={{
                  backgroundColor: '#FFFDF5',
                  borderColor: 'rgba(6, 59, 84, 0.16)',
                  borderWidth: 1,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  color: '#063B54',
                  fontSize: 13,
                  fontWeight: '600',
                }}
              />
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Pressable
                  onPress={() => setNewTemplateDefault((v) => !v)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Star
                    size={14}
                    color="#086288"
                    fill={newTemplateDefault ? '#086288' : 'transparent'}
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#063B54' }}>
                    Auto-apply default
                  </Text>
                </Pressable>
                <Button size="sm" onPress={handleSaveCurrentAsTemplate}>
                  Save Template
                </Button>
              </View>
            </View>

            <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 10 }}>
              {userTemplates.length === 0 ? (
                <Text style={{ fontSize: 12, color: '#2E5E76', textAlign: 'center', padding: 12 }}>
                  No saved templates yet. Add tasks to Today or Tomorrow and save your routine above.
                </Text>
              ) : (
                userTemplates.map((tpl) => (
                  <View
                    key={tpl.id}
                    style={{
                      backgroundColor: '#FFFDF5',
                      borderRadius: 14,
                      padding: 12,
                      borderWidth: 1,
                      borderColor: tpl.isDefault ? '#086288' : 'rgba(6, 59, 84, 0.12)',
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                          {tpl.name}
                        </Text>
                        <Text style={{ fontSize: 11, color: '#2E5E76', fontWeight: '600' }}>
                          {tpl.tasks.length} tasks •{' '}
                          {formatHoursLabel(
                            tpl.tasks.reduce((sum, t) => sum + t.estimated_minutes, 0),
                          )}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Pressable
                          onPress={() => planTemplateState.toggleDefault(userIdKey, tpl.id)}
                        >
                          <Star
                            size={16}
                            color="#086288"
                            fill={tpl.isDefault ? '#086288' : 'transparent'}
                          />
                        </Pressable>
                        <Pressable
                          onPress={() => planTemplateState.deleteTemplate(userIdKey, tpl.id)}
                        >
                          <Trash2 size={15} color="#B43228" />
                        </Pressable>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        style={{ flex: 1 }}
                        onPress={() => void handleApplyTemplateToTarget(tpl, 'today')}
                      >
                        Load into Today
                      </Button>
                      <Button
                        size="sm"
                        style={{ flex: 1 }}
                        onPress={() => void handleApplyTemplateToTarget(tpl, 'tomorrow')}
                      >
                        Load into Tomorrow
                      </Button>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Pomodoro Modal */}
      {currentPlan ? (
        <PomodoroModal
          visible={!!pomodoroTask}
          task={pomodoroTask}
          planId={currentPlan.id}
          onClose={() => setPomodoroTask(null)}
        />
      ) : null}
    </Screen>
  );
}
