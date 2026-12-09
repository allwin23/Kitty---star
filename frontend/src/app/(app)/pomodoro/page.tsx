'use client';
import React, { Suspense, useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  usePomodoroStore,
  getTaskPomodoroMinutes,
  canStartPomodoroSession,
  shouldKeepScreenAwake,
} from '@/stores/pomodoro-store';
import { resolveWebWidgetPomodoroLaunch } from '@/stores/pomodoro-rules';
import { SwissPomodoroTakeover } from '@/components/pomodoro/SwissPomodoroTakeover';
import { getCurrentPlan } from '@/services/planner-read.service';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import { formatHoursLabel, formatHoursRatio } from '@/lib/format-hours';
import { requestNotificationPermission } from '@/lib/notifications';
import {
  requestScreenWakeLock,
  releaseScreenWakeLock,
  isScreenWakeLockActive,
} from '@/lib/wake-lock';
import {
  setNativeScreenKeepAwake,
  syncAndroidWidgetTasks,
} from '@/lib/android-widget-bridge';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Volume2,
  VolumeX,
  Bell,
  CheckCircle2,
  Flame,
  Clock,
  Coffee,
  CheckSquare,
  Sun,
  Timer,
  Flag,
} from 'lucide-react';
import clsx from 'clsx';

interface PlanTask {
  id: string;
  title: string;
  status: 'pending' | 'completed';
  estimated_minutes: number;
  completed_minutes?: number;
  completed_pomodoros?: number;
  order: number;
}

