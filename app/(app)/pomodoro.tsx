import { useCallback, useEffect, useRef, useState } from 'react';
import Svg, { Circle } from 'react-native-svg';
import {
  Alert,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Coffee,
  Flag,
  Flame,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react-native';

import { ErrorBoundary } from '@/components/common';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeaderTitleCard,
  Loading,
  Screen,
} from '@/components/ui';
import { queryKeys } from '@/lib/query-keys';
import { getCurrentPlan } from '@/services/planner-read.service';
import { pomodoroService, plannerService } from '@/services/backend';
import {
  useAuthStore,
  usePomodoroStore,
  useChromeBlockerStore,
  resolvePomodoroTaskId,
  getTaskPomodoroMinutes,
  canStartPomodoroSession,
  type PomodoroSessionType,
} from '@/stores';
import { focusLockSyncService } from '@/lib/focus-lock-sync';
import { useGrowthAnimStore } from '@/stores/growth-anim-store';
import { EventBus } from '@/features/notifications/event-bus';
import {
  neuCanvasTrayStyle,
  neuCardStyle,
  neuRaisedSmStyle,
  neuRecessedStyle,
  neuWellStyle,
  spacing,
} from '@/theme';

import { todayIso } from '@/lib/supabase-helpers';
import { syncTodoWidgetTasks } from '@/lib/widget-bridge';
import { resolveWidgetPomodoroLaunch } from '@/lib/widget-payload';
import { formatHoursLabel, formatHoursRatio } from '@/frontend/src/lib/format-hours';

/** Schedule local push notification when timer completes */
const scheduleLocalFinishNotification = async (
  taskTitle: string,
  sessionType: PomodoroSessionType,
  seconds: number,
) => {
  try {
    if (Platform.OS === 'web') return null;
    const safeSeconds = Number.isFinite(seconds) ? Math.max(1, Math.floor(seconds)) : 60;
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      if (req.status !== 'granted') return null;
    }

    const title = sessionType === 'focus' ? 'Focus Session Complete!' : 'Break Finished!';
    const body =
      sessionType === 'focus'
        ? `Great job! You finished your focus session for "${taskTitle}".`
        : 'Break time is over! Ready to jump back into focus?';

    const notifId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: safeSeconds,
      },
    });
    return notifId;
  } catch (err) {
    console.warn('[Pomodoro] Local notification schedule error:', err);
    return null;
  }
};

/** Cancel scheduled local notification */
const cancelLocalNotification = async (notifId: string | null) => {
  if (!notifId || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notifId);
  } catch {
    // Ignored
  }
};

const BASE_DURATION_OPTIONS = [1, 15, 25, 30, 45, 50, 55, 60];

