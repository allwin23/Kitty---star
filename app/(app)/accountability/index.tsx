import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { addDays, format } from 'date-fns';
import {
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  FolderOpen,
  Play,
  Plus,
  Send,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react-native';

import { plannerService, notificationService } from '@/services/backend';
import {
  getCurrentPlan,
  getDraft,
  getPartnerCurrentPlan,
  getPartnerProfile,
  getPartnerSubmission,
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
import { CompanionBus } from '@/features/companion/event-bus';
import {
  Button,
  Card,
  EmptyState,
  HeaderTitleCard,
  Loading,
  Screen,
} from '@/components/ui';
import {
  neuCanvasTrayStyle,
  neuCardStyle,
  neuInputStyle,
  neuRaisedSmStyle,
  neuRecessedStyle,
  neuWellStyle,
  spacing,
} from '@/theme';

const DURATION_PRESETS = ['15', '25', '30', '45', '55', '60', '90'] as const;

const getTodayStr = () => format(new Date(), 'yyyy-MM-dd');
const getTomorrowStr = (dateStr: string) =>
  format(addDays(new Date(dateStr + 'T00:00:00'), 1), 'yyyy-MM-dd');

interface PlanTaskRow {
  id: string;
  title: string;
  estimated_minutes: number;
  completed_minutes: number;
  completed_pomodoros?: number;
  status: 'pending' | 'completed';
  order: number;
}

export default function AccountabilityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const selectTaskForFocus = usePomodoroStore((s) => s.selectTaskForFocus);

  const userIdKey = user?.id ?? 'anon';
  const templateStore = usePlanTemplateStore();
  const userTemplates = selectUserTemplates(templateStore, userIdKey);
  const defaultTemplate = selectDefaultTemplate(templateStore, userIdKey);
  const autoAppliedDates = selectAutoAppliedDates(templateStore, userIdKey);

  const [today, setToday] = useState(getTodayStr);
  const tomorrow = getTomorrowStr(today);

  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState('30');
  const [newDraftTitle, setNewDraftTitle] = useState('');
  const [newDraftMinutes, setNewDraftMinutes] = useState('30');
  const [taskError, setTaskError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const [templateFolderOpen, setTemplateFolderOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [makeTemplateDefault, setMakeTemplateDefault] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const autoAppliedTomorrowRef = useRef<string | null>(null);
  const autoAppliedTodayRef = useRef<string | null>(null);

  const checkMidnightRefresh = useCallback(() => {
    const freshToday = getTodayStr();
    if (freshToday !== today) {
      setToday(freshToday);
      return true;
    }
    return false;
  }, [today]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkMidnightRefresh();
    }, 15000);
    return () => clearInterval(interval);
  }, [checkMidnightRefresh]);

  const currentPlanQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const tomorrowDraftQ = useQuery({
    queryKey: queryKeys.draft(tomorrow),
    queryFn: () => getDraft(tomorrow),
    enabled: !!user,
  });

  const partnerPlanQ = useQuery({
    queryKey: queryKeys.partnerPlan(today),
    queryFn: () => getPartnerCurrentPlan(today),
    enabled: !!user,
    refetchInterval: 30000,
  });

  const partnerSubmissionQ = useQuery({
    queryKey: queryKeys.partnerSubmission,
    queryFn: getPartnerSubmission,
    enabled: !!user,
  });

  const partnerProfileQ = useQuery({
    queryKey: queryKeys.partnerProfile,
    queryFn: getPartnerProfile,
    enabled: !!user,
  });

  const currentPlan = currentPlanQ.data as {
    id: string;
    status: 'editing' | 'submitted';
    current_tasks?: PlanTaskRow[];
  } | null;

  const tomorrowDraft = tomorrowDraftQ.data as {
    draft_tasks?: { id?: string; title: string; estimated_minutes: number; order?: number }[];
  } | null;

  const tomorrowDraftTasks = (tomorrowDraft?.draft_tasks ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const partnerPlan = partnerPlanQ.data as {
    id: string;
    current_tasks?: PlanTaskRow[];
  } | null;

  const partnerSubmission = partnerSubmissionQ.data as {
    id: string;
    status?: string;
  } | null;

  const partnerProfile = partnerProfileQ.data;
  const partnerName =
    partnerProfile?.full_name?.trim() || partnerProfile?.email?.split('@')[0] || 'Study Partner';

  const invalidateAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['draft'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.partnerPlan(today) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.partnerSubmission });
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
    void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
  }, [queryClient, today]);

  useFocusEffect(
    useCallback(() => {
      checkMidnightRefresh();
      void currentPlanQ.refetch();
      void tomorrowDraftQ.refetch();
    }, [checkMidnightRefresh, currentPlanQ, tomorrowDraftQ]),
  );

  // Realtime notification & partner updates
  const channelRef = useRef<ReturnType<typeof notificationService.subscribe> | null>(null);
  useEffect(() => {
    channelRef.current = notificationService.subscribe(() => {
      invalidateAll();
    });
    return () => {
      channelRef.current?.unsubscribe();
    };
  }, [invalidateAll]);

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
  }, [partnerId, partnerName, queryClient, today]);

  // Auto-apply default morning template to Tomorrow when empty
  useEffect(() => {
    if (!user?.id || !tomorrowDraftQ.isFetched || !defaultTemplate) return;
    if (autoAppliedTomorrowRef.current === `${tomorrow}:${defaultTemplate.id}`) return;

    const shouldApply = shouldAutoApplyDefaultTemplate({
      defaultTemplate,
      existingTasksCount: tomorrowDraftTasks.length,
      targetDate: tomorrow,
      autoAppliedDates,
    });
    if (!shouldApply) return;

    autoAppliedTomorrowRef.current = `${tomorrow}:${defaultTemplate.id}`;
    templateStore.markDateAutoApplied(userIdKey, tomorrow);

    void plannerService
      .createDraft(tomorrow, defaultTemplate.tasks)
      .then(() => {
        setTemplateNotice(`Default template "${defaultTemplate.name}" loaded automatically.`);
        void queryClient.invalidateQueries({ queryKey: queryKeys.draft(tomorrow) });
      })
      .catch((err) => {
        console.warn('[Accountability] Auto-apply tomorrow default template warning:', err);
      });
  }, [
    user?.id,
    userIdKey,
    tomorrowDraftQ.isFetched,
    tomorrowDraftTasks.length,
    tomorrow,
    defaultTemplate,
    autoAppliedDates,
    templateStore,
    queryClient,
  ]);

  // Auto-initialize Today from default template if no plan or draft exists yet today
  useEffect(() => {
    if (!user?.id || !currentPlanQ.isFetched || currentPlan || !defaultTemplate) return;
    if (autoAppliedTodayRef.current === `${today}:${defaultTemplate.id}`) return;

    const shouldApply = shouldAutoApplyDefaultTemplate({
      defaultTemplate,
      existingTasksCount: 0,
      targetDate: today,
      autoAppliedDates,
    });
    if (!shouldApply) return;

    autoAppliedTodayRef.current = `${today}:${defaultTemplate.id}`;
    templateStore.markDateAutoApplied(userIdKey, today);

    void (async () => {
      try {
        const existingTodayDraft = (await getDraft(today)) as {
          draft_tasks?: { id: string }[];
        } | null;
        if (existingTodayDraft?.draft_tasks && existingTodayDraft.draft_tasks.length > 0) {
          await plannerService.createDailyPlans(today);
          void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
          return;
        }
        await plannerService.createDraft(today, defaultTemplate.tasks);
        await plannerService.createDailyPlans(today);
        void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
      } catch (err) {
        console.warn('[Accountability] Auto-apply today default template warning:', err);
      }
    })();
  }, [
    user?.id,
    userIdKey,
    currentPlanQ.isFetched,
    currentPlan,
    today,
    defaultTemplate,
    autoAppliedDates,
    templateStore,
    queryClient,
  ]);

  const getNextTaskOrder = (list: { order?: number | null }[] | undefined) =>
    (list ?? []).reduce((max, t) => Math.max(max, Number(t.order ?? 0)), -1) + 1;

  // Add task to today's plan (auto-creates today's plan seamlessly when absent — no Initial Plan gate!)
  const addTaskMutation = useMutation({
    mutationFn: async () => {
      const title = newTaskTitle.trim();
      if (!title) {
        throw new Error('Please enter a task title first.');
      }
      const estimatedMinutes = Math.max(1, parseInt(newTaskMinutes, 10) || 30);

      if (currentPlan?.id) {
        if (currentPlan.status === 'submitted') {
          throw new Error("Today's plan is already submitted and cannot be edited.");
        }
        await plannerService.addTask({
          plan_id: currentPlan.id,
          title,
          estimated_minutes: estimatedMinutes,
          order: getNextTaskOrder(currentPlan.current_tasks),
        });
        return;
      }

      const existingDraft = (await getDraft(today)) as {
        draft_tasks?: { id: string }[];
      } | null;

      if (existingDraft?.draft_tasks && existingDraft.draft_tasks.length > 0) {
        const res = (await plannerService.createDailyPlans(today)) as { status?: string } | null;
        if (res?.status === 'finalized') {
          throw new Error("Today's accountability report is already finalized.");
        }
        const createdPlan = (await getCurrentPlan(today)) as typeof currentPlan;
        if (!createdPlan?.id) {
          throw new Error("Could not start today's plan. Please refresh and try again.");
        }
        await plannerService.addTask({
          plan_id: createdPlan.id,
          title,
          estimated_minutes: estimatedMinutes,
          order: getNextTaskOrder(createdPlan.current_tasks),
        });
      } else {
        await plannerService.createDraft(today, [{ title, estimated_minutes: estimatedMinutes }]);
        const res = (await plannerService.createDailyPlans(today)) as { status?: string } | null;
        if (res?.status === 'finalized') {
          throw new Error("Today's accountability report is already finalized.");
        }
      }
    },
    onSuccess: () => {
      setTaskError(null);
      setNewTaskTitle('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    },
    onError: (err: Error) => {
      setTaskError(err.message || 'Failed to add task.');
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => plannerService.deleteTask(taskId),
    onSuccess: () => {
      setTaskError(null);
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
    },
    onError: (err: Error) => {
      setTaskError(err.message || 'Could not delete task.');
    },
  });

  const tasks = [...(currentPlan?.current_tasks ?? [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  // Sync Android home-screen To-Do widget whenever today's tasks change
  useEffect(() => {
    if (!currentPlan) return;
    void syncTodoWidgetTasks(tasks, today);
  }, [currentPlan, tasks, today]);

  const handleStartPomodoroOnTask = (task: PlanTaskRow) => {
    selectTaskForFocus(task);
    router.push('/(app)/pomodoro');
  };

  const handleAddTomorrowTask = async () => {
    const title = newDraftTitle.trim();
    if (!title) {
      setDraftError('Please enter a task title for tomorrow.');
      return;
    }
    if (savingDraft) return;
    setDraftError(null);
    setSavingDraft(true);
    try {
      const next = tomorrowDraftTasks.map((t) => ({
        title: t.title,
        estimated_minutes: t.estimated_minutes,
      }));
      next.push({
        title,
        estimated_minutes: Math.max(1, parseInt(newDraftMinutes, 10) || 30),
      });
      await plannerService.createDraft(tomorrow, next);
      setNewDraftTitle('');
      void queryClient.invalidateQueries({ queryKey: queryKeys.draft(tomorrow) });
    } catch (err: any) {
      setDraftError(err?.message || 'Failed to add tomorrow task.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleDeleteTomorrowTask = async (idxToRemove: number) => {
    if (savingDraft) return;
    setDraftError(null);
    setSavingDraft(true);
    try {
      const remaining = tomorrowDraftTasks
        .filter((_, idx) => idx !== idxToRemove)
        .map((t) => ({
          title: t.title,
          estimated_minutes: t.estimated_minutes,
        }));
      await plannerService.createDraft(tomorrow, remaining);
      void queryClient.invalidateQueries({ queryKey: queryKeys.draft(tomorrow) });
    } catch (err: any) {
      setDraftError(err?.message || 'Failed to remove tomorrow task.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveCurrentAsTemplate = () => {
    const cleanName = templateName.trim();
    if (!cleanName) {
      setDraftError('Please enter a template name.');
      return;
    }
    if (tomorrowDraftTasks.length === 0) {
      setDraftError('Add at least one task before saving a template.');
      return;
    }
    setDraftError(null);
    templateStore.saveTemplate(userIdKey, {
      name: cleanName,
      tasks: tomorrowDraftTasks.map((t) => ({
        title: t.title,
        estimated_minutes: Math.max(1, Number(t.estimated_minutes) || 30),
      })),
      makeDefault: makeTemplateDefault,
    });
    setTemplateName('');
    setMakeTemplateDefault(false);
    setSaveTemplateOpen(false);
    setTemplateNotice(
      makeTemplateDefault
        ? `Saved "${cleanName}" and set as your daily default template.`
        : `Saved "${cleanName}" to your Template Folder.`,
    );
  };

  const handleLoadTemplateIntoTomorrow = async (template: PlanTemplate) => {
    if (savingDraft) return;
    setDraftError(null);
    setSavingDraft(true);
    try {
      templateStore.markDateAutoApplied(userIdKey, tomorrow);
      await plannerService.createDraft(tomorrow, template.tasks);
      void queryClient.invalidateQueries({ queryKey: queryKeys.draft(tomorrow) });
      setTemplateFolderOpen(false);
      setTemplateNotice(`Loaded "${template.name}" into Plan Tomorrow.`);
    } catch (err: any) {
      setDraftError(err?.message || 'Failed to load template.');
    } finally {
      setSavingDraft(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    invalidateAll();
    setRefreshing(false);
  };

  const completedCount = tasks.filter((t) => t.status === 'completed').length;
  const progressPercent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const completedMinutes = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0),
    0,
  );
  const totalPlannedMinutes = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
    0,
  );
  const tomorrowPlannedMinutes = tomorrowDraftTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
    0,
  );

  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
        }
      >
        <View style={{ gap: spacing[16], paddingBottom: 150 }}>
          {/* Header */}
          <HeaderTitleCard
            title="Daily Plan"
            subtitle={`${format(new Date(), 'EEE, MMM d')} • Mutual verification`}
          />

          {/* Quick Header Action Bar (History Reports & Submit Proof) */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button
              variant="secondary"
              size="sm"
              style={{ flex: 1 }}
              icon={<Calendar size={14} color="#063B54" strokeWidth={2.2} />}
              onPress={() => router.push('/(app)/accountability/reports')}
            >
              History Reports
            </Button>
            <Button
              variant="primary"
              size="sm"
              style={{ flex: 1 }}
              icon={<Send size={14} color="#FFEFC4" strokeWidth={2.2} />}
              onPress={() =>
                router.push({
                  pathname: '/(app)/accountability/submit',
                  ...(currentPlan?.id ? { params: { planId: currentPlan.id } } : {}),
                } as any)
              }
            >
              Submit Proof
            </Button>
          </View>

          {/* Pending Partner Review Banner */}
          {partnerSubmission ? (
            <Card>
              <View style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={styles.reviewIconBox}>
                    <Star size={20} color="#9F5B0D" fill="#9F5B0D" strokeWidth={2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }}>
                      {partnerName} Submitted Today&apos;s Proof!
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '500', color: '#2E5E76', marginTop: 2 }}>
                      Inspect their photo evidence and approve before the 11:00 AM deadline to award XP!
                    </Text>
                  </View>
                </View>
                <Button
                  variant="teal"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: '/(app)/accountability/review',
                      params: { submissionId: partnerSubmission.id },
                    })
                  }
                >
                  Review Proof Now
                </Button>
              </View>
            </Card>
          ) : null}

          {/* Recessed Ocean Tab Switcher: Today's Tasks vs Plan Tomorrow */}
          <View style={styles.tabTray}>
            <Pressable
              onPress={() => setActiveTab('today')}
              style={[styles.tabPill, activeTab === 'today' && styles.tabPillActive]}
            >
              <Text
                numberOfLines={1}
                style={[styles.tabText, activeTab === 'today' && styles.tabTextActive]}
              >
                {`Today's Tasks (${completedCount}/${tasks.length})`}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setActiveTab('tomorrow')}
              style={[styles.tabPill, activeTab === 'tomorrow' && styles.tabPillActive]}
            >
              <Text
                numberOfLines={1}
                style={[styles.tabText, activeTab === 'tomorrow' && styles.tabTextActive]}
              >
                Plan Tomorrow
              </Text>
            </Pressable>
          </View>

          {activeTab === 'today' ? (
            <View style={{ gap: spacing[16] }}>
              {/* Today's Checklist Neumorphic Card */}
              <Card>
                <View style={{ gap: 14 }}>
                  {/* Balanced Two-Tier Checklist Header */}
                  <View style={{ gap: 10 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 }}>
                        <View style={[styles.sectionBar, { marginTop: 0 }]} />
                        <Text style={styles.cardHeading} numberOfLines={1}>
                          Today&apos;s Checklist
                        </Text>
                      </View>

                      <Button
                        size="sm"
                        variant="primary"
                        icon={<Send size={13} color="#FFEFC4" strokeWidth={2.2} />}
                        onPress={() =>
                          router.push({
                            pathname: '/(app)/accountability/submit',
                            ...(currentPlan?.id ? { params: { planId: currentPlan.id } } : {}),
                          } as any)
                        }
                      >
                        Submit Day
                      </Button>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <Text style={styles.cardSubtext}>
                        {`${completedCount} of ${tasks.length} tasks done`}
                      </Text>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View style={styles.signalPill}>
                          <Text style={styles.signalPillText}>
                            {formatHoursRatio(completedMinutes, totalPlannedMinutes)}
                          </Text>
                        </View>
                        <View style={styles.wellPill}>
                          <Text style={styles.wellPillText}>{`${progressPercent}% Done`}</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  {/* Recessed 12px Progress Track */}
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
                  </View>

                  {/* Task Items */}
                  {currentPlanQ.isLoading ? (
                    <Loading message="Fetching tasks..." />
                  ) : tasks.length === 0 ? (
                    <EmptyState
                      title="No tasks scheduled for today"
                      description="Add your first study task below or load one from your Morning Plan Templates!"
                    />
                  ) : (
                    <View style={{ gap: 10 }}>
                      {tasks.map((task) => {
                        const isDone = task.status === 'completed';
                        return (
                          <View
                            key={task.id}
                            style={[styles.taskRow, isDone ? styles.taskRowDone : styles.taskRowPending]}
                          >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 }}>
                              {isDone ? (
                                <CheckCircle2 size={20} color="#187958" strokeWidth={2.2} />
                              ) : (
                                <Pressable
                                  onPress={() => handleStartPomodoroOnTask(task)}
                                  accessibilityLabel={`Start Pomodoro for ${task.title}`}
                                >
                                  <Circle size={20} color="#5D8296" strokeWidth={2} />
                                </Pressable>
                              )}

                              <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.taskTitle,
                                    isDone && styles.taskTitleDone,
                                  ]}
                                >
                                  {task.title}
                                </Text>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                                  <Clock size={11} color="#4D8DBA" strokeWidth={2.3} />
                                  <Text style={styles.taskHoursText}>
                                    {formatHoursRatio(task.completed_minutes ?? 0, task.estimated_minutes)}
                                  </Text>
                                </View>
                              </View>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 8 }}>
                              {!isDone ? (
                                <Pressable
                                  onPress={() => handleStartPomodoroOnTask(task)}
                                  style={styles.playActionBtn}
                                  accessibilityLabel="Start Pomodoro Focus"
                                >
                                  <Play size={14} color="#086288" fill="#086288" strokeWidth={2} />
                                </Pressable>
                              ) : null}
                              <Pressable
                                onPress={() => deleteTaskMutation.mutate(task.id)}
                                style={styles.deleteActionBtn}
                                accessibilityLabel="Delete Task"
                              >
                                <Trash2 size={15} color="#B43228" strokeWidth={2.1} />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {/* Add Task Form */}
                  {currentPlan?.status === 'submitted' ? (
                    <View style={styles.submittedNoteWrap}>
                      <Text style={styles.submittedNoteText}>
                        Today&apos;s plan is submitted and awaiting partner review. You can still plan tomorrow&apos;s tasks!
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.formSection}>
                      {taskError ? (
                        <View style={styles.errorBanner}>
                          <Text style={styles.errorBannerText}>{taskError}</Text>
                        </View>
                      ) : null}

                      <TextInput
                        placeholder="Add a new task (e.g. Chapter 4 Chemistry Revision)..."
                        placeholderTextColor="#5D8296"
                        value={newTaskTitle}
                        onChangeText={setNewTaskTitle}
                        onSubmitEditing={() => {
                          if (!addTaskMutation.isPending) addTaskMutation.mutate();
                        }}
                        style={styles.inputBox}
                      />

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                          {DURATION_PRESETS.map((mins) => {
                            const selected = newTaskMinutes === mins;
                            return (
                              <Pressable
                                key={mins}
                                onPress={() => setNewTaskMinutes(mins)}
                                style={[
                                  styles.durationChip,
                                  selected && styles.durationChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.durationChipText,
                                    selected && styles.durationChipTextActive,
                                  ]}
                                >
                                  {mins}m
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        <Button
                          size="sm"
                          loading={addTaskMutation.isPending}
                          icon={<Plus size={15} color="#FFEFC4" strokeWidth={2.5} />}
                          onPress={() => addTaskMutation.mutate()}
                        >
                          Add
                        </Button>
                      </View>
                    </View>
                  )}
                </View>
              </Card>

              {/* Partner's Live Task Progress Card */}
              <Card>
                <View style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                      <View style={[styles.sectionBar, { backgroundColor: '#4D8DBA' }]} />
                      <Users size={16} color="#4D8DBA" strokeWidth={2.3} />
                      <Text style={[styles.cardHeading, { flexShrink: 1 }]} numberOfLines={1}>
                        {`${partnerName}'s Live Tasks`}
                      </Text>
                    </View>
                    <View style={styles.liveSyncedBadge}>
                      <Text style={styles.liveSyncedText}>Live Synced</Text>
                    </View>
                  </View>

                  {!profile?.partner_id ? (
                    <EmptyState
                      title="No partner connected yet"
                      description="Pair with your study buddy via invite code to view each other's live tasks!"
                      action={
                        <Button size="sm" onPress={() => router.push('/(auth)/partner-linking' as any)}>
                          Connect Partner
                        </Button>
                      }
                    />
                  ) : !partnerPlan ? (
                    <Text style={{ fontSize: 12, color: '#2E5E76', fontStyle: 'italic' }}>
                      Your partner hasn&apos;t started their plan yet today.
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {(partnerPlan.current_tasks ?? []).map((pt) => {
                        const done = pt.status === 'completed';
                        return (
                          <View key={pt.id} style={styles.partnerRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, minWidth: 0 }}>
                              {done ? (
                                <CheckCircle2 size={16} color="#187958" strokeWidth={2.2} />
                              ) : (
                                <Circle size={16} color="#5D8296" strokeWidth={2} />
                              )}
                              <Text
                                numberOfLines={1}
                                style={[styles.partnerRowTitle, done && styles.taskTitleDone]}
                              >
                                {pt.title}
                              </Text>
                            </View>
                            <Text style={styles.partnerRowHours}>
                              {formatHoursRatio(pt.completed_minutes ?? 0, pt.estimated_minutes)}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </Card>
            </View>
          ) : (
            /* Tomorrow Planning Tab */
            <Card>
              <View style={{ gap: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                  <View style={styles.sectionBar} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardHeading}>
                      {`Prior Planning for Tomorrow (${tomorrow})`}
                    </Text>
                    <Text style={[styles.cardSubtext, { marginTop: 2 }]}>
                      Lock in your study tasks the night before, or load a saved template in one tap.
                    </Text>
                  </View>
                </View>

                {/* Morning Plan Templates Action Buttons */}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    style={{ flex: 1 }}
                    icon={<FolderOpen size={14} color="#063B54" strokeWidth={2.2} />}
                    onPress={() => setTemplateFolderOpen(true)}
                  >
                    {`Template Folder (${userTemplates.length})`}
                  </Button>
                  <Button
                    size="sm"
                    variant="teal"
                    style={{ flex: 1 }}
                    disabled={tomorrowDraftTasks.length === 0}
                    icon={<BookmarkPlus size={14} color="#FFEFC4" strokeWidth={2.2} />}
                    onPress={() => setSaveTemplateOpen((v) => !v)}
                  >
                    Save Template
                  </Button>
                </View>

                {defaultTemplate ? (
                  <View style={styles.defaultBanner}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                      <Star size={14} color="#B84208" fill="#B84208" />
                      <Text style={styles.defaultBannerText} numberOfLines={2}>
                        Default Template: {defaultTemplate.name} (auto-applies daily)
                      </Text>
                    </View>
                    <Pressable onPress={() => templateStore.toggleDefault(userIdKey, defaultTemplate.id)}>
                      <Text style={[styles.defaultBannerText, { textDecorationLine: 'underline' }]}>
                        Clear Default
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {templateNotice ? (
                  <View style={styles.noticeBanner}>
                    <Text style={styles.noticeBannerText}>{templateNotice}</Text>
                    <Pressable onPress={() => setTemplateNotice(null)}>
                      <X size={14} color="#187958" strokeWidth={2.4} />
                    </Pressable>
                  </View>
                ) : null}

                {saveTemplateOpen ? (
                  <View style={styles.saveTemplateWell}>
                    <Text style={styles.microLabel}>SAVE TOMORROW&apos;S GOALS AS TEMPLATE</Text>
                    <TextInput
                      placeholder="Template name (e.g. Weekday Deep Study)..."
                      placeholderTextColor="#5D8296"
                      value={templateName}
                      onChangeText={setTemplateName}
                      style={styles.inputBox}
                    />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Pressable
                        onPress={() => setMakeTemplateDefault((v) => !v)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}
                      >
                        <Star
                          size={15}
                          color={makeTemplateDefault ? '#F97316' : '#2E5E76'}
                          fill={makeTemplateDefault ? '#F97316' : 'none'}
                        />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#063B54' }}>
                          Set as daily default
                        </Text>
                      </Pressable>
                      <Button size="sm" onPress={handleSaveCurrentAsTemplate}>
                        Save to Folder
                      </Button>
                    </View>
                  </View>
                ) : null}

                {/* Tomorrow's Planned Goals Well */}
                <View style={styles.goalsWell}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={styles.microLabel}>TOMORROW&apos;S PLANNED GOALS</Text>
                    {tomorrowDraftTasks.length > 0 ? (
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#B84208' }}>
                        {formatHoursLabel(tomorrowPlannedMinutes)}
                      </Text>
                    ) : null}
                  </View>

                  {tomorrowDraftTasks.length === 0 ? (
                    <Text style={{ fontSize: 12, color: '#2E5E76', fontStyle: 'italic' }}>
                      No draft tasks added yet for tomorrow. Add tasks below or load one from your Template Folder.
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {tomorrowDraftTasks.map((dt, idx) => (
                        <View key={dt.id ?? `${dt.title}-${idx}`} style={styles.tomorrowTaskRow}>
                          <Text style={styles.tomorrowTaskTitle} numberOfLines={1}>
                            {dt.title}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#2E5E76' }}>
                              {formatHoursLabel(dt.estimated_minutes)}
                            </Text>
                            <Pressable
                              disabled={savingDraft}
                              onPress={() => void handleDeleteTomorrowTask(idx)}
                            >
                              <Trash2 size={15} color="#B43228" strokeWidth={2.1} />
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>

                {draftError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{draftError}</Text>
                  </View>
                ) : null}

                <View style={styles.formSection}>
                  <TextInput
                    placeholder="Tomorrow task (e.g. Solve 20 Physics Numericals)..."
                    placeholderTextColor="#5D8296"
                    value={newDraftTitle}
                    onChangeText={setNewDraftTitle}
                    onSubmitEditing={() => void handleAddTomorrowTask()}
                    style={styles.inputBox}
                  />

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 }}>
                      {DURATION_PRESETS.map((mins) => {
                        const selected = newDraftMinutes === mins;
                        return (
                          <Pressable
                            key={mins}
                            onPress={() => setNewDraftMinutes(mins)}
                            style={[styles.durationChip, selected && styles.durationChipActive]}
                          >
                            <Text
                              style={[
                                styles.durationChipText,
                                selected && styles.durationChipTextActive,
                              ]}
                            >
                              {mins}m
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>

                    <Button
                      size="sm"
                      loading={savingDraft}
                      onPress={() => void handleAddTomorrowTask()}
                    >
                      Add to Tomorrow
                    </Button>
                  </View>
                </View>
              </View>
            </Card>
          )}
        </View>
      </ScrollView>

      {/* Morning Plan Templates Modal */}
      <Modal
        visible={templateFolderOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTemplateFolderOpen(false)}
      >
        <View style={styles.modalScrim}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: '#063B54' }}>
                Plan Template Folder
              </Text>
              <Pressable onPress={() => setTemplateFolderOpen(false)}>
                <X size={19} color="#063B54" />
              </Pressable>
            </View>

            <Text style={{ fontSize: 12, color: '#2E5E76', lineHeight: 18 }}>
              Select a saved Morning Plan Template to load its tasks into Plan Tomorrow. Mark one as Default to auto-load it daily.
            </Text>

            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 10 }}>
              {userTemplates.length === 0 ? (
                <EmptyState
                  icon={<FolderOpen size={26} color="#086288" />}
                  title="Template folder is empty"
                  description="Add tasks in Plan Tomorrow and tap Save Template to store reusable study plans here."
                />
              ) : (
                userTemplates.map((tpl) => {
                  const totalMins = tpl.tasks.reduce(
                    (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
                    0,
                  );
                  return (
                    <View key={tpl.id} style={styles.templateItemCard}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '800', color: '#063B54' }} numberOfLines={1}>
                            {tpl.name}
                          </Text>
                          {tpl.isDefault ? (
                            <View style={styles.defaultBadge}>
                              <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#2E5E76' }}>
                          {`${tpl.tasks.length} tasks • ${formatHoursLabel(totalMins)}`}
                        </Text>
                      </View>

                      <Text style={{ fontSize: 12, color: '#2E5E76' }} numberOfLines={2}>
                        {tpl.tasks.map((t) => t.title).join(' • ')}
                      </Text>

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flexDirection: 'row', gap: 8, flex: 1 }}>
                          <Button
                            size="sm"
                            variant="primary"
                            loading={savingDraft}
                            onPress={() => void handleLoadTemplateIntoTomorrow(tpl)}
                          >
                            Load Plan
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={
                              <Star
                                size={13}
                                color={tpl.isDefault ? '#F97316' : '#086288'}
                                fill={tpl.isDefault ? '#F97316' : 'none'}
                              />
                            }
                            onPress={() => templateStore.toggleDefault(userIdKey, tpl.id)}
                          >
                            {tpl.isDefault ? 'Unset Default' : 'Make Default'}
                          </Button>
                        </View>

                        <Pressable
                          onPress={() => templateStore.deleteTemplate(userIdKey, tpl.id)}
                          style={{ padding: 6 }}
                        >
                          <Trash2 size={16} color="#B43228" />
                        </Pressable>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  reviewIconBox: {
    ...neuRaisedSmStyle,
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#FDECD4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTray: {
    ...neuCanvasTrayStyle,
    flexDirection: 'row',
    padding: 5,
    gap: 6,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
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
  sectionBar: {
    width: 3,
    height: 16,
    borderRadius: 99,
    backgroundColor: '#086288',
    marginTop: 3,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#063B54',
    letterSpacing: -0.2,
  },
  cardSubtext: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E5E76',
    fontVariant: ['tabular-nums'],
  },
  signalPill: {
    backgroundColor: '#FFE4CE',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  signalPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B84208',
    fontVariant: ['tabular-nums'],
  },
  wellPill: {
    backgroundColor: '#FFEFC4',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  wellPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2E5E76',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    ...neuRecessedStyle,
    width: '100%',
    height: 12,
    padding: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#086288',
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  taskRowPending: {
    ...neuRaisedSmStyle,
    borderRadius: 14,
  },
  taskRowDone: {
    ...neuWellStyle,
    borderRadius: 14,
    opacity: 0.86,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#063B54',
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: '#2E5E76',
  },
  taskHoursText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2E5E76',
    fontVariant: ['tabular-nums'],
  },
  playActionBtn: {
    ...neuRaisedSmStyle,
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FCE3E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submittedNoteWrap: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
  },
  submittedNoteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E5E76',
    textAlign: 'center',
  },
  formSection: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
    gap: 10,
  },
  inputBox: {
    ...neuInputStyle,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '600',
  },
  durationChip: {
    ...neuRaisedSmStyle,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  durationChipActive: {
    backgroundColor: '#086288',
    borderColor: '#086288',
  },
  durationChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
  durationChipTextActive: {
    color: '#FFEFC4',
  },
  errorBanner: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FCE3E0',
    borderWidth: 1,
    borderColor: 'rgba(180, 50, 40, 0.25)',
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B43228',
  },
  liveSyncedBadge: {
    backgroundColor: '#DAF3E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveSyncedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#187958',
  },
  partnerRow: {
    ...neuWellStyle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  partnerRowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#063B54',
  },
  partnerRowHours: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2E5E76',
    fontVariant: ['tabular-nums'],
  },
  defaultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FFE4CE',
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.10)',
  },
  defaultBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B84208',
    flexShrink: 1,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#DAF3E9',
  },
  noticeBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#187958',
    flex: 1,
  },
  saveTemplateWell: {
    ...neuWellStyle,
    padding: 13,
    gap: 10,
  },
  goalsWell: {
    ...neuWellStyle,
    padding: 14,
    gap: 10,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#2E5E76',
    textTransform: 'uppercase',
  },
  tomorrowTaskRow: {
    ...neuRaisedSmStyle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tomorrowTaskTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#063B54',
    flex: 1,
  },
  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(4, 34, 50, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    ...neuCardStyle,
    padding: 18,
    maxHeight: '85%',
    gap: 14,
  },
  templateItemCard: {
    ...neuWellStyle,
    borderRadius: 14,
    padding: 13,
    gap: 9,
  },
  defaultBadge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1F0D02',
  },
});