function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function WidgetLaunchSync({
  tasks,
  planLoaded,
  onFullScreenOpened,
}: {
  tasks: PlanTask[];
  planLoaded: boolean;
  onFullScreenOpened: () => void;
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const handledSigRef = useRef<string | null>(null);

  const taskIdParam = searchParams.get('taskId');
  const autoStartParam = searchParams.get('autoStart');
  const fullScreenParam = searchParams.get('fullScreen');

  const selectTaskForFocus = usePomodoroStore((s) => s.selectTaskForFocus);
  const setSessionType = usePomodoroStore((s) => s.setSessionType);
  const startTimer = usePomodoroStore((s) => s.startTimer);
  const setFullScreen = usePomodoroStore((s) => s.setFullScreen);
  const resetTimer = usePomodoroStore((s) => s.resetTimer);

  useEffect(() => {
    const wantsLaunch =
      autoStartParam === '1' ||
      autoStartParam === 'true' ||
      fullScreenParam === '1' ||
      fullScreenParam === 'true';

    if (!wantsLaunch) {
      handledSigRef.current = null;
      return;
    }
    if (!planLoaded) return;

    const sig = `${taskIdParam ?? ''}|${autoStartParam ?? ''}|${fullScreenParam ?? ''}`;
    if (handledSigRef.current === sig) return;
    handledSigRef.current = sig;

    const launch = resolveWebWidgetPomodoroLaunch({
      taskId: taskIdParam,
      autoStart: autoStartParam,
      fullScreen: fullScreenParam,
      tasks,
    });

    if (launch.resolvedTaskId) {
      const targetTask = tasks.find((t) => t.id === launch.resolvedTaskId) ?? null;
      const storeSnapshot = usePomodoroStore.getState();
      if (storeSnapshot.isRunning && storeSnapshot.selectedTaskId !== launch.resolvedTaskId) {
        resetTimer();
      }
      if (targetTask) {
        setSessionType('focus', targetTask);
        selectTaskForFocus(targetTask);
      }
    }

    if (launch.shouldAutoStart && !usePomodoroStore.getState().isRunning) {
      startTimer();
    }

    if (launch.shouldOpenFullScreen || fullScreenParam === '1' || fullScreenParam === 'true') {
      setFullScreen(true);
      onFullScreenOpened();
      void requestScreenWakeLock();
    }

    router.replace('/pomodoro', { scroll: false });
  }, [
    taskIdParam,
    autoStartParam,
    fullScreenParam,
    planLoaded,
    tasks,
    selectTaskForFocus,
    setSessionType,
    startTimer,
    setFullScreen,
    resetTimer,
    onFullScreenOpened,
    router,
  ]);

  return null;
}

export default function PomodoroPage() {
  const {
    durationMinutes,
    timerSeconds,
    isRunning,
    isPaused,
    isCompleting,
    sessionType,
    selectedTaskId,
    isFullScreen,
    soundEnabled,
    setDurationMinutes,
    setSelectedTaskId,
    selectTaskForFocus,
    setSessionType,
    setSoundEnabled,
    setFullScreen,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    tick,
    completeCurrentSession,
  } = usePomodoroStore();

  const [today, setToday] = useState(() => todayIso());
  const [notifGranted, setNotifGranted] = useState(false);
  const [hasAutoFullscreened, setHasAutoFullscreened] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const autoFsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      const fresh = todayIso();
      if (fresh !== today) setToday(fresh);
    }, 30000);
    return () => clearInterval(interval);
  }, [today]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setTimeout(() => setNotifGranted(Notification.permission === 'granted'), 0);
    }
  }, []);

  const handleEnableNotifs = async () => {
    const granted = await requestNotificationPermission();
    setNotifGranted(granted);
  };

  // Fetch today's current plan tasks
  const planQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
  });

  const currentPlan = planQ.data as {
    id: string;
    status: 'editing' | 'submitted';
    current_tasks?: PlanTask[];
  } | null;

  const tasks = (currentPlan?.current_tasks ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const selectedTask = tasks.find((t) => t.id === selectedTaskId && t.status !== 'completed') ?? null;
  const totalCompletedTodayMinutes = tasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0),
    0,
  );

  // Keep Android home-screen widget synced with today's tasks
  useEffect(() => {
    if (!currentPlan) return;
    void syncAndroidWidgetTasks(tasks, today);
  }, [currentPlan, tasks, today]);

  // Clear stale or completed selectedTaskId when idle
  useEffect(() => {
    if (!currentPlan) return;
    if (selectedTaskId && !selectedTask && !(isRunning && sessionType === 'focus')) {
      setSelectedTaskId(null);
    }
  }, [currentPlan, selectedTaskId, selectedTask, isRunning, sessionType, setSelectedTaskId]);

  // Reset auto-fullscreen flag once timer stops
  useEffect(() => {
    if (!isRunning) {
      setHasAutoFullscreened(false);
      if (autoFsTimerRef.current) {
        clearTimeout(autoFsTimerRef.current);
        autoFsTimerRef.current = null;
      }
      return;
    }

    if (isRunning && !isPaused && !hasAutoFullscreened && !isFullScreen) {
      autoFsTimerRef.current = setTimeout(() => {
        setFullScreen(true);
        setHasAutoFullscreened(true);
      }, 3000);
      return () => {
        if (autoFsTimerRef.current) clearTimeout(autoFsTimerRef.current);
      };
    }
  }, [isRunning, isPaused, hasAutoFullscreened, isFullScreen, setFullScreen]);

  const canStart = canStartPomodoroSession(sessionType, selectedTask?.id ?? null);
  const timeFormatted = formatClock(timerSeconds);
  const totalSeconds = Math.max(1, durationMinutes * 60);
  const progressPercent = Math.min(
    100,
    Math.max(0, ((totalSeconds - timerSeconds) / totalSeconds) * 100),
  );

  // Dedicated UI ticker inside PomodoroPage so countdown always updates live second-by-second
  useEffect(() => {
    if (!isRunning || isPaused) return;
    tick();
    const interval = setInterval(() => {
      tick();
    }, 250);
    return () => clearInterval(interval);
  }, [isRunning, isPaused, tick]);

  // Reflect countdown in browser tab title while timer runs
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isRunning) {
      const modeLabel = sessionType === 'focus' ? 'Focus' : 'Break';
      document.title = `${timeFormatted} • ${modeLabel} — Timer23`;
    } else {
      document.title = 'Timer23 — StudyPartner';
    }
    return () => {
      document.title = 'Timer23 — StudyPartner';
    };
  }, [isRunning, timeFormatted, sessionType]);

  // Keep phone/screen awake whenever Full-Screen Immersion Mode is active or timer is running
  const keepAwakeNeeded = shouldKeepScreenAwake({ isFullScreen, isRunning, isPaused });
  useEffect(() => {
    setNativeScreenKeepAwake(keepAwakeNeeded);
    if (typeof document === 'undefined') return;
    let cancelled = false;

    const ensureAwake = async () => {
      if (keepAwakeNeeded) {
        const ok = await requestScreenWakeLock();
        if (!cancelled) setWakeLockActive(ok || isScreenWakeLockActive());
      } else {
        await releaseScreenWakeLock();
        if (!cancelled) setWakeLockActive(false);
      }
    };

    void ensureAwake();

    const handleVisibilityOrFullscreen = () => {
      if (document.visibilityState === 'visible' && keepAwakeNeeded) {
        void ensureAwake();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFullscreen);
    document.addEventListener('fullscreenchange', handleVisibilityOrFullscreen);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityOrFullscreen);
      document.removeEventListener('fullscreenchange', handleVisibilityOrFullscreen);
    };
  }, [keepAwakeNeeded]);

  useEffect(() => {
    return () => {
      void releaseScreenWakeLock();
    };
  }, []);

  const taskDecidedMins = selectedTask ? getTaskPomodoroMinutes(selectedTask) : null;
  const durationOptions = Array.from(
    new Set(
      taskDecidedMins && ![1, 15, 25, 30, 45, 50, 55, 60].includes(taskDecidedMins)
        ? [taskDecidedMins, 1, 15, 25, 30, 45, 50, 55, 60]
        : [1, 15, 25, 30, 45, 50, 55, 60],
    ),
  ).sort((a, b) => a - b);

  const toggleFullScreen = () => {
    if (!isFullScreen) {
      document.documentElement?.requestFullscreen?.().catch(() => {});
      void requestScreenWakeLock().then((ok) => setWakeLockActive(ok || isScreenWakeLockActive()));
      setFullScreen(true);
      setHasAutoFullscreened(true);
    } else {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
      setFullScreen(false);
      setHasAutoFullscreened(true);
    }
  };

  const handleStart = () => {
    if (!canStart) return;
    void requestScreenWakeLock().then((ok) => setWakeLockActive(ok || isScreenWakeLockActive()));
    startTimer();
  };

  const handleResume = () => {
    void requestScreenWakeLock().then((ok) => setWakeLockActive(ok || isScreenWakeLockActive()));
    resumeTimer();
  };

  const handleReset = () => {
    if (isRunning) {
      if (!window.confirm('Discard the active Pomodoro timer session?')) return;
    }
    resetTimer();
  };

  const handleCompleteEarly = () => {
    if (!isRunning || isCompleting) return;
    if (
      window.confirm(
        'Log this Pomodoro session now with the elapsed focus time?',
      )
    ) {
      void completeCurrentSession(true);
    }
  };

  if (planQ.isLoading) {
    return (
      <AppShell>
        <Loading message="Loading today's study plan…" />
      </AppShell>
    );
  }

  if (planQ.error) {
    return (
      <AppShell>
        <ErrorState
          message={(planQ.error as Error).message}
          onRetry={() => void planQ.refetch()}
        />
      </AppShell>
    );
  }

  if (!currentPlan) {
    return (
      <AppShell>
        <div className="space-y-6">
          <HeaderTitleCard
            title="Pomodoro Focus Engine"
            subtitle="Select a task from today's plan to focus."
          />
          <EmptyState
            icon={<Timer className="w-7 h-7" />}
            title="No active plan started"
            description="Start today's plan on the Plan tab before using the Pomodoro timer."
            action={
              <Link href="/accountability">
                <Button variant="primary">Go to Plan Tab</Button>
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  if (tasks.length === 0) {
    return (
      <AppShell>
        <div className="space-y-6">
          <HeaderTitleCard
            title="Pomodoro Focus Engine"
            subtitle="Select a task from today's plan to focus."
          />
          <EmptyState
            icon={<CheckSquare className="w-7 h-7" />}
            title="No tasks in today's plan"
            description="Add tasks on the Plan tab first so you have a task to select for your focus session."
            action={
              <Link href="/accountability">
                <Button variant="primary">Go to Plan Tab</Button>
              </Link>
            }
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Suspense fallback={null}>
        <WidgetLaunchSync
          tasks={tasks}
          planLoaded={!planQ.isLoading}
          onFullScreenOpened={() => setHasAutoFullscreened(true)}
        />
      </Suspense>

      {isFullScreen && (
        <SwissPomodoroTakeover
          sessionType={sessionType}
          isRunning={isRunning}
          isPaused={isPaused}
          isCompleting={isCompleting}
          canStart={canStart}
          timeFormatted={timeFormatted}
          durationMinutes={durationMinutes}
          progressPercent={progressPercent}
          selectedTask={selectedTask}
          totalCompletedTodayMinutes={totalCompletedTodayMinutes}
          soundEnabled={soundEnabled}
          wakeLockActive={wakeLockActive}
          notifGranted={notifGranted}
          onSelectSessionType={(modeType) => setSessionType(modeType, selectedTask)}
          onStart={handleStart}
          onPause={pauseTimer}
          onResume={handleResume}
          onReset={handleReset}
          onCompleteEarly={handleCompleteEarly}
          onToggleSound={() => setSoundEnabled(!soundEnabled)}
          onRequestWakeLock={() =>
            void requestScreenWakeLock().then((ok) =>
              setWakeLockActive(ok || isScreenWakeLockActive()),
            )
          }
          onEnableNotifs={() => void handleEnableNotifs()}
          onExitFullScreen={toggleFullScreen}
        />
      )}

      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <HeaderTitleCard
            title="Pomodoro Focus Engine"
            subtitle="Select a task to decide duration, then lock in your focus."
          />
          <button
            onClick={toggleFullScreen}
            title="Swiss Fullscreen Takeover"
            aria-label="Fullscreen Immersion Mode"
            className="w-9 h-9 rounded-[10px] bg-[var(--surface-card)] hover:bg-[var(--surface-well)] border border-[var(--border-hairline)] text-[var(--text-primary)] flex items-center justify-center transition-colors shrink-0"
          >
            <Maximize2 className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* Background Running Mini Banner */}
        {isRunning && !isFullScreen && (
          <button
            type="button"
            onClick={toggleFullScreen}
            className="w-full text-left rounded-[18px] px-4 py-3 flex items-center justify-between gap-3 transition-transform active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--sidebar-surface)',
              boxShadow: 'var(--sidebar-raised)',
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={clsx(
                  'w-2.5 h-2.5 rounded-full shrink-0',
                  isPaused ? 'bg-[#F59E0B]' : 'bg-[#10B981]',
                )}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#FFEFC4] truncate tabular">
                  Timer Running ({timeFormatted})
                  {selectedTask ? ` • ${selectedTask.title}` : ''}
                </p>
                <p className="text-[11px] text-[#FFB98A] truncate">
                  Tap to open Swiss Fullscreen Takeover
                </p>
              </div>
            </div>
            <Maximize2 className="w-4 h-4 text-[#FFEFC4] shrink-0" />
          </button>
        )}

        {/* Main Focus Stage */}
        <Card className="p-6 sm:p-10 flex flex-col items-center justify-center relative overflow-hidden transition-all">
          {/* Subtle Corner Watermark */}
          <div className="absolute -right-6 -bottom-6 pointer-events-none opacity-[0.06]">
            {sessionType === 'focus' ? (
              <Flame className="w-36 h-36 text-[var(--accent-secondary)]" />
            ) : (
              <Coffee className="w-36 h-36 text-[var(--accent-secondary)]" />
            )}
          </div>

          {/* Mode Selector Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-5 p-1.5 rounded-[16px] neu-recessed">
            {(
              [
                { type: 'focus', label: 'Focus', icon: Timer },
                { type: 'short_break', label: 'Short Break (5m)', icon: Coffee },
                { type: 'long_break', label: 'Long Break (15m)', icon: Sun },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              const isActive = sessionType === mode.type;
              return (
                <button
                  key={mode.type}
                  disabled={isRunning}
                  onClick={() => setSessionType(mode.type, selectedTask)}
                  className={clsx(
                    'flex items-center gap-1.5 px-3.5 py-1.5 rounded-[12px] text-xs font-bold transition-all disabled:opacity-50',
                    isActive
                      ? 'neu-raised-sm text-[var(--accent-primary-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Selected Task Status */}
          <div className="mb-5 w-full max-w-md text-center">
            {sessionType === 'focus' ? (
              selectedTask ? (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-[14px] text-xs font-semibold neu-well text-[var(--accent-primary-text)]">
                  <CheckSquare className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span className="truncate max-w-[220px]">
                    Focusing on: &quot;{selectedTask.title}&quot;
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] tabular">
                    {durationMinutes}m
                  </span>
                  {!isRunning && (
                    <button
                      type="button"
                      onClick={() => selectTaskForFocus(null)}
                      className="text-[var(--text-muted)] hover:text-[var(--semantic-danger)] ml-0.5 font-bold"
                      title="Deselect Task"
                      aria-label="Deselect Task"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-[14px] text-xs font-semibold border bg-[var(--semantic-warning-soft)] text-[var(--semantic-warning)] border-[var(--border-hairline)]">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Select a pending task below to set duration &amp; unlock Start</span>
                </div>
              )
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-[14px] text-xs font-semibold neu-well text-[var(--semantic-success)]">
                <Coffee className="w-4 h-4 shrink-0" />
                <span>Take a breather before your next focus block</span>
              </div>
            )}
          </div>

          {/* Circular SVG Timer */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center mb-7">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 260 260">
              <circle
                cx="130"
                cy="130"
                r="110"
                stroke="var(--surface-recessed)"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="130"
                cy="130"
                r="110"
                stroke={
                  sessionType === 'focus' ? 'var(--accent-primary)' : 'var(--semantic-success)'
                }
                strokeWidth="12"
                strokeDasharray={2 * Math.PI * 110}
                strokeDashoffset={
                  2 * Math.PI * 110 - (progressPercent / 100) * 2 * Math.PI * 110
                }
                strokeLinecap="round"
                fill="none"
                className="transition-all duration-500 ease-out"
              />
            </svg>

            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-4xl sm:text-5xl font-bold font-mono tabular tracking-tight select-none text-[var(--text-primary)]">
                {timeFormatted}
              </span>
              <span
                className={clsx(
                  'text-[11px] font-bold uppercase tracking-[0.14em] mt-1.5',
                  sessionType === 'focus'
                    ? 'text-[var(--accent-primary-text)]'
                    : 'text-[var(--semantic-success)]',
                )}
              >
                {isPaused
                  ? 'Timer Paused'
                  : sessionType === 'focus'
                    ? 'Deep Focus'
                    : sessionType === 'short_break'
                      ? 'Short Break'
                      : 'Long Break'}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="secondary"
              size="lg"
              onClick={handleReset}
              className="w-12 h-12 !rounded-full !p-0"
              title="Reset Timer"
              aria-label="Reset Timer"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>

            {!isRunning ? (
              <Button
                variant="primary"
                size="lg"
                disabled={!canStart}
                onClick={handleStart}
                className="h-14 px-8 !rounded-full text-sm font-bold"
                icon={<Play className="w-5 h-5 fill-current" />}
              >
                {sessionType === 'focus'
                  ? canStart
                    ? 'Start Focusing'
                    : 'Select a Task First'
                  : 'Start Break'}
              </Button>
            ) : isPaused ? (
              <Button
                variant="primary"
                size="lg"
                onClick={handleResume}
                className="h-14 px-8 !rounded-full text-sm font-bold"
                icon={<Play className="w-5 h-5 fill-current" />}
              >
                Resume
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={pauseTimer}
                className="h-14 px-8 !rounded-full text-sm font-bold"
                icon={<Pause className="w-5 h-5 fill-current" />}
              >
                Pause
              </Button>
            )}

            {isRunning && (
              <Button
                variant="secondary"
                size="lg"
                disabled={isCompleting}
                onClick={handleCompleteEarly}
                className="h-12 px-4 !rounded-full text-xs font-bold"
                icon={<Flag className="w-3.5 h-3.5" />}
                title="Complete Session Early"
              >
                Finish Early
              </Button>
            )}

            <Button
              variant="secondary"
              size="lg"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="w-12 h-12 !rounded-full !p-0"
              title={soundEnabled ? 'Chime Enabled' : 'Muted'}
              aria-label={soundEnabled ? 'Mute Chime' : 'Enable Chime'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[var(--accent-secondary)]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[var(--text-faint)]" />
              )}
            </Button>
          </div>

          {/* Duration Selector Chips (synced automatically to selected task, overridable while idle) */}
          <div className="mt-7 w-full pt-5 border-t border-[var(--border-hairline)]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="micro-label flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                Session Duration
              </span>
              {sessionType === 'focus' && selectedTask && (
                <span className="text-[11px] font-semibold text-[var(--accent-primary-text)] tabular">
                  Auto-set from task: {taskDecidedMins}m
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {durationOptions.map((mins) => {
                const isSel = durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={isRunning}
                    onClick={() => setDurationMinutes(mins)}
                    className={clsx(
                      'px-3.5 py-1.5 rounded-[11px] text-xs font-bold tabular transition-all disabled:opacity-50',
                      isSel
                        ? 'bg-[var(--accent-primary)] text-[#FFEFC4]'
                        : 'neu-raised-sm text-[var(--text-primary)] hover:bg-[var(--surface-well)]',
                    )}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>
          </div>

          {/* Session Summary & Notification Permission */}
          <div className="mt-6 pt-5 border-t w-full flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-semibold border-[var(--border-hairline)] text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>
                Hours Focused Today:{' '}
                <strong className="tabular font-bold text-[var(--text-primary)]">
                  {formatHoursLabel(totalCompletedTodayMinutes)}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-3">
              {!notifGranted ? (
                <button
                  onClick={handleEnableNotifs}
                  className="text-xs font-bold hover:underline flex items-center gap-1 text-[var(--accent-primary-text)]"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Enable Web Alerts</span>
                </button>
              ) : (
                <span className="text-xs font-bold text-[var(--semantic-success)] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Alerts Active</span>
                </span>
              )}
            </div>
          </div>
        </Card>

        {/* Today's Focus Tasks Section */}
        <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="neu-section-bar mt-1" />
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] font-heading flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>Today&apos;s Focus Tasks</span>
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Select a task to set your Pomodoro timer duration and unlock Start. Progress
                    updates automatically after each session.
                  </p>
                </div>
              </div>
              <Link
                href="/accountability"
                className="text-xs font-bold text-[var(--accent-primary-text)] hover:underline"
              >
                Edit Plan →
              </Link>
            </div>

            {currentPlan.status === 'submitted' ? (
              <EmptyState
                title="Day Submitted"
                description="You have already submitted today's plan to your partner for verification."
              />
            ) : (
              <div className="space-y-3">
                {tasks.map((task) => {
                  const isCompleted = task.status === 'completed';
                  const isSelected = selectedTask?.id === task.id;
                  const estMins = Math.max(1, Number(task.estimated_minutes) || 25);
                  const compMins = Math.max(0, Number(task.completed_minutes) || 0);
                  const remainingMins = Math.max(0, estMins - compMins);
                  const overtimeMins = compMins > estMins ? compMins - estMins : 0;
                  const taskProgressPct = Math.min(
                    100,
                    Math.max(0, Math.round((compMins / estMins) * 100)),
                  );
                  const decidedMins = getTaskPomodoroMinutes(task);

                  let stateLabel = 'Not Started';
                  let badgeBg = 'var(--surface-well)';
                  let badgeText = 'var(--text-muted)';
                  if (isCompleted) {
                    stateLabel = 'Completed';
                    badgeBg = 'var(--semantic-success-soft)';
                    badgeText = 'var(--semantic-success)';
                  } else if (overtimeMins > 0) {
                    stateLabel = `Overtime (+${overtimeMins}m)`;
                    badgeBg = 'var(--semantic-warning-soft)';
                    badgeText = 'var(--semantic-warning)';
                  } else if (compMins > 0) {
                    stateLabel = 'In Progress';
                    badgeBg = 'var(--accent-primary-soft)';
                    badgeText = 'var(--accent-signal-text)';
                  }

                  const disabled = isCompleted || (isRunning && sessionType === 'focus');

                  return (
                    <button
                      key={task.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => selectTaskForFocus(isSelected ? null : task)}
                      className={clsx(
                        'w-full text-left p-4 rounded-[16px] transition-all space-y-2.5 border',
                        isSelected
                          ? 'neu-well border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/25'
                          : 'neu-raised-sm border-transparent hover:border-[var(--border-control)]',
                        isCompleted && 'opacity-65 cursor-not-allowed',
                        !isCompleted && isRunning && sessionType === 'focus' && 'opacity-75',
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={clsx(
                              'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0',
                              isSelected
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                                : isCompleted
                                  ? 'border-[var(--semantic-success)] bg-[var(--semantic-success)] text-white'
                                  : 'border-[var(--accent-secondary)]',
                            )}
                          >
                            {(isSelected || isCompleted) && (
                              <span className="text-[10px] font-bold leading-none">✓</span>
                            )}
                          </span>
                          <span
                            className={clsx(
                              'text-sm font-bold truncate',
                              isCompleted
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]',
                            )}
                          >
                            {task.title}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isSelected && (
                            <span className="text-[10px] font-bold uppercase tracking-[0.06em] px-2.5 py-0.5 rounded-full bg-[var(--accent-primary)] text-[#FFEFC4] tabular">
                              Selected • {decidedMins}m
                            </span>
                          )}
                          <span
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{ backgroundColor: badgeBg, color: badgeText }}
                          >
                            {stateLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)] tabular">
                        <span className="flex items-center gap-1.5">
                          <Timer className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                          {formatHoursRatio(compMins, estMins)}
                        </span>

                        {overtimeMins > 0 ? (
                          <span className="text-[var(--semantic-warning)] font-bold">
                            +{formatHoursLabel(overtimeMins)} Overtime
                          </span>
                        ) : !isCompleted && remainingMins > 0 ? (
                          <span>{formatHoursLabel(remainingMins)} remaining</span>
                        ) : (
                          <span className="text-[var(--semantic-success)] font-bold">Goal Met</span>
                        )}
                      </div>

                      <div className="w-full h-2 rounded-full neu-recessed overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${taskProgressPct}%`,
                            backgroundColor: isCompleted
                              ? 'var(--semantic-success)'
                              : overtimeMins > 0
                                ? 'var(--semantic-warning)'
                                : 'var(--accent-primary)',
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
        </Card>
      </div>
    </AppShell>
  );
}