function PomodoroScreenContent() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    taskId?: string;
    autoStart?: string;
    fullScreen?: string;
  }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const handledLaunchSignatureRef = useRef<string | null>(null);

  const [completing, setCompleting] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [today, setToday] = useState(() => todayIso());
  const isFocusedRef = useRef(false);

  const checkMidnightRefresh = useCallback(() => {
    const freshToday = todayIso();
    if (freshToday !== today) {
      setToday(freshToday);
      return true;
    }
    return false;
  }, [today]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkMidnightRefresh();
    }, 30000);
    return () => clearInterval(interval);
  }, [checkMidnightRefresh]);

  const currentPlanQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const refetchCurrentPlan = currentPlanQ.refetch;

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      checkMidnightRefresh();
      void refetchCurrentPlan();
      usePomodoroStore.getState().syncBackgroundTime();
      return () => {
        isFocusedRef.current = false;
      };
    }, [checkMidnightRefresh, refetchCurrentPlan]),
  );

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

  const currentTasks = (currentPlan?.current_tasks ?? []).slice().sort((a, b) => a.order - b.order);

  const {
    timerSeconds,
    isRunning,
    isPaused,
    durationMinutes,
    sessionType,
    selectedTaskId,
    startedAt,
    isFullScreen,
    scheduledNotifId,
    hasAutoOpened,
    tick,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    setSelectedTaskId,
    selectTaskForFocus,
    setSessionType,
    setDurationMinutes,
    setFullScreen,
    setHasAutoOpened,
    setScheduledNotifId,
  } = usePomodoroStore();

  const {
    isChromeSyncEnabled,
    blockedCategories,
    customDomains,
    strictMode,
  } = useChromeBlockerStore();

  const activeTask = currentTasks.find((t) => t.id === selectedTaskId && t.status !== 'completed') ?? null;

  // Auto-select first pending task or clear stale completed task when idle
  useEffect(() => {
    if (currentPlan && currentTasks.length > 0) {
      const activePending = currentTasks.find((t) => t.status !== 'completed');
      if (selectedTaskId) {
        const task = currentTasks.find((t) => t.id === selectedTaskId);
        if (!task || task.status === 'completed') {
          if (!(isRunning && sessionType === 'focus')) {
            selectTaskForFocus(activePending ?? null);
          }
        }
      } else if (activePending && !isRunning) {
        selectTaskForFocus(activePending);
      }
    } else if (currentPlan && currentTasks.length === 0 && selectedTaskId && !isRunning) {
      selectTaskForFocus(null);
    }
  }, [currentTasks, selectedTaskId, selectTaskForFocus, currentPlan, isRunning, sessionType]);

  // Sync home-screen widget
  useEffect(() => {
    if (!currentPlan) return;
    void syncTodoWidgetTasks(currentTasks, today);
  }, [currentPlan, currentTasks, today]);

  // Deep-link launch from home-screen To-Do widget or Tools Adding Widget
  useEffect(() => {
    const wantsAutoStart = params.autoStart === '1' || params.autoStart === 'true';
    const wantsFullScreen = params.fullScreen === '1' || params.fullScreen === 'true';
    if (!wantsAutoStart && !wantsFullScreen) {
      handledLaunchSignatureRef.current = null;
      return;
    }
    if (currentPlanQ.isLoading) return;

    const sig = `${params.taskId ?? ''}|${params.autoStart ?? ''}|${params.fullScreen ?? ''}`;
    if (handledLaunchSignatureRef.current === sig) return;

    const launch = resolveWidgetPomodoroLaunch({
      taskId: params.taskId,
      autoStart: params.autoStart,
      fullScreen: params.fullScreen,
      tasks: currentTasks,
    });
    handledLaunchSignatureRef.current = sig;

    if (launch.resolvedTaskId) {
      const launchTask = currentTasks.find((t) => t.id === launch.resolvedTaskId);
      if (launchTask) {
        selectTaskForFocus(launchTask);
      } else {
        setSelectedTaskId(launch.resolvedTaskId);
      }
    }

    if (launch.shouldAutoStart && !isRunning) {
      const targetTask = currentTasks.find((t) => t.id === launch.resolvedTaskId);
      if (sessionType !== 'focus') {
        setSessionType('focus', targetTask);
      }
      startTimer();
      const secs = usePomodoroStore.getState().timerSeconds;
      void scheduleLocalFinishNotification(
        targetTask?.title || 'Study Session',
        'focus',
        secs,
      ).then((notifId) => {
        if (notifId) setScheduledNotifId(notifId);
      });
    }

    if (launch.shouldOpenFullScreen) {
      setFullScreen(true);
      setHasAutoOpened(true);
    }

    router.setParams({ taskId: undefined, autoStart: undefined, fullScreen: undefined });
  }, [
    params.taskId,
    params.autoStart,
    params.fullScreen,
    currentPlanQ.isLoading,
    currentTasks,
    isRunning,
    sessionType,
    setSelectedTaskId,
    selectTaskForFocus,
    setSessionType,
    startTimer,
    setScheduledNotifId,
    setFullScreen,
    setHasAutoOpened,
    router,
  ]);

  // Auto-open Ocean Swiss Takeover 3 seconds after starting focus (once per session)
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    if (isRunning && !isPaused && !hasAutoOpened && !isFullScreen) {
      timeout = setTimeout(() => {
        setFullScreen(true);
        setHasAutoOpened(true);
      }, 3000);
    }
    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isRunning, isPaused, hasAutoOpened, isFullScreen, setFullScreen, setHasAutoOpened]);

  // Keep screen active when Full-Screen or running
  const keepAwakeActiveRef = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isFullScreen || (isRunning && !isPaused)) {
      keepAwakeActiveRef.current = true;
      void activateKeepAwakeAsync('pomodoro-keep-awake-tag').catch(() => {});
    } else if (keepAwakeActiveRef.current) {
      keepAwakeActiveRef.current = false;
      void deactivateKeepAwake('pomodoro-keep-awake-tag').catch(() => {});
    }
    return () => {
      if (keepAwakeActiveRef.current) {
        keepAwakeActiveRef.current = false;
        void deactivateKeepAwake('pomodoro-keep-awake-tag').catch(() => {});
      }
    };
  }, [isFullScreen, isRunning, isPaused]);

  const showSafeAlert = useCallback((title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    if (isFocusedRef.current && AppState.currentState === 'active') {
      try {
        Alert.alert(title, message);
      } catch (err) {
        console.warn('[Pomodoro] Safe alert suppressed:', err);
      }
    }
  }, []);

  const completeMutation = useMutation({
    mutationFn: async () => {
      const activeDate = todayIso();
      let targetPlan = currentPlan;
      if (!targetPlan || activeDate !== today) {
        targetPlan = (await getCurrentPlan(activeDate)) as typeof currentPlan;
        if (!targetPlan) {
          try {
            await plannerService.createDailyPlans(activeDate);
            targetPlan = (await getCurrentPlan(activeDate)) as typeof currentPlan;
          } catch {
            // Ignored
          }
        }
      }

      if (!targetPlan) throw new Error('No active plan found for today.');

      const planTasks = Array.isArray(targetPlan.current_tasks) ? targetPlan.current_tasks : [];
      const resolvedTaskId = resolvePomodoroTaskId(sessionType, selectedTaskId, planTasks);

      if (sessionType === 'focus' && !resolvedTaskId) {
        throw new Error("Add at least one task to today's plan before logging a focus session.");
      }

      if (resolvedTaskId && resolvedTaskId !== selectedTaskId) {
        setSelectedTaskId(resolvedTaskId);
      }

      const safeDuration =
        Number.isFinite(durationMinutes) && durationMinutes >= 1 ? durationMinutes : 25;
      const safeTimerSecs = Number.isFinite(timerSeconds) && timerSeconds >= 0 ? timerSeconds : 0;
      const elapsedSeconds = safeDuration * 60 - safeTimerSecs;
      const loggedDuration =
        safeTimerSecs === 0 ? safeDuration : Math.max(1, Math.floor(elapsedSeconds / 60));

      const parsedStart = startedAt ? Date.parse(startedAt) : NaN;
      const pStartedAt = Number.isNaN(parsedStart)
        ? new Date(Date.now() - loggedDuration * 60000).toISOString()
        : new Date(parsedStart).toISOString();
      const pEndedAt = new Date().toISOString();

      const result = await pomodoroService.complete({
        planId: targetPlan.id,
        taskId: resolvedTaskId,
        duration: loggedDuration,
        sessionType,
        startedAt: pStartedAt,
        endedAt: pEndedAt,
      });

      if (sessionType === 'focus' && isChromeSyncEnabled) {
        try {
          await focusLockSyncService.completeFocusLockSession();
        } catch (e) {
          console.error('[Pomodoro] Failed to sync session completion:', e);
        }
      }

      return result;
    },
    onSuccess: async () => {
      const activeDate = todayIso();
      void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(activeDate) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.partnerPlan(activeDate) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
      void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
      void queryClient.invalidateQueries({ queryKey: queryKeys.achievements });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      const mins = Math.max(1, Number(durationMinutes) || 25);
      useGrowthAnimStore.getState().queuePomodoro();
      useGrowthAnimStore.getState().queueXp(2);
      if (user?.id) {
        EventBus.emit({
          type: sessionType === 'focus' ? 'SessionEnded' : 'BreakReminder',
          userId: user.id,
          targetId: `pomo-${Date.now()}`,
          data: {
            taskTitle: activeTask?.title || 'Study Task',
            duration: mins,
            xpEarned: 2,
          },
        });
      }

      if (scheduledNotifId) {
        await cancelLocalNotification(scheduledNotifId);
      }

      resetTimer();

      const typeLabel =
        sessionType === 'focus'
          ? 'Focus session logged!'
          : sessionType === 'short_break'
            ? 'Short break finished!'
            : 'Long break finished!';

      showSafeAlert('Session Complete!', typeLabel);
    },
    onError: (e: Error) => {
      if (scheduledNotifId) {
        void cancelLocalNotification(scheduledNotifId);
      }
      resetTimer();
      showSafeAlert('Session Reset', `Could not log session: ${e.message}`);
    },
  });

  const handleComplete = useCallback(
    async (isAuto = false) => {
      if (completing) return;
      setCompleting(true);
      try {
        if (isAuto) {
          await completeMutation.mutateAsync();
        } else {
          const title = 'Finish Session Early?';
          const msg = 'Log this Pomodoro session now with the elapsed focus time?';
          if (Platform.OS === 'web') {
            if (window.confirm(`${title}\n\n${msg}`)) {
              await completeMutation.mutateAsync();
            }
          } else {
            Alert.alert(title, msg, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Finish & Log', onPress: () => void completeMutation.mutate() },
            ]);
          }
        }
      } finally {
        setCompleting(false);
      }
    },
    [completing, completeMutation],
  );

  const handleCompleteRef = useRef(handleComplete);
  handleCompleteRef.current = handleComplete;

  // Live countdown ticker
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isRunning && !isPaused) {
      tick();
      interval = setInterval(() => {
        tick();
      }, 250);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, isPaused, tick]);

  const completionAttemptedRef = useRef(false);
  useEffect(() => {
    if (!isRunning || timerSeconds > 0) {
      completionAttemptedRef.current = false;
      return;
    }
    if (isRunning && timerSeconds === 0 && !completionAttemptedRef.current) {
      completionAttemptedRef.current = true;
      const timer = setTimeout(() => {
        void handleCompleteRef.current(true);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [timerSeconds, isRunning]);

  const canStart = canStartPomodoroSession(sessionType, activeTask?.id ?? null);

  const handleStart = async () => {
    if (!canStart) {
      const msg = 'Please select a pending task below to set your focus duration first.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Select a Task First', msg);
      }
      return;
    }

    if (user?.id) {
      EventBus.emit({
        type: 'SessionStarted',
        userId: user.id,
        targetId: `start-${Date.now()}`,
        data: { taskTitle: activeTask?.title || 'Study Session' },
      });
    }

    if (sessionType === 'focus' && isChromeSyncEnabled) {
      try {
        await focusLockSyncService.startFocusLockSession(
          durationMinutes,
          blockedCategories,
          strictMode,
          customDomains,
        );
      } catch (err: any) {
        showSafeAlert(
          'Focus Sync Failed',
          `Could not sync session to desktop browser: ${err.message}`,
        );
        return;
      }
    }

    startTimer();

    const notifId = await scheduleLocalFinishNotification(
      activeTask?.title || 'Study Session',
      sessionType,
      timerSeconds,
    );
    setScheduledNotifId(notifId);
  };

  const handlePause = async () => {
    pauseTimer();
    if (scheduledNotifId) {
      await cancelLocalNotification(scheduledNotifId);
      setScheduledNotifId(null);
    }
  };

  const handleResume = async () => {
    resumeTimer();
    const notifId = await scheduleLocalFinishNotification(
      activeTask?.title || 'Study Session',
      sessionType,
      timerSeconds,
    );
    setScheduledNotifId(notifId);
  };

  const handleReset = async () => {
    if (sessionType === 'focus' && isChromeSyncEnabled && strictMode && isRunning) {
      showSafeAlert(
        'Strict Mode Active',
        'Strict Mode is active: you cannot cancel this focus session until the timer finishes.',
      );
      return;
    }

    const performReset = async () => {
      if (scheduledNotifId) {
        await cancelLocalNotification(scheduledNotifId);
      }
      if (sessionType === 'focus' && isChromeSyncEnabled) {
        try {
          await focusLockSyncService.cancelFocusLockSession();
        } catch (e) {
          console.error('[Pomodoro] Failed to cancel focus lock sync:', e);
        }
      }
      resetTimer();
    };

    if (!isRunning) {
      void performReset();
      return;
    }

    if (Platform.OS === 'web') {
      if (window.confirm('Discard the active Pomodoro timer session?')) {
        void performReset();
      }
    } else {
      Alert.alert('Reset Timer?', 'Discard the active Pomodoro timer session?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => void performReset() },
      ]);
    }
  };

  const formatTime = (seconds: number) => {
    const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const hrs = Math.floor(safeSeconds / 3600);
    const mins = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  };

  if (currentPlanQ.isLoading) {
    return (
      <Screen centered>
        <Loading message="Loading today's study plan..." />
      </Screen>
    );
  }

  if (currentPlanQ.error) {
    return (
      <Screen centered>
        <ErrorState
          error={(currentPlanQ.error as Error).message}
          onRetry={() => void currentPlanQ.refetch()}
        />
      </Screen>
    );
  }

  if (!currentPlan) {
    return (
      <Screen>
        <View style={{ gap: spacing[16], paddingBottom: 120 }}>
          <HeaderTitleCard
            title="Pomodoro Focus Engine"
            subtitle="Select a task from today's plan to focus."
          />
          <EmptyState
            icon={<Timer size={28} color="#086288" />}
            title="No active plan started"
            description="Start today's plan on the Plan tab before using the Pomodoro timer."
            action={
              <Button variant="primary" size="lg" onPress={() => router.push('/(app)/accountability')}>
                Go to Plan Tab
              </Button>
            }
          />
        </View>
      </Screen>
    );
  }

  if (currentTasks.length === 0) {
    return (
      <Screen>
        <View style={{ gap: spacing[16], paddingBottom: 120 }}>
          <HeaderTitleCard
            title="Pomodoro Focus Engine"
            subtitle="Select a task from today's plan to focus."
          />
          <EmptyState
            icon={<CheckSquare size={28} color="#086288" />}
            title="No tasks in today's plan"
            description="Add tasks on the Plan tab first so you have a task to select for your focus session."
            action={
              <Button variant="primary" size="lg" onPress={() => router.push('/(app)/accountability')}>
                Go to Plan Tab
              </Button>
            }
          />
        </View>
      </Screen>
    );
  }

  const totalDurationSecs = Math.max(1, (Number(durationMinutes) || 25) * 60);
  const safeTimerSecs = Math.max(0, Number(timerSeconds) || 0);
  const progressPct = isNaN(totalDurationSecs)
    ? 0
    : Math.min(100, Math.max(0, Math.round(((totalDurationSecs - safeTimerSecs) / totalDurationSecs) * 100)));

  const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0),
    0,
  );
  const taskDecidedMins = activeTask ? getTaskPomodoroMinutes(activeTask) : null;
  const durationOptions = Array.from(
    new Set(
      taskDecidedMins && !BASE_DURATION_OPTIONS.includes(taskDecidedMins)
        ? [taskDecidedMins, ...BASE_DURATION_OPTIONS]
        : BASE_DURATION_OPTIONS,
    ),
  ).sort((a, b) => a - b);

  const ringSize = 236;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  const sessionIndexLabel =
    sessionType === 'focus'
      ? '01 // FOCUS BLOCK'
      : sessionType === 'short_break'
        ? '02 // SHORT BREAK'
        : '03 // LONG BREAK';
  const statusText = !isRunning
    ? 'STANDBY'
    : isPaused
      ? 'PAUSED'
      : sessionType === 'focus'
        ? 'LIVE FOCUS'
        : 'REST ACTIVE';
  const swissDotColor =
    !isRunning || isPaused ? '#9CC3D9' : sessionType === 'focus' ? '#F97316' : '#34D399';

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[16], paddingBottom: 140 }}>
          {/* Header + Fullscreen Minimalist Takeover Toggle */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <HeaderTitleCard
              style={{ flex: 1, minWidth: 0 }}
              title="Pomodoro Focus Engine"
              subtitle="Select a task to decide duration, then lock in."
            />
            <Pressable
              onPress={() => {
                setHasAutoOpened(true);
                setFullScreen(true);
              }}
              accessibilityLabel="Fullscreen Minimalist Ocean Mode"
              style={styles.expandHeaderBtn}
            >
              <Maximize2 size={18} color="#063B54" strokeWidth={2.2} />
            </Pressable>
          </View>

          {/* Background Running Banner */}
          {isRunning && !isFullScreen ? (
            <Pressable onPress={() => setFullScreen(true)} style={styles.runningBanner}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View
                  style={[
                    styles.livePulseDot,
                    { backgroundColor: isPaused ? '#F59E0B' : '#34D399' },
                  ]}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
                    {`Timer Running (${formatTime(timerSeconds)})${activeTask ? ` • ${activeTask.title}` : ''}`}
                  </Text>
                  <Text style={{ color: '#FFB98A', fontSize: 11, fontWeight: '600' }}>
                    Tap to open Ocean Minimalist Takeover
                  </Text>
                </View>
              </View>
              <Maximize2 size={16} color="#FFEFC4" strokeWidth={2.3} />
            </Pressable>
          ) : null}

          {/* Main Focus Stage Card */}
          <Card>
            <View style={{ alignItems: 'center', gap: 18 }}>
              {/* Mode Selector Tabs (Recessed Warm Well) */}
              <View style={styles.modeTray}>
                {(
                  [
                    { type: 'focus', label: 'Focus', Icon: Timer },
                    { type: 'short_break', label: 'Short (5m)', Icon: Coffee },
                    { type: 'long_break', label: 'Long (15m)', Icon: Sun },
                  ] as const
                ).map(({ type, label, Icon }) => {
                  const active = sessionType === type;
                  return (
                    <Pressable
                      key={type}
                      disabled={isRunning}
                      onPress={() => setSessionType(type, activeTask)}
                      style={[
                        styles.modePill,
                        active && styles.modePillActive,
                        isRunning && { opacity: 0.5 },
                      ]}
                    >
                      <Icon
                        size={14}
                        color={active ? '#064B68' : '#2E5E76'}
                        strokeWidth={2.3}
                      />
                      <Text style={[styles.modeText, active && styles.modeTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Selected Task Status Capsule */}
              <View style={{ width: '100%', alignItems: 'center' }}>
                {sessionType === 'focus' ? (
                  activeTask ? (
                    <View style={styles.selectedTaskBanner}>
                      <CheckSquare size={15} color="#086288" strokeWidth={2.3} />
                      <Text style={styles.selectedTaskLabel} numberOfLines={1}>
                        {`Focusing: "${activeTask.title}"`}
                      </Text>
                      <View style={styles.taskMinsPill}>
                        <Text style={styles.taskMinsText}>{`${durationMinutes}m`}</Text>
                      </View>
                      {!isRunning ? (
                        <Pressable onPress={() => selectTaskForFocus(null)}>
                          <Text style={{ color: '#5D8296', fontWeight: '800', fontSize: 13 }}>✕</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : (
                    <View style={styles.selectPromptBanner}>
                      <Clock size={14} color="#9F5B0D" strokeWidth={2.3} />
                      <Text style={styles.selectPromptText}>
                        Select a pending task below to unlock Start
                      </Text>
                    </View>
                  )
                ) : (
                  <View style={styles.selectedTaskBanner}>
                    <Coffee size={15} color="#187958" strokeWidth={2.3} />
                    <Text style={[styles.selectedTaskLabel, { color: '#187958' }]}>
                      Take a breather before your next focus block
                    </Text>
                  </View>
                )}
              </View>

              {/* Circular SVG Timer Ring */}
              <View style={{ width: ringSize, height: ringSize, alignItems: 'center', justifyContent: 'center' }}>
                <Svg
                  width={ringSize}
                  height={ringSize}
                  style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
                >
                  <Circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    stroke="#F2DFAC"
                    strokeWidth={ringStroke}
                    fill="none"
                  />
                  <Circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    stroke={sessionType === 'focus' ? '#086288' : '#187958'}
                    strokeWidth={ringStroke}
                    strokeDasharray={`${ringCircumference} ${ringCircumference}`}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>

                <View style={{ alignItems: 'center', paddingHorizontal: 14 }}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      fontSize: 44,
                      fontWeight: '800',
                      color: '#063B54',
                      fontFamily: Platform.OS === 'web' ? 'monospace' : 'monospace',
                      fontVariant: ['tabular-nums'],
                      letterSpacing: -1,
                    }}
                  >
                    {formatTime(timerSeconds)}
                  </Text>
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 11,
                      fontWeight: '800',
                      letterSpacing: 1.4,
                      color: sessionType === 'focus' ? '#064B68' : '#187958',
                      textTransform: 'uppercase',
                    }}
                  >
                    {isPaused
                      ? 'Timer Paused'
                      : sessionType === 'focus'
                        ? 'Deep Focus'
                        : sessionType === 'short_break'
                          ? 'Short Break'
                          : 'Long Break'}
                  </Text>
                </View>
              </View>

              {/* Primary Controls (Aligned Single Row + Optional Finish Early Dock) */}
              <View style={{ width: '100%', alignItems: 'center', gap: 10 }}>
                <View style={styles.primaryControlsRow}>
                  <Pressable onPress={() => void handleReset()} style={styles.circleCtrlBtn}>
                    <RotateCcw size={17} color="#063B54" strokeWidth={2.2} />
                  </Pressable>

                  {!isRunning ? (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={!canStart}
                      onPress={() => void handleStart()}
                      style={{ flexShrink: 1 }}
                      icon={<Play size={15} color="#FFEFC4" fill="#FFEFC4" />}
                    >
                      {sessionType === 'focus'
                        ? canStart
                          ? 'Start Focusing'
                          : 'Select Task First'
                        : 'Start Break'}
                    </Button>
                  ) : isPaused ? (
                    <Button
                      variant="primary"
                      size="md"
                      onPress={() => void handleResume()}
                      icon={<Play size={15} color="#FFEFC4" fill="#FFEFC4" />}
                    >
                      Resume
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      onPress={() => void handlePause()}
                      icon={<Pause size={15} color="#FFEFC4" fill="#FFEFC4" />}
                    >
                      Pause
                    </Button>
                  )}

                  <Pressable onPress={() => setSoundEnabled((v) => !v)} style={styles.circleCtrlBtn}>
                    {soundEnabled ? (
                      <Volume2 size={17} color="#4D8DBA" strokeWidth={2.2} />
                    ) : (
                      <VolumeX size={17} color="#5D8296" strokeWidth={2.2} />
                    )}
                  </Pressable>
                </View>

                {isRunning ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={completing}
                    onPress={() => void handleComplete(false)}
                    style={{ borderRadius: 999 }}
                    icon={<Flag size={13} color="#063B54" />}
                  >
                    Finish Early
                  </Button>
                ) : null}
              </View>

              {/* Session Duration Selector */}
              <View style={styles.durationSection}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} color="#086288" strokeWidth={2.3} />
                    <Text style={styles.microLabel}>SESSION DURATION</Text>
                  </View>
                  {sessionType === 'focus' && activeTask ? (
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#064B68' }}>
                      {`Auto-set: ${taskDecidedMins}m`}
                    </Text>
                  ) : null}
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {durationOptions.map((mins) => {
                    const isSel = durationMinutes === mins;
                    return (
                      <Pressable
                        key={mins}
                        disabled={isRunning}
                        onPress={() => setDurationMinutes(mins)}
                        style={[
                          styles.durationChip,
                          isSel && styles.durationChipActive,
                          isRunning && { opacity: 0.5 },
                        ]}
                      >
                        <Text style={[styles.durationChipText, isSel && styles.durationChipTextActive]}>
                          {`${mins}m`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Footer Hours Summary */}
              <View style={styles.stageFooter}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Clock size={14} color="#086288" strokeWidth={2.2} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#2E5E76' }}>
                    Hours Focused Today:{' '}
                    <Text style={{ fontWeight: '800', color: '#063B54' }}>
                      {formatHoursLabel(totalTodayMinutes)}
                    </Text>
                  </Text>
                </View>
              </View>
            </View>
          </Card>

          {/* Today's Focus Tasks Section Card */}
          <Card>
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 }}>
                  <View style={styles.sectionBar} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <CheckSquare size={16} color="#086288" strokeWidth={2.3} />
                      <Text style={styles.cardHeading}>Today&apos;s Focus Tasks</Text>
                    </View>
                    <Text style={{ fontSize: 12, color: '#2E5E76', marginTop: 2 }}>
                      Select a task to set duration and unlock Start.
                    </Text>
                  </View>
                </View>

                <Pressable onPress={() => router.push('/(app)/accountability')}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#064B68' }}>
                    Edit Plan →
                  </Text>
                </Pressable>
              </View>

              {currentPlan.status === 'submitted' ? (
                <EmptyState
                  title="Day Submitted"
                  description="You have already submitted today's plan to your partner for verification."
                />
              ) : (
                <View style={{ gap: 10 }}>
                  {currentTasks.map((task) => {
                    const isCompleted = task.status === 'completed';
                    const isSelected = activeTask?.id === task.id;
                    const estMins = Math.max(1, Number(task.estimated_minutes) || 25);
                    const compMins = Math.max(0, Number(task.completed_minutes) || 0);
                    const remainingMins = Math.max(0, estMins - compMins);
                    const overtimeMins = compMins > estMins ? compMins - estMins : 0;
                    const taskProgressPct = isNaN(compMins / estMins)
                      ? 0
                      : Math.min(100, Math.max(0, Math.round((compMins / estMins) * 100)));
                    const decidedMins = getTaskPomodoroMinutes(task);

                    let stateLabel = 'Not Started';
                    let badgeBg = '#FFEFC4';
                    let badgeText = '#2E5E76';
                    if (isCompleted) {
                      stateLabel = 'Completed';
                      badgeBg = '#DAF3E9';
                      badgeText = '#187958';
                    } else if (overtimeMins > 0) {
                      stateLabel = `Overtime (+${overtimeMins}m)`;
                      badgeBg = '#FDECD4';
                      badgeText = '#9F5B0D';
                    } else if (compMins > 0) {
                      stateLabel = 'In Progress';
                      badgeBg = '#FFE4CE';
                      badgeText = '#B84208';
                    }

                    const disabled = isCompleted || (isRunning && sessionType === 'focus');

                    return (
                      <Pressable
                        key={task.id}
                        disabled={disabled}
                        onPress={() => selectTaskForFocus(isSelected ? null : task)}
                        style={[
                          styles.taskRow,
                          isSelected ? styles.taskRowSelected : styles.taskRowIdle,
                          isCompleted && { opacity: 0.65 },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
                            <View
                              style={[
                                styles.radioDot,
                                isSelected
                                  ? { borderColor: '#086288', backgroundColor: '#086288' }
                                  : isCompleted
                                    ? { borderColor: '#187958', backgroundColor: '#187958' }
                                    : { borderColor: '#4D8DBA' },
                              ]}
                            >
                              {isSelected || isCompleted ? (
                                <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '800' }}>✓</Text>
                              ) : null}
                            </View>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.taskTitle,
                                isCompleted && { textDecorationLine: 'line-through', color: '#2E5E76' },
                              ]}
                            >
                              {task.title}
                            </Text>
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {isSelected ? (
                              <View style={styles.selectedPill}>
                                <Text style={styles.selectedPillText}>{`${decidedMins}m`}</Text>
                              </View>
                            ) : null}
                            <View style={[styles.stateBadge, { backgroundColor: badgeBg }]}>
                              <Text style={[styles.stateBadgeText, { color: badgeText }]}>
                                {stateLabel}
                              </Text>
                            </View>
                          </View>
                        </View>

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            <Timer size={12} color="#086288" strokeWidth={2.2} />
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#2E5E76' }}>
                              {formatHoursRatio(compMins, estMins)}
                            </Text>
                          </View>
                          {overtimeMins > 0 ? (
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#9F5B0D' }}>
                              {`+${formatHoursLabel(overtimeMins)} Overtime`}
                            </Text>
                          ) : !isCompleted && remainingMins > 0 ? (
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#2E5E76' }}>
                              {`${formatHoursLabel(remainingMins)} left`}
                            </Text>
                          ) : (
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#187958' }}>
                              Goal Met
                            </Text>
                          )}
                        </View>

                        <View style={styles.taskProgressTrack}>
                          <View
                            style={{
                              width: `${taskProgressPct}%`,
                              height: '100%',
                              borderRadius: 99,
                              backgroundColor: isCompleted
                                ? '#187958'
                                : overtimeMins > 0
                                  ? '#9F5B0D'
                                  : '#086288',
                            }}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </Card>
        </View>
      </ScrollView>

      {/* ──────────────────────────────────────────────────────────────────── */}
      {/* MINIMALIST SWISS EDITORIAL FULL-SCREEN TAKEOVER — OCEAN THEME EDITION */}
      {/* ──────────────────────────────────────────────────────────────────── */}
      <Modal
        visible={isFullScreen}
        animationType="slide"
        transparent={false}
        statusBarTranslucent
        onRequestClose={() => setFullScreen(false)}
      >
        <View style={styles.swissOceanContainer}>
          {/* Top Editorial Rule Bar */}
          <View style={styles.swissOceanHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={[styles.livePulseDot, { backgroundColor: swissDotColor }]} />
              <Text style={styles.swissOceanHeaderLabel} numberOfLines={1}>
                {`${sessionIndexLabel} — ${statusText}`}
              </Text>
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable
                onPress={() => setSoundEnabled((v) => !v)}
                style={styles.swissHeaderBtn}
                accessibilityLabel={soundEnabled ? 'Mute Chime' : 'Enable Chime'}
              >
                {soundEnabled ? (
                  <Volume2 size={14} color="#FFEFC4" strokeWidth={2.1} />
                ) : (
                  <VolumeX size={14} color="#9CC3D9" strokeWidth={2.1} />
                )}
              </Pressable>

              <Pressable onPress={() => setFullScreen(false)} style={styles.swissExitBtn}>
                <Minimize2 size={13} color="#FFEFC4" strokeWidth={2.2} />
                <Text style={styles.swissExitText}>EXIT</Text>
              </Pressable>
            </View>
          </View>

          {/* Compact Hairline Mode Strip */}
          <View style={styles.swissModeStrip}>
            {(
              [
                { type: 'focus', label: 'FOCUS' },
                { type: 'short_break', label: 'SHORT 5M' },
                { type: 'long_break', label: 'LONG 15M' },
              ] as const
            ).map((mode) => {
              const active = sessionType === mode.type;
              return (
                <Pressable
                  key={mode.type}
                  disabled={isRunning}
                  onPress={() => setSessionType(mode.type, activeTask)}
                  style={[
                    styles.swissModeCell,
                    active && styles.swissModeCellActive,
                    isRunning && { opacity: 0.5 },
                  ]}
                >
                  <Text style={[styles.swissModeLabel, active && styles.swissModeLabelActive]}>
                    {mode.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Main Architectural Grid Center */}
          <View style={styles.swissCenterGrid}>
            {/* Task & Spec Hairline Strip */}
            <View style={styles.swissSpecStrip}>
              <Text style={styles.swissSpecEyebrow}>
                {sessionType === 'focus' ? 'ASSIGNED SPECIFICATION // TASK' : 'RECOVERY INTERVAL'}
              </Text>
              <Text style={styles.swissSpecTitle} numberOfLines={2}>
                {sessionType === 'focus'
                  ? activeTask?.title || 'Select a pending task to lock focus'
                  : sessionType === 'short_break'
                    ? 'Short recovery pause (5 minutes)'
                    : 'Extended recharge interval (15 minutes)'}
              </Text>
              <Text style={styles.swissSpecMeta}>
                {`TARGET // ${durationMinutes} MIN   •   ${progressPct}% ELAPSED`}
              </Text>
            </View>

            {/* Monumental Tabular Countdown */}
            <View style={{ paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  styles.swissCountdown,
                  isPaused && { color: 'rgba(255, 246, 220, 0.52)' },
                ]}
              >
                {formatTime(timerSeconds)}
              </Text>
            </View>

            {/* Full-Width Architectural 2px Hairline Track */}
            <View style={{ gap: 8 }}>
              <View style={styles.swissTrack}>
                <View style={[styles.swissTrackFill, { width: `${progressPct}%` }]} />
                <View
                  style={[
                    styles.swissTrackDot,
                    {
                      left: `${Math.min(99, Math.max(0, progressPct))}%`,
                      backgroundColor: swissDotColor,
                    },
                  ]}
                />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.swissScaleText}>00:00</Text>
                <Text style={styles.swissScaleText}>
                  {isRunning ? (isPaused ? 'HOLD // PAUSED' : 'CLOCK ACTIVE') : 'READY TO ENGAGE'}
                </Text>
                <Text style={styles.swissScaleText}>
                  {`${String(durationMinutes).padStart(2, '0')}:00`}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom Precision Control Dock (#064D6B Deep Ocean Anchor) */}
          <View style={styles.swissDock}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {!isRunning ? (
                <Pressable
                  disabled={!canStart}
                  onPress={() => void handleStart()}
                  style={[styles.swissPrimaryBtn, !canStart && { opacity: 0.45 }]}
                >
                  <Play size={15} color="#063B54" fill="#063B54" />
                  <Text style={styles.swissPrimaryText}>
                    {sessionType === 'focus'
                      ? canStart
                        ? 'START SESSION'
                        : 'SELECT TASK'
                      : 'START BREAK'}
                  </Text>
                </Pressable>
              ) : isPaused ? (
                <Pressable onPress={() => void handleResume()} style={styles.swissPrimaryBtn}>
                  <Play size={15} color="#063B54" fill="#063B54" />
                  <Text style={styles.swissPrimaryText}>RESUME</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => void handlePause()} style={styles.swissPrimaryBtn}>
                  <Pause size={15} color="#063B54" fill="#063B54" />
                  <Text style={styles.swissPrimaryText}>PAUSE</Text>
                </Pressable>
              )}

              {isRunning ? (
                <Pressable
                  disabled={completing}
                  onPress={() => void handleComplete(false)}
                  style={styles.swissSecondaryBtn}
                >
                  <Flag size={14} color="#FFEFC4" />
                  <Text style={styles.swissSecondaryText}>FINISH</Text>
                </Pressable>
              ) : null}

              <Pressable onPress={() => void handleReset()} style={styles.swissSecondaryBtn}>
                <RotateCcw size={14} color="#FFEFC4" />
                <Text style={styles.swissSecondaryText}>RESET</Text>
              </Pressable>
            </View>

            <View style={styles.swissDockMeta}>
              <Text style={styles.swissDockMetaText}>
                {`TODAY: ${formatHoursLabel(totalTodayMinutes)}`}
              </Text>
              <Pressable onPress={() => setFullScreen(false)}>
                <Text style={[styles.swissDockMetaText, { textDecorationLine: 'underline' }]}>
                  RUN IN BACKGROUND
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

export default function PomodoroScreen() {
  return (
    <ErrorBoundary>
      <PomodoroScreenContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  expandHeaderBtn: {
    ...neuRaisedSmStyle,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runningBanner: {
    ...neuCanvasTrayStyle,
    backgroundColor: '#064B68',
    borderRadius: 16,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  livePulseDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  modeTray: {
    ...neuRecessedStyle,
    borderRadius: 16,
    flexDirection: 'row',
    width: '100%',
    padding: 4,
    gap: 4,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  modePillActive: {
    ...neuRaisedSmStyle,
    borderRadius: 12,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2E5E76',
  },
  modeTextActive: {
    color: '#064B68',
  },
  selectedTaskBanner: {
    ...neuWellStyle,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    paddingVertical: 8,
    maxWidth: '100%',
  },
  selectedTaskLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#064B68',
    flexShrink: 1,
  },
  taskMinsPill: {
    backgroundColor: '#FFE4CE',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  taskMinsText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B84208',
    fontVariant: ['tabular-nums'],
  },
  selectPromptBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: '#FDECD4',
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.12)',
  },
  selectPromptText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9F5B0D',
  },
  primaryControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  circleCtrlBtn: {
    ...neuRaisedSmStyle,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationSection: {
    width: '100%',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
    gap: 10,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#2E5E76',
    textTransform: 'uppercase',
  },
  durationChip: {
    ...neuRaisedSmStyle,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  durationChipActive: {
    backgroundColor: '#086288',
    borderColor: '#086288',
  },
  durationChipText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
  durationChipTextActive: {
    color: '#FFEFC4',
  },
  stageFooter: {
    width: '100%',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6, 59, 84, 0.10)',
    alignItems: 'center',
  },
  sectionBar: {
    width: 3,
    height: 16,
    borderRadius: 99,
    backgroundColor: '#086288',
    marginTop: 2,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#063B54',
  },
  taskRow: {
    padding: 14,
    gap: 9,
  },
  taskRowIdle: {
    ...neuRaisedSmStyle,
    borderRadius: 16,
  },
  taskRowSelected: {
    ...neuWellStyle,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#086288',
  },
  radioDot: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#063B54',
    flex: 1,
  },
  selectedPill: {
    backgroundColor: '#086288',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  selectedPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFEFC4',
    fontVariant: ['tabular-nums'],
  },
  stateBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  stateBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  taskProgressTrack: {
    ...neuRecessedStyle,
    width: '100%',
    height: 7,
    overflow: 'hidden',
  },

  /* Minimalist Swiss Editorial Full-Screen Takeover in Coastal Ocean Theme */
  swissOceanContainer: {
    flex: 1,
    backgroundColor: '#086288',
    paddingTop: Platform.OS === 'ios' ? 54 : 38,
    justifyContent: 'space-between',
  },
  swissOceanHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 239, 196, 0.24)',
    gap: 10,
  },
  swissOceanHeaderLabel: {
    color: '#FFEFC4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  swissHeaderBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255, 239, 196, 0.35)',
    borderRadius: 0,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swissExitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#FFEFC4',
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  swissExitText: {
    color: '#FFEFC4',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  swissModeStrip: {
    flexDirection: 'row',
    marginHorizontal: 22,
    marginTop: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 239, 196, 0.26)',
  },
  swissModeCell: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 239, 196, 0.20)',
  },
  swissModeCellActive: {
    backgroundColor: '#FFF6DC',
  },
  swissModeLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: 'rgba(255, 239, 196, 0.78)',
  },
  swissModeLabelActive: {
    color: '#063B54',
  },
  swissCenterGrid: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 24,
  },
  swissSpecStrip: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 239, 196, 0.24)',
    paddingVertical: 14,
    gap: 6,
  },
  swissSpecEyebrow: {
    color: '#FFB98A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  swissSpecTitle: {
    color: '#FFF6DC',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  swissSpecMeta: {
    color: 'rgba(255, 239, 196, 0.80)',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  swissCountdown: {
    fontSize: 82,
    fontWeight: '800',
    color: '#FFF6DC',
    fontFamily: 'monospace',
    fontVariant: ['tabular-nums'],
    letterSpacing: -3,
    textAlign: 'center',
  },
  swissTrack: {
    width: '100%',
    height: 2,
    backgroundColor: 'rgba(255, 239, 196, 0.24)',
    position: 'relative',
    justifyContent: 'center',
  },
  swissTrackFill: {
    height: '100%',
    backgroundColor: '#FFEFC4',
  },
  swissTrackDot: {
    position: 'absolute',
    top: -4,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  swissScaleText: {
    color: '#FFB98A',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontVariant: ['tabular-nums'],
  },
  swissDock: {
    backgroundColor: '#064D6B',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 239, 196, 0.24)',
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    gap: 14,
  },
  swissPrimaryBtn: {
    flex: 1.3,
    height: 48,
    backgroundColor: '#FFF6DC',
    borderRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  swissPrimaryText: {
    color: '#063B54',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  swissSecondaryBtn: {
    flex: 1,
    height: 48,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255, 239, 196, 0.45)',
    borderRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  swissSecondaryText: {
    color: '#FFEFC4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  swissDockMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  swissDockMetaText: {
    color: 'rgba(255, 239, 196, 0.78)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    fontVariant: ['tabular-nums'],
  },
});
