'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import {
  getCurrentPlan,
  getDraft,
  getInitialPlan,
  getPartnerCurrentPlan,
  getPartnerSubmission,
  getPartnerProfile,
} from '@/services/planner-read.service';
import { plannerService } from '@/services/backend';
import { todayIso } from '@/lib/supabase-helpers';
import { syncAndroidWidgetTasks } from '@/lib/android-widget-bridge';
import { formatHoursLabel, formatHoursRatio } from '@/lib/format-hours';
import { useAuthStore, usePomodoroStore } from '@/stores';
import {
  usePlanTemplateStore,
  selectUserTemplates,
  selectUserDefaultTemplate,
  selectUserAutoAppliedDates,
  type PlanTemplate,
} from '@/stores/plan-template-store';
import { shouldAutoApplyDefaultTemplate } from '@/stores/plan-template-rules';
import { format, addDays } from 'date-fns';
import {
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
  Play,
  Send,
  Users,
  Clock,
  Calendar,
  FolderOpen,
  BookmarkPlus,
  Star,
} from 'lucide-react';
import clsx from 'clsx';

export default function AccountabilityPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { selectTaskForFocus } = usePomodoroStore();

  const today = todayIso();
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState('30');
  const [newDraftTitle, setNewDraftTitle] = useState('');
  const [newDraftMinutes, setNewDraftMinutes] = useState('30');
  const [taskError, setTaskError] = useState<string | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [activeTab, setActiveTab] = useState<'today' | 'tomorrow'>('today');
  const [templateFolderOpen, setTemplateFolderOpen] = useState(false);
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [makeTemplateDefault, setMakeTemplateDefault] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);
  const autoAppliedTomorrowRef = useRef<string | null>(null);
  const autoAppliedTodayRef = useRef<string | null>(null);

  const userIdKey = user?.id ?? 'anon';
  const templateStore = usePlanTemplateStore();
  const userTemplates = selectUserTemplates(templateStore, userIdKey);
  const defaultTemplate = selectUserDefaultTemplate(templateStore, userIdKey);
  const autoAppliedDates = selectUserAutoAppliedDates(templateStore, userIdKey);

  // Queries
  const currentPlanQ = useQuery({
    queryKey: ['current-plan', today],
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  useQuery({
    queryKey: ['initial-plan', today],
    queryFn: () => getInitialPlan(today),
    enabled: !!user,
  });

  const tomorrowDraftQ = useQuery({
    queryKey: ['planner-draft', tomorrow],
    queryFn: () => getDraft(tomorrow),
    enabled: !!user,
  });

  const partnerPlanQ = useQuery({
    queryKey: ['partner-current-plan', today],
    queryFn: () => getPartnerCurrentPlan(today),
    enabled: !!user,
  });

  const partnerSubmissionQ = useQuery({
    queryKey: ['partner-submission'],
    queryFn: () => getPartnerSubmission(),
    enabled: !!user,
  });

  const partnerProfileQ = useQuery({
    queryKey: ['partner-profile'],
    queryFn: () => getPartnerProfile(),
    enabled: !!user,
  });

  const currentPlan = currentPlanQ.data;
  const tomorrowDraft = tomorrowDraftQ.data;
  const tomorrowDraftTasks = ((tomorrowDraft as any)?.draft_tasks ?? []) as {
    id?: string;
    title: string;
    estimated_minutes: number;
    order?: number;
  }[];
  const partnerPlan = partnerPlanQ.data;
  const partnerSubmission = partnerSubmissionQ.data;
  const partnerProfile = partnerProfileQ.data;

  // Automatically apply default template to Tomorrow's Prior Plan when empty for that date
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
        void queryClient.invalidateQueries({ queryKey: ['planner-draft', tomorrow] });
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

  // Automatically initialize Today from default template if no plan or draft exists yet today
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
          return;
        }
        await plannerService.createDraft(today, defaultTemplate.tasks);
        await plannerService.createDailyPlans(today);
        void queryClient.invalidateQueries({ queryKey: ['current-plan', today] });
        void queryClient.invalidateQueries({ queryKey: ['initial-plan', today] });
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

  // Add task to today's plan (auto-creates today's plan from draft or fresh task if not started yet)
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
          order: getNextTaskOrder((currentPlan as any)?.current_tasks),
        });
        return;
      }

      // No current plan yet for today -> bootstrap plan automatically
      const existingDraft = (await getDraft(today)) as {
        draft_tasks?: { id: string }[];
      } | null;

      if (existingDraft?.draft_tasks && existingDraft.draft_tasks.length > 0) {
        const res = (await plannerService.createDailyPlans(today)) as { status?: string } | null;
        if (res?.status === 'finalized') {
          throw new Error("Today's accountability report is already finalized.");
        }
        const createdPlan = await getCurrentPlan(today);
        if (!createdPlan?.id) {
          throw new Error("Could not start today's plan. Please refresh and try again.");
        }
        await plannerService.addTask({
          plan_id: createdPlan.id,
          title,
          estimated_minutes: estimatedMinutes,
          order: getNextTaskOrder((createdPlan as any)?.current_tasks),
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
      void queryClient.invalidateQueries({ queryKey: ['current-plan', today] });
      void queryClient.invalidateQueries({ queryKey: ['initial-plan', today] });
    },
    onError: (err: Error) => {
      setTaskError(err.message || 'Failed to add task.');
    },
  });

  // Delete task
  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => plannerService.deleteTask(taskId),
    onSuccess: () => {
      setTaskError(null);
      void queryClient.invalidateQueries({ queryKey: ['current-plan', today] });
    },
    onError: (err: Error) => {
      setTaskError(err.message || 'Could not delete task.');
    },
  });

  // Start pomodoro with this task
  const handleStartPomodoroOnTask = (task: any) => {
    selectTaskForFocus(task);
    router.push('/pomodoro');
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
      const currentTasks = tomorrowDraftTasks.map((t) => ({
        title: t.title,
        estimated_minutes: t.estimated_minutes,
      }));
      currentTasks.push({
        title,
        estimated_minutes: parseInt(newDraftMinutes, 10) || 30,
      });
      await plannerService.createDraft(tomorrow, currentTasks);
      setNewDraftTitle('');
      void queryClient.invalidateQueries({ queryKey: ['planner-draft', tomorrow] });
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
      void queryClient.invalidateQueries({ queryKey: ['planner-draft', tomorrow] });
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
        estimated_minutes: t.estimated_minutes,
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
      void queryClient.invalidateQueries({ queryKey: ['planner-draft', tomorrow] });
      setTemplateFolderOpen(false);
      setTemplateNotice(`Loaded "${template.name}" into Plan Tomorrow.`);
    } catch (err: any) {
      setDraftError(err?.message || 'Failed to load template.');
    } finally {
      setSavingDraft(false);
    }
  };

  const tasks = [...((currentPlan?.current_tasks ?? []) as any[])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  useEffect(() => {
    if (!currentPlan) return;
    void syncAndroidWidgetTasks(tasks, today);
  }, [currentPlan, tasks, today]);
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

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <HeaderTitleCard
            title="Daily Plan & Accountability"
            subtitle={`${format(new Date(), 'EEEE, MMMM d, yyyy')} • Mutual verification`}
          />
          <div className="flex items-center gap-2.5">
            <Link href="/accountability/reports">
              <Button variant="secondary" size="sm" icon={<Calendar className="w-3.5 h-3.5" />}>
                History Reports
              </Button>
            </Link>
            <Link href="/accountability/submit">
              <Button size="sm" icon={<Send className="w-3.5 h-3.5" />}>
                Submit Proof
              </Button>
            </Link>
          </div>
        </div>

        {/* Pending Partner Review Banner */}
        {partnerSubmission && (
          <Card className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-11 h-11 rounded-[13px] neu-raised-sm flex items-center justify-center font-bold text-lg shrink-0"
                style={{
                  backgroundColor: 'var(--semantic-warning-soft)',
                  color: 'var(--semantic-warning)',
                }}
              >
                ⭐
              </div>
              <div>
                <h4 className="text-sm font-bold text-[var(--text-primary)] font-heading">
                  {partnerProfile?.full_name || 'Study Partner'} Submitted Today&apos;s Proof!
                </h4>
                <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
                  Inspect their photo evidence and approve before the 11:00 AM deadline to award XP!
                </p>
              </div>
            </div>
            <Link href={`/accountability/review?submissionId=${partnerSubmission.id}`}>
              <Button variant="teal" size="sm" className="shrink-0">
                Review Proof Now
              </Button>
            </Link>
          </Card>
        )}

        {/* Recessed Ocean Tab Switcher: Today Tasks vs Tomorrow Planning */}
        <div className="flex rounded-[14px] neu-canvas-tray p-1.5 gap-1.5 max-w-sm">
          <button
            onClick={() => setActiveTab('today')}
            className={clsx(
              'flex-1 py-2 px-3 text-xs font-bold rounded-[10px] transition-all duration-200 tabular',
              activeTab === 'today'
                ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
            )}
          >
            Today&apos;s Active Tasks ({completedCount}/{tasks.length})
          </button>
          <button
            onClick={() => setActiveTab('tomorrow')}
            className={clsx(
              'flex-1 py-2 px-3 text-xs font-bold rounded-[10px] transition-all duration-200',
              activeTab === 'tomorrow'
                ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
            )}
          >
            Plan Tomorrow
          </button>
        </div>

        {activeTab === 'today' ? (
          <div className="space-y-5">
            {/* Today's Checklist Card */}
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="neu-section-bar mt-1" />
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)] font-heading flex flex-wrap items-center gap-2">
                      <span>Today&apos;s Tasks Checklist</span>
                      <span
                        className="text-xs font-bold tabular px-2.5 py-0.5 rounded-full font-body"
                        style={{
                          backgroundColor: 'var(--accent-primary-soft)',
                          color: 'var(--accent-signal-text)',
                        }}
                      >
                        {formatHoursRatio(completedMinutes, totalPlannedMinutes)}
                      </span>
                      <span
                        className="text-xs font-bold tabular px-2.5 py-0.5 rounded-full font-body"
                        style={{
                          backgroundColor: 'var(--surface-well)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {progressPercent}% Done
                      </span>
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular">
                      Hours Completed: <strong>{formatHoursRatio(completedMinutes, totalPlannedMinutes)}</strong> •{' '}
                      {completedCount}/{tasks.length} tasks done
                    </p>
                  </div>
                </div>

                <Link href="/accountability/submit">
                  <Button size="sm" variant="primary" icon={<Send className="w-3.5 h-3.5" />}>
                    Submit Day
                  </Button>
                </Link>
              </div>

              {/* Recessed 12px Progress Track */}
              <div className="w-full h-3 rounded-full neu-recessed overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full transition-all duration-[680ms]"
                  style={{
                    width: `${progressPercent}%`,
                    background:
                      'linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
                    transitionTimingFunction: 'var(--ease-glide)',
                  }}
                />
              </div>

              {/* Task Items */}
              {currentPlanQ.isLoading ? (
                <Loading message="Fetching tasks…" />
              ) : tasks.length === 0 ? (
                <EmptyState
                  title="No tasks scheduled for today"
                  description="Add your first study task below or auto-create your morning plan!"
                />
              ) : (
                <div className="space-y-2.5 pt-1">
                  {tasks.map((task) => {
                    const isDone = task.status === 'completed';
                    return (
                      <div
                        key={task.id}
                        className={clsx(
                          'flex items-center justify-between p-3.5 rounded-[14px] transition-all',
                          isDone ? 'neu-well opacity-85' : 'neu-raised-sm'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-[var(--semantic-success)] shrink-0" />
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleStartPomodoroOnTask(task)}
                              title="Focus in Pomodoro to complete this task"
                              aria-label={`Start Pomodoro for ${task.title}`}
                              className="shrink-0 transition-transform active:scale-90"
                            >
                              <Circle className="w-5 h-5 text-[var(--text-faint)] hover:text-[var(--accent-primary)]" />
                            </button>
                          )}

                          <div className="min-w-0">
                            <p
                              className={clsx(
                                'text-sm font-semibold truncate',
                                isDone
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              )}
                            >
                              {task.title}
                            </p>
                            <span className="text-[11px] font-semibold text-[var(--text-muted)] flex items-center gap-1 tabular mt-0.5">
                              <Clock className="w-3 h-3 text-[var(--accent-secondary)]" />
                              {formatHoursRatio(task.completed_minutes ?? 0, task.estimated_minutes)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          {!isDone && (
                            <button
                              onClick={() => handleStartPomodoroOnTask(task)}
                              title="Start Pomodoro Focus"
                              aria-label="Start Pomodoro Focus"
                              className="w-8 h-8 rounded-[10px] neu-raised-sm neu-lift text-[var(--accent-primary)] hover:bg-[var(--accent-primary)] hover:text-white flex items-center justify-center transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteTaskMutation.mutate(task.id)}
                            title="Delete Task"
                            aria-label="Delete Task"
                            className="w-8 h-8 rounded-[10px] text-[var(--text-faint)] hover:text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-soft)] flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add Task Input Form */}
              {currentPlan?.status === 'submitted' ? (
                <div className="pt-3 border-t border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-muted)] text-center">
                  Today&apos;s plan is submitted and awaiting partner review. You can still plan tomorrow&apos;s tasks!
                </div>
              ) : (
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
                  {taskError && (
                    <div
                      className="p-2.5 rounded-[10px] text-xs font-semibold border border-[var(--border-hairline)]"
                      style={{
                        backgroundColor: 'var(--semantic-danger-soft)',
                        color: 'var(--semantic-danger)',
                      }}
                    >
                      {taskError}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row items-center gap-2.5">
                    <input
                      type="text"
                      placeholder="Add a new task (e.g. Chapter 4 Chemistry Revision)…"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !addTaskMutation.isPending) {
                          addTaskMutation.mutate();
                        }
                      }}
                      className="flex-1 neu-input text-sm font-medium rounded-[12px] px-4 py-2.5 w-full"
                    />
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <select
                        value={newTaskMinutes}
                        onChange={(e) => setNewTaskMinutes(e.target.value)}
                        className="neu-input text-xs font-bold rounded-[12px] px-3 py-2.5 tabular"
                      >
                        <option value="15">15 mins</option>
                        <option value="25">25 mins</option>
                        <option value="30">30 mins</option>
                        <option value="45">45 mins</option>
                        <option value="60">60 mins</option>
                        <option value="90">90 mins</option>
                      </select>
                      <Button
                        size="sm"
                        onClick={() => addTaskMutation.mutate()}
                        loading={addTaskMutation.isPending}
                        className="shrink-0"
                        icon={<Plus className="w-4 h-4" />}
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </Card>

            {/* Partner's Live Task Progress Card */}
            <Card className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="neu-section-bar-teal" />
                  <Users className="w-4 h-4 text-[var(--accent-secondary)]" />
                  <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                    {partnerProfile?.full_name || "Study Partner's"} Live Tasks
                  </h4>
                </div>
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--semantic-success-soft)',
                    color: 'var(--semantic-success)',
                  }}
                >
                  Live Synced
                </span>
              </div>

              {!partnerProfile?.id ? (
                <EmptyState
                  title="No partner connected yet"
                  description="Pair with your study buddy via invite code to view each other's live tasks!"
                  action={
                    <Link href="/partner-linking">
                      <Button size="sm">Connect Partner</Button>
                    </Link>
                  }
                />
              ) : !partnerPlan ? (
                <p className="text-xs text-[var(--text-muted)] italic py-2">
                  Your partner hasn&apos;t started their plan yet today.
                </p>
              ) : (
                <div className="space-y-2">
                  {((partnerPlan as any)?.current_tasks ?? []).map((pt: any) => (
                    <div
                      key={pt.id}
                      className="flex items-center justify-between p-3 rounded-[12px] neu-well text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        {pt.status === 'completed' ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)]" />
                        ) : (
                          <Circle className="w-4 h-4 text-[var(--text-faint)]" />
                        )}
                        <span
                          className={clsx(
                            'font-semibold',
                            pt.status === 'completed'
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)]'
                          )}
                        >
                          {pt.title}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)] font-bold tabular">
                        {formatHoursRatio(pt.completed_minutes ?? 0, pt.estimated_minutes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        ) : (
          /* Tomorrow Planning Tab */
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="neu-section-bar mt-1" />
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] font-heading tabular">
                    Prior Planning for Tomorrow ({tomorrow})
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Lock in your study tasks the night before, or load a saved template in one tap.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setTemplateFolderOpen(true)}
                  icon={<FolderOpen className="w-3.5 h-3.5" />}
                >
                  Template Folder ({userTemplates.length})
                </Button>
                <Button
                  size="sm"
                  variant="teal"
                  disabled={tomorrowDraftTasks.length === 0}
                  onClick={() => setSaveTemplateOpen(!saveTemplateOpen)}
                  icon={<BookmarkPlus className="w-3.5 h-3.5" />}
                >
                  Save Template
                </Button>
              </div>
            </div>

            {defaultTemplate && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-[12px] text-xs font-semibold border border-[var(--border-hairline)] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)]">
                <span className="flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  Default Template: <strong>{defaultTemplate.name}</strong> (auto-applies daily)
                </span>
                <button
                  type="button"
                  onClick={() => templateStore.toggleDefault(userIdKey, defaultTemplate.id)}
                  className="underline font-bold hover:opacity-80"
                >
                  Clear Default
                </button>
              </div>
            )}

            {templateNotice && (
              <div
                className="px-3.5 py-2 rounded-[10px] text-xs font-semibold flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--semantic-success-soft)',
                  color: 'var(--semantic-success)',
                }}
              >
                <span>{templateNotice}</span>
                <button
                  type="button"
                  onClick={() => setTemplateNotice(null)}
                  className="font-bold opacity-80 hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            )}

            {saveTemplateOpen && (
              <div className="p-3.5 rounded-[14px] neu-well space-y-3 border border-[var(--border-hairline)]">
                <p className="micro-label">Save Tomorrow&apos;s Goals as Template</p>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    placeholder="Template name (e.g. Weekday Deep Study)…"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveCurrentAsTemplate();
                      }
                    }}
                    className="flex-1 neu-input text-sm font-medium rounded-[12px] px-3.5 py-2"
                  />
                  <Button size="sm" onClick={handleSaveCurrentAsTemplate}>
                    Save to Folder
                  </Button>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={makeTemplateDefault}
                    onChange={(e) => setMakeTemplateDefault(e.target.checked)}
                    className="rounded border-[var(--border-control)] accent-[var(--accent-tertiary)]"
                  />
                  <span>Set as my daily default template (optional)</span>
                </label>
              </div>
            )}

            <div className="p-4 rounded-[16px] neu-well space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="micro-label">Tomorrow&apos;s Planned Goals</p>
                {tomorrowDraftTasks.length > 0 && (
                  <span className="text-[11px] font-bold text-[var(--accent-signal-text)] tabular">
                    {formatHoursLabel(
                      tomorrowDraftTasks.reduce(
                        (s, t) => s + Math.max(0, Number(t.estimated_minutes) || 0),
                        0,
                      ),
                    )}
                  </span>
                )}
              </div>
              {tomorrowDraftTasks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] italic">
                  No draft tasks added yet for tomorrow. Add tasks below or load one from your
                  Template Folder.
                </p>
              ) : (
                <div className="space-y-2">
                  {tomorrowDraftTasks.map((dt, idx) => (
                    <div
                      key={dt.id ?? `${dt.title}-${idx}`}
                      className="flex items-center justify-between gap-2 neu-raised-sm p-3 rounded-[12px] text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <span className="truncate">{dt.title}</span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-[11px] text-[var(--text-muted)] tabular">
                          {formatHoursLabel(dt.estimated_minutes)}
                        </span>
                        <button
                          type="button"
                          disabled={savingDraft}
                          onClick={() => void handleDeleteTomorrowTask(idx)}
                          title="Remove from tomorrow"
                          aria-label={`Remove ${dt.title}`}
                          className="text-[var(--text-faint)] hover:text-[var(--semantic-danger)] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {draftError && (
              <div
                className="p-2.5 rounded-[10px] text-xs font-semibold border border-[var(--border-hairline)]"
                style={{
                  backgroundColor: 'var(--semantic-danger-soft)',
                  color: 'var(--semantic-danger)',
                }}
              >
                {draftError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              <input
                type="text"
                placeholder="Tomorrow task (e.g. Solve 20 Physics Numericals)…"
                value={newDraftTitle}
                onChange={(e) => setNewDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddTomorrowTask();
                  }
                }}
                className="flex-1 neu-input text-sm font-medium rounded-[12px] px-4 py-2.5 w-full"
              />
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  value={newDraftMinutes}
                  onChange={(e) => setNewDraftMinutes(e.target.value)}
                  className="neu-input text-xs font-bold rounded-[12px] px-3 py-2.5 tabular"
                >
                  <option value="15">15 mins</option>
                  <option value="25">25 mins</option>
                  <option value="30">30 mins</option>
                  <option value="45">45 mins</option>
                  <option value="60">60 mins</option>
                  <option value="90">90 mins</option>
                </select>
                <Button
                  size="sm"
                  loading={savingDraft}
                  onClick={() => void handleAddTomorrowTask()}
                >
                  Add to Tomorrow
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Template Folder Modal */}
      <Modal
        isOpen={templateFolderOpen}
        onClose={() => setTemplateFolderOpen(false)}
        title="Plan Template Folder"
        maxWidth="lg"
      >
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Select a saved template to load its tasks into <strong>Plan Tomorrow</strong>{' '}
            immediately. Mark one as <strong>Default</strong> if you want it loaded automatically
            every day—or leave all unmarked to load manually whenever you want.
          </p>

          {userTemplates.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="w-7 h-7" />}
              title="Template folder is empty"
              description="Add tasks in Plan Tomorrow and click Save Template to store reusable study plans here."
            />
          ) : (
            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {userTemplates.map((tpl) => {
                const totalMins = tpl.tasks.reduce(
                  (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
                  0,
                );
                return (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--surface-well)] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {tpl.name}
                        </h4>
                        {tpl.isDefault && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-[0.06em] px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--accent-tertiary)',
                              color: 'var(--accent-tertiary-ink)',
                            }}
                          >
                            Default
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-[var(--text-muted)] tabular">
                        {tpl.tasks.length} tasks • {formatHoursLabel(totalMins)}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {tpl.tasks.map((t) => t.title).join(' • ')}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          inOverlay
                          loading={savingDraft}
                          onClick={() => void handleLoadTemplateIntoTomorrow(tpl)}
                        >
                          Load Plan
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          inOverlay
                          onClick={() => templateStore.toggleDefault(userIdKey, tpl.id)}
                          icon={
                            <Star
                              className={clsx(
                                'w-3.5 h-3.5',
                                tpl.isDefault && 'fill-[var(--accent-tertiary)] text-[var(--accent-tertiary)]',
                              )}
                            />
                          }
                        >
                          {tpl.isDefault ? 'Unset Default' : 'Make Default'}
                        </Button>
                      </div>

                      <button
                        type="button"
                        onClick={() => templateStore.deleteTemplate(userIdKey, tpl.id)}
                        aria-label={`Delete ${tpl.name}`}
                        title="Delete Template"
                        className="p-2 rounded-[10px] text-[var(--text-faint)] hover:text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-soft)] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </AppShell>
  );
}
