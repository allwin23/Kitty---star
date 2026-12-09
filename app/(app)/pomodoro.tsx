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
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  Clock,
  Coffee,
  Flame,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Target,
  Timer,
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
  type PomodoroSessionType,
} from '@/stores';
import { focusLockSyncService } from '@/lib/focus-lock-sync';
import { useGrowthAnimStore } from '@/stores/growth-anim-store';
import { EventBus } from '@/features/notifications/event-bus';
import { palette, radius, spacing } from '@/theme';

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
  } catch (err) {
    // Ignored
  }
};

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
    const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return () => clearInterval(interval);
  }, [checkMidnightRefresh]);

  // Load today's live plan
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
      const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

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

  // Get store values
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

  // Active task object
  const activeTask = currentTasks.find((t) => t.id === selectedTaskId);

  // Auto-select first active pending task if none selected, or reset if completed/removed
  useEffect(() => {
    if (currentPlan && currentTasks.length > 0) {
      const activePending = currentTasks.find((t) => t.status !== 'completed');
      if (selectedTaskId) {
        const task = currentTasks.find((t) => t.id === selectedTaskId);
        if (!task || task.status === 'completed') {
          selectTaskForFocus(activePending ?? null);
        }
      } else if (activePending) {
        selectTaskForFocus(activePending);
      }
    } else if (currentPlan && currentTasks.length === 0 && selectedTaskId && !isRunning) {
      selectTaskForFocus(null);
    }
  }, [currentTasks, selectedTaskId, selectTaskForFocus, currentPlan, isRunning]);

  // Keep Android home-screen To-Do widget synced with today's tasks
  useEffect(() => {
    if (!currentPlan) return;
    void syncTodoWidgetTasks(currentTasks, today);
  }, [currentPlan, currentTasks, today]);

  // Deep-link launch from home-screen To-Do widget: select task, start timer, open Full-Screen immediately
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

  // 3-Second delay timer -> automatically open Full-Screen Running View ONLY ONCE per session
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | null = null;
    if (isRunning && !isPaused && !hasAutoOpened && !isFullScreen) {
      timeout = setTimeout(() => {
        setFullScreen(true);
        setHasAutoOpened(true);
      }, 3000);
    }
    const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [isRunning, isPaused, hasAutoOpened, isFullScreen, setFullScreen, setHasAutoOpened]);

  // User explicit "Run in Background" handler
  const handleRunInBackground = () => {
    setFullScreen(false);
    setHasAutoOpened(true);
  };

  // Keep screen active (prevent screen timeout) when in Full-Screen View
  const keepAwakeActiveRef = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isFullScreen) {
      keepAwakeActiveRef.current = true;
      void activateKeepAwakeAsync('pomodoro-keep-awake-tag').catch(() => {});
    } else if (keepAwakeActiveRef.current) {
      keepAwakeActiveRef.current = false;
      void deactivateKeepAwake('pomodoro-keep-awake-tag').catch(() => {});
    }
    const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return () => {
      if (keepAwakeActiveRef.current) {
        keepAwakeActiveRef.current = false;
        void deactivateKeepAwake('pomodoro-keep-awake-tag').catch(() => {});
      }
    };
  }, [isFullScreen]);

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

  // Complete pomodoro session mutation
  const completeMutation = useMutation({
    mutationFn: async () => {
      const activeDate = todayIso();
      let targetPlan = currentPlan;
      if (!targetPlan || activeDate !== today) {
        // Try fetching active plan directly
        targetPlan = (await getCurrentPlan(activeDate)) as typeof currentPlan;
        if (!targetPlan) {
          // Try auto-creating today's plan if draft exists
          try {
            await plannerService.createDailyPlans(activeDate);
            targetPlan = (await getCurrentPlan(activeDate)) as typeof currentPlan;
          } catch (e) {
            // Ignored, will throw fallback error below
          }
        }
      }

      if (!targetPlan) throw new Error('No active plan found for today.');

      const planTasks = Array.isArray(targetPlan.current_tasks) ? targetPlan.current_tasks : [];
      const resolvedTaskId = resolvePomodoroTaskId(sessionType, selectedTaskId, planTasks);

      if (sessionType === 'focus' && !resolvedTaskId) {
        throw new Error('Add at least one task to today\'s plan before logging a focus session.');
      }

      if (resolvedTaskId && resolvedTaskId !== selectedTaskId) {
        setSelectedTaskId(resolvedTaskId);
      }

      const safeDuration = Number.isFinite(durationMinutes) && durationMinutes >= 1 ? durationMinutes : 25;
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
          console.error('[Pomodoro] Failed to sync session completion to Supabase:', e);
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
          const title = 'Complete session early?';
          const msg = 'Do you want to log this pomodoro now with the current active duration?';
          if (Platform.OS === 'web') {
            if (window.confirm(`${title}\n\n${msg}`)) {
              await completeMutation.mutateAsync();
            }
          } else {
            Alert.alert(title, msg, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Complete', onPress: () => void completeMutation.mutate() },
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

  // Tick timer seconds every second
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (isRunning && !isPaused) {
      interval = setInterval(() => {
        tick();
      }, 1000);
    }
    const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, isPaused, tick]);

  // Auto-complete session when timer runs down to 0 — guarded to fire only once
  const completionAttemptedRef = useRef(false);

  useEffect(() => {
    // Reset the guard whenever timer is no longer at 0 or not running
    if (!isRunning || timerSeconds > 0) {
      completionAttemptedRef.current = false;
      return;
    }

    // Timer hit 0 and is running — attempt completion exactly once
    if (isRunning && timerSeconds === 0 && !completionAttemptedRef.current) {
      completionAttemptedRef.current = true;
      const timer = setTimeout(() => {
        void handleCompleteRef.current(true);
      }, 100);
      const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return () => clearTimeout(timer);
    }
  }, [timerSeconds, isRunning]);

  const handleStart = async () => {
    if (sessionType === 'focus' && (!selectedTaskId || !activeTask)) {
      const msg = 'Please select a task from the list below before starting your focus session.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Select a task', msg);
      }
      return;
    }
    if (user?.id) {
      EventBus.emit({
        type: 'SessionStarted',
        userId: user.id,
        targetId: `start-${Date.now()}`,
        data: {
          taskTitle: activeTask?.title || 'Study Session',
        },
      });
    }
    // Sync focus session to Supabase if enabled
    if (sessionType === 'focus' && isChromeSyncEnabled) {
      try {
        await focusLockSyncService.startFocusLockSession(
          durationMinutes,
          blockedCategories,
          strictMode,
          customDomains,
        );
      } catch (err: any) {
        if (Platform.OS === 'web') {
          window.alert(`Could not sync session to desktop browser: ${err.message}`);
        } else {
          Alert.alert(
            'Focus Sync Failed',
            `Could not sync session to desktop browser: ${err.message}`,
          );
        }
        return; // Aborts the timer start so no false indication occurs!
      }
    }

    startTimer();

    // Schedule local device notification for session completion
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
    if (sessionType === 'focus' && isChromeSyncEnabled && strictMode) {
      const msg =
        'Strict Mode is active: You cannot cancel or discard this focus session until the timer expires.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Strict Mode Active', msg);
      }
      return;
    }

    const title = 'Reset timer?';
    const msg = 'Are you sure you want to discard this timer session?';
    const performReset = async () => {
      if (scheduledNotifId) {
        await cancelLocalNotification(scheduledNotifId);
      }
      if (sessionType === 'focus' && isChromeSyncEnabled) {
        try {
          await focusLockSyncService.cancelFocusLockSession();
        } catch (e) {
          console.error('[Pomodoro] Failed to cancel focus session in Supabase:', e);
        }
      }
      resetTimer();
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${msg}`)) {
        void performReset();
      }
    } else {
      Alert.alert(title, msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => void performReset() },
      ]);
    }
  };

  // Format seconds to MM:SS or HH:MM:SS
  const formatTime = (seconds: number) => {
    const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
    const hrs = Math.floor(safeSeconds / 3600);
    const mins = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;

    const pad = (n: number) => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    }
    return `${pad(mins)}:${pad(secs)}`;
  };

  // Loading and error states
  if (currentPlanQ.isLoading) {
    return (
      <Screen centered>
        <Loading />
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
      <Screen centered>
        <View
          style={{
            gap: spacing[16],
            alignItems: 'center',
            width: '100%',
            paddingHorizontal: spacing[24],
          }}
        >
          <EmptyState
            title="No active plan started"
            description="You must start today's plan on the Plan tab before you can use the Pomodoro timer."
          />
          <Button variant="white" size="lg" onPress={() => router.push('/(app)/accountability')}>
            Go to Plan tab
          </Button>
        </View>
      </Screen>
    );
  }

  if (currentTasks.length === 0) {
    return (
      <Screen centered>
        <View
          style={{
            gap: spacing[16],
            alignItems: 'center',
            width: '100%',
            paddingHorizontal: spacing[24],
          }}
        >
          <EmptyState
            title="No tasks in plan"
            description="Add some tasks on the Plan tab first so you have something to focus on."
          />
          <Button variant="white" size="lg" onPress={() => router.push('/(app)/accountability')}>
            Go to Plan tab
          </Button>
        </View>
      </Screen>
    );
  }

  const totalDurationSecs = Math.max(1, (Number(durationMinutes) || 25) * 60);
  const safeTimerSecs = Math.max(0, Number(timerSeconds) || 0);
  const progressPct = isNaN(totalDurationSecs)
    ? 0
    : Math.min(
        100,
        Math.max(0, Math.round(((totalDurationSecs - safeTimerSecs) / totalDurationSecs) * 100)),
      );

  const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={{ gap: spacing[24], paddingBottom: 120 }}>
          {/* Header & Mode Tabs */}
          <View style={{ gap: spacing[16] }}>
            <HeaderTitleCard
              title="Study Timer"
              subtitle="Stay focused and track your study sessions"
            />

            {/* Background running mini banner */}
            {isRunning && !isFullScreen && (
              <Pressable onPress={() => setFullScreen(true)} style={styles.runningBanner}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View style={styles.livePulseDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>
                      Timer Running in Background ({formatTime(timerSeconds)})
                    </Text>
                    <Text
                      style={{
                        color: 'rgba(255, 255, 255, 0.75)',
                        fontSize: 11,
                        fontWeight: '600',
                      }}
                    >
                      Tap to open full-screen mode & keep screen active
                    </Text>
                  </View>
                </View>
                <Maximize2 size={16} color="#FFFFFF" strokeWidth={2.4} />
              </Pressable>
            )}

            <View style={styles.tabsContainer}>
              {(['focus', 'short_break', 'long_break'] as PomodoroSessionType[]).map((type) => {
                const isActive = sessionType === type;
                const IconComponent =
                  type === 'focus' ? Timer : type === 'short_break' ? Coffee : Sun;

                const labelText =
                  type === 'focus'
                    ? 'Focus'
                    : type === 'short_break'
                      ? 'Short Break'
                      : 'Long Break';

                const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
                  <Pressable
                    key={type}
                    disabled={isRunning}
                    onPress={() => setSessionType(type, activeTask)}
                    style={[
                      styles.tabButton,
                      isActive && styles.activeTabButton,
                      isRunning && { opacity: 0.5 },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <IconComponent
                        size={15}
                        color={isActive ? palette.danger : palette.textSecondary}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '800',
                          color: isActive ? palette.danger : palette.textSecondary,
                        }}
                      >
                        {labelText}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Timer Display Card */}
          <Card>
            <View style={{ alignItems: 'center', gap: spacing[16], paddingVertical: spacing[12] }}>
              <View
                style={{
                  width: '100%',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                  <Target size={15} color={palette.danger} strokeWidth={2.4} />
                  <Text
                    numberOfLines={1}
                    style={{
                      color: palette.textSecondary,
                      fontSize: 13,
                      fontWeight: '700',
                      flex: 1,
                    }}
                  >
                    {sessionType === 'focus'
                      ? activeTask
                        ? activeTask.title
                        : 'Select a task below'
                      : sessionType === 'short_break'
                        ? 'Short Break'
                        : 'Long Break'}
                  </Text>
                </View>
                <View
                  style={{
                    backgroundColor: '#FFEFC4',
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderWidth: 1,
                    borderColor: 'rgba(6, 59, 84, 0.12)',
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#086288' }}>
                    {formatHoursLabel(totalTodayMinutes)} focused
                  </Text>
                </View>
              </View>

              {/* Circular SVG Progress Ring + Huge Timer */}
              <View
                style={{
                  width: ringSize,
                  height: ringSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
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
                    stroke={isRunning && !isPaused ? '#086288' : '#4D8DBA'}
                    strokeWidth={ringStroke}
                    strokeDasharray={`${ringCircumference} ${ringCircumference}`}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    fill="none"
                  />
                </Svg>
                <View style={{ alignItems: 'center', paddingHorizontal: 16 }}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={{
                      fontSize: 44,
                      fontWeight: '800',
                      color: isRunning && !isPaused ? '#086288' : palette.textPrimary,
                      fontFamily: Platform.OS === 'web' ? "'Martian Mono', monospace" : 'monospace',
                      letterSpacing: -1,
                      textAlign: 'center',
                    }}
                  >
                    {formatTime(timerSeconds)}
                  </Text>
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 11,
                      fontWeight: '800',
                      color: '#2E5E76',
                      letterSpacing: 0.6,
                    }}
                  >
                    {durationMinutes}M GOAL • {progressPct}%
                  </Text>
                </View>
              </View>
              {isRunning && sessionType === 'focus' && strictMode && (
                <Text
                  style={{
                    color: palette.danger,
                    fontSize: 12,
                    fontWeight: '700',
                    textAlign: 'center',
                    marginTop: 4,
                  }}
                >
                  🔒 Strict Blocker Mode Active
                </Text>
              )}
            </View>
          </Card>

          {/* Session Controls (Moved outside of the Card!) */}
          <View
            style={{
              flexDirection: 'row',
              gap: spacing[12],
              justifyContent: 'center',
              marginTop: spacing[16],
              marginBottom: spacing[8],
            }}
          >
            {!isRunning ? (
              <Pressable
                disabled={sessionType === 'focus' && !selectedTaskId}
                onPress={handleStart}
                style={({ pressed }) => ({
                  alignSelf: 'center',
                  opacity: sessionType === 'focus' && !selectedTaskId ? 0.5 : pressed ? 0.88 : 1,
                  transform: [
                    { scale: pressed && !(sessionType === 'focus' && !selectedTaskId) ? 0.97 : 1 },
                  ],
                })}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    paddingHorizontal: 36,
                    height: 52,
                    backgroundColor: '#086288',
                    borderRadius: 26,
                    borderWidth: 1,
                    borderColor: 'rgba(255, 239, 196, 0.28)',
                  }}
                >
                  <Play size={18} color="#FFEFC4" fill="#FFEFC4" strokeWidth={2} />
                  <Text style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 16 }}>
                    Start Session
                  </Text>
                </View>
              </Pressable>
            ) : (
              <>
                {isPaused ? (
                  <Pressable
                    onPress={handleResume}
                    style={({ pressed }) => ({
                      flex: 1,
                      opacity: pressed ? 0.88 : 1,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    })}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        width: '100%',
                        height: 44,
                        backgroundColor: '#086288',
                        borderRadius: 22,
                        borderWidth: 1,
                        borderColor: 'rgba(255, 239, 196, 0.28)',
                      }}
                    >
                      <Play size={16} color="#FFEFC4" fill="#FFEFC4" strokeWidth={2} />
                      <Text style={{ color: '#FFEFC4', fontWeight: '800', fontSize: 14 }}>
                        Resume
                      </Text>
                    </View>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={handlePause}
                    style={({ pressed }) => ({
                      flex: 1,
                      opacity: pressed ? 0.88 : 1,
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                    })}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        width: '100%',
                        height: 44,
                        backgroundColor: '#FFF6DC',
                        borderRadius: 22,
                        borderWidth: 1.5,
                        borderColor: 'rgba(8, 98, 136, 0.32)',
                      }}
                    >
                      <Pause size={16} color="#086288" strokeWidth={2.4} />
                      <Text style={{ color: '#086288', fontWeight: '800', fontSize: 14 }}>
                        Pause
                      </Text>
                    </View>
                  </Pressable>
                )}

                <Pressable
                  onPress={handleReset}
                  style={({ pressed }) => ({
                    flex: 1,
                    opacity: pressed ? 0.88 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  })}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      width: '100%',
                      height: 44,
                      backgroundColor: '#B43228',
                      borderRadius: 22,
                      borderWidth: 1,
                      borderColor: 'rgba(255, 255, 255, 0.25)',
                    }}
                  >
                    <RotateCcw size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>Reset</Text>
                  </View>
                </Pressable>
              </>
            )}
          </View>

          {/* Duration Chips Settings */}
          <Card>
            <View style={{ gap: spacing[12] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Clock size={16} color={palette.danger} strokeWidth={2.4} />
                <Text style={styles.sectionHeaderTitle}>SELECT SESSION DURATION</Text>
              </View>

              <View style={{ flexDirection: 'row', gap: spacing[8], flexWrap: 'wrap' }}>
                {[1, 25, 30, 45, 50, 55, 60].map((mins) => {
                  const isSel = durationMinutes === mins;
                  const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
                    <Pressable
                      key={mins}
                      disabled={isRunning}
                      onPress={() => setDurationMinutes(mins)}
                      style={[
                        styles.durationChip,
                        isSel && styles.activeDurationChip,
                        isRunning && { opacity: 0.5 },
                      ]}
                    >
                      <Text
                        style={{
                          fontWeight: '800',
                          color: isSel ? '#FFFFFF' : palette.textPrimary,
                          fontSize: 14,
                        }}
                      >
                        {mins}m
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </Card>

          {/* Glass Card for Today's Focus Tasks Header & Description */}
          <Card>
            <View style={{ gap: spacing[8] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <CheckSquare size={18} color={palette.danger} strokeWidth={2.4} />
                <Text style={styles.sectionHeaderTitle}>TODAY'S FOCUS TASKS</Text>
              </View>
              <Text
                style={{
                  color: palette.textSecondary,
                  fontSize: 13,
                  lineHeight: 18,
                  fontWeight: '500',
                }}
              >
                Select a task to allocate your focus session. Tasks update automatically when study
                time is logged.
              </Text>
            </View>
          </Card>

          {/* Today's Live Task List Items */}
          <View style={{ gap: spacing[12] }}>
            {currentPlan.status === 'submitted' ? (
              <EmptyState
                title="Day Submitted"
                description="You have already submitted today's plan to your partner."
              />
            ) : (
              currentTasks.map((task) => {
                const isCompleted = task.status === 'completed';
                const isSelected = selectedTaskId === task.id;

                const estMins = Math.max(1, Number(task.estimated_minutes) || 1);
                const compMins = Math.max(0, Number(task.completed_minutes) || 0);
                const remainingMins = Math.max(0, estMins - compMins);
                const overtimeMins = compMins > estMins ? compMins - estMins : 0;

                const taskProgressPct = isNaN(compMins / estMins)
                  ? 0
                  : Math.min(100, Math.max(0, Math.round((compMins / estMins) * 100)));

                let stateLabel = 'Not Started';
                let badgeColor: string = palette.textSecondary;
                let badgeBg: string = 'rgba(255, 246, 220, 0.85)';

                if (isCompleted) {
                  stateLabel = 'Completed';
                  badgeColor = '#047857';
                  badgeBg = '#D1FAE5';
                } else if (overtimeMins > 0) {
                  stateLabel = `Overtime (+${overtimeMins}m)`;
                  badgeColor = '#D97706';
                  badgeBg = '#FEF3C7';
                } else if (compMins > 0) {
                  stateLabel = 'In Progress';
                  badgeColor = palette.danger;
                  badgeBg = 'rgba(77, 141, 186, 0.15)';
                }

                const handleSelectTask = () => {
                  if (isCompleted) return;
                  if (isRunning && sessionType === 'focus') return;
                  selectTaskForFocus(isSelected ? null : task);
                };

                const totalTodayMinutes = currentTasks.reduce(
    (sum, t) => sum + (Number(t.completed_minutes) || 0),
    0,
  );
  const ringSize = 216;
  const ringStroke = 12;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressPct / 100);

  return (
                  <Pressable
                    key={task.id}
                    disabled={isCompleted || (isRunning && sessionType === 'focus')}
                    onPress={handleSelectTask}
                    style={[
                      styles.taskCard,
                      isSelected && styles.selectedTaskCard,
                      isCompleted && { opacity: 0.65 },
                    ]}
                  >
                    <View style={{ gap: spacing[8] }}>
                      {/* Title & Badge */}
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <Text
                          style={[
                            styles.taskTitle,
                            isCompleted && {
                              textDecorationLine: 'line-through',
                              color: palette.textSecondary,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {task.title}
                        </Text>

                        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            {stateLabel === 'Completed' ? (
                              <CheckCircle2 size={11} color={badgeColor} strokeWidth={2.4} />
                            ) : overtimeMins > 0 ? (
                              <Flame size={11} color={badgeColor} strokeWidth={2.4} />
                            ) : stateLabel === 'In Progress' ? (
                              <Flame size={11} color={badgeColor} strokeWidth={2.4} />
                            ) : (
                              <Clock size={11} color={badgeColor} strokeWidth={2} />
                            )}
                            <Text style={{ fontSize: 11, fontWeight: '800', color: badgeColor }}>
                              {stateLabel}
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Pomodoro stats details */}
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: 2,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Timer size={14} color={palette.danger} strokeWidth={2.2} />
                          <Text
                            style={{
                              fontSize: 13,
                              color: palette.textSecondary,
                              fontWeight: '600',
                            }}
                          >
                            {formatHoursRatio(compMins, estMins)} ({compMins}/{estMins}m)
                          </Text>
                        </View>

                        {overtimeMins > 0 ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Flame size={13} color="#D97706" strokeWidth={2.4} />
                            <Text style={{ fontSize: 13, color: '#D97706', fontWeight: '800' }}>
                              +{overtimeMins}m Overtime
                            </Text>
                          </View>
                        ) : !isCompleted && remainingMins > 0 ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} color={palette.textSecondary} strokeWidth={2} />
                            <Text
                              style={{
                                fontSize: 13,
                                color: palette.textSecondary,
                                fontWeight: '600',
                              }}
                            >
                              {remainingMins}m remaining
                            </Text>
                          </View>
                        ) : (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <CheckCircle2 size={13} color="#047857" strokeWidth={2.4} />
                            <Text style={{ fontSize: 13, color: '#047857', fontWeight: '800' }}>
                              Goal Met
                            </Text>
                          </View>
                        )}
                      </View>

                      {/* Progress Bar */}
                      <View
                        style={{
                          height: 6,
                          backgroundColor: '#F2DFAC',
                          borderRadius: radius.full,
                          marginTop: 4,
                          overflow: 'hidden',
                        }}
                      >
                        <View
                          style={{
                            width: `${taskProgressPct}%`,
                            height: '100%',
                            backgroundColor: isCompleted
                              ? '#187958'
                              : overtimeMins > 0
                                ? '#9F5B0D'
                                : '#086288',
                            borderRadius: radius.full,
                          }}
                        />
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* ──────────────────────────────────────────────────────────────────────── */}
      {/* CLASSIC SWISS PAPER EDITORIAL FULL-SCREEN TAKEOVER MODAL */}
      {/* ──────────────────────────────────────────────────────────────────────── */}
      <Modal visible={isFullScreen} animationType="slide" transparent={false} statusBarTranslucent>
        <View style={styles.fullScreenContainer}>
          {/* Top Editorial Rule Bar */}
          <View style={styles.fullScreenHeaderRow}>
            <View style={styles.liveLedRow}>
              <View
                style={[
                  styles.livePulseDot,
                  {
                    backgroundColor: !isRunning || isPaused
                      ? '#8A857C'
                      : sessionType === 'focus'
                        ? '#D92B2B'
                        : '#187958',
                  },
                ]}
              />
              <Text style={styles.swissHeaderLabel}>
                {sessionType === 'focus'
                  ? '01 // FOCUS BLOCK'
                  : sessionType === 'short_break'
                    ? '02 // SHORT BREAK'
                    : '03 // LONG BREAK'}
              </Text>
            </View>

            <Pressable onPress={handleRunInBackground} style={styles.runInBackgroundBtnTop}>
              <ArrowLeft size={14} color="#111111" strokeWidth={2.2} />
              <Text style={styles.swissExitLabel}>EXIT</Text>
            </Pressable>
          </View>

          {/* Main Swiss Architectural Grid */}
          <View style={styles.fullScreenCenterContent}>
            <View style={styles.swissSpecStrip}>
              <Text style={styles.swissSpecLabel}>
                {sessionType === 'focus' ? 'ASSIGNED SPECIFICATION // TASK' : 'RECOVERY INTERVAL'}
              </Text>
              <Text style={styles.fullScreenTaskTitle} numberOfLines={2}>
                {sessionType === 'focus'
                  ? activeTask?.title || 'STUDY FOCUS SESSION'
                  : sessionType === 'short_break'
                    ? 'Short recovery pause (5 min)'
                    : 'Extended recharge interval (15 min)'}
              </Text>
              <Text style={styles.swissMetaLine}>
                {`TARGET ${durationMinutes}M  •  ${progressPct}% ELAPSED  •  ${isPaused ? 'PAUSED' : 'LIVE CLOCK'}`}
              </Text>
            </View>

            {/* Monumental Tabular Swiss Countdown */}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.fullScreenClockText, isPaused && { color: '#736F66' }]}
            >
              {formatTime(timerSeconds)}
            </Text>

            {sessionType === 'focus' && strictMode && (
              <Text style={styles.swissStrictTag}>STRICT BLOCKER // ACTIVE</Text>
            )}

            {/* Full-Width 2px Hairline Progress Rule */}
            <View style={styles.swissProgressWrap}>
              <View style={styles.fullScreenProgressBarTrack}>
                <View style={[styles.fullScreenProgressBarFill, { width: `${progressPct}%` }]} />
              </View>
              <View style={styles.swissScaleRow}>
                <Text style={styles.swissScaleLabel}>00:00</Text>
                <Text style={styles.swissScaleLabel}>{isPaused ? 'HOLD // PAUSED' : 'CLOCK ACTIVE'}</Text>
                <Text style={styles.swissScaleLabel}>{`${String(durationMinutes).padStart(2, '0')}:00`}</Text>
              </View>
            </View>
          </View>

          {/* Bottom Precision Control Dock */}
          <View style={styles.fullScreenBottomContainer}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {isPaused ? (
                <Pressable
                  onPress={handleResume}
                  style={[styles.fsMainActionBtn, { backgroundColor: '#111111' }]}
                >
                  <Play size={16} color="#F5F3EE" fill="#F5F3EE" strokeWidth={2} />
                  <Text style={styles.swissPrimaryBtnText}>RESUME</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handlePause}
                  style={[styles.fsMainActionBtn, { backgroundColor: '#111111' }]}
                >
                  <Pause size={16} color="#F5F3EE" strokeWidth={2.2} />
                  <Text style={styles.swissPrimaryBtnText}>PAUSE</Text>
                </Pressable>
              )}

              <Pressable
                onPress={handleReset}
                style={[
                  styles.fsMainActionBtn,
                  {
                    backgroundColor: 'transparent',
                    borderColor: '#111111',
                    borderWidth: 1,
                  },
                ]}
              >
                <RotateCcw size={16} color="#111111" strokeWidth={2} />
                <Text style={styles.swissSecondaryBtnText}>RESET</Text>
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
  sectionHeaderTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: palette.danger,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  tabsContainer: {
    flexDirection: 'row',
    borderRadius: 16,
    backgroundColor: '#064D6B',
    borderColor: 'rgba(255, 239, 196, 0.20)',
    borderWidth: 1,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing[8],
    alignItems: 'center',
    borderRadius: 12,
  },
  activeTabButton: {
    backgroundColor: '#FFF6DC',
    elevation: 3,
  },
  runningBanner: {
    backgroundColor: '#064B68',
    borderWidth: 1,
    borderColor: 'rgba(255, 239, 196, 0.24)',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 6,
  },
  livePulseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#187958',
  },
  durationChip: {
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: 'rgba(6, 59, 84, 0.14)',
    backgroundColor: '#FFEFC4',
    paddingHorizontal: spacing[16],
    paddingVertical: spacing[8],
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeDurationChip: {
    backgroundColor: '#086288',
    borderColor: '#086288',
  },
  taskCard: {
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(6, 59, 84, 0.12)',
    borderWidth: 1,
    borderRadius: 20,
    padding: spacing[16],
    elevation: 3,
  },
  selectedTaskCard: {
    borderColor: '#086288',
    borderWidth: 2,
    backgroundColor: '#FFEFC4',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '800',
    flex: 1,
    marginRight: spacing[8],
    color: palette.textPrimary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  primaryActionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#086288',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(8, 98, 136, 0.35)',
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  destructiveActionBtn: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#B43228',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  /* FULL-SCREEN RUNNING TIMER STYLES (Classic Swiss Paper Editorial) */
  fullScreenContainer: {
    flex: 1,
    backgroundColor: '#F5F3EE',
    paddingTop: Platform.OS === 'ios' ? 56 : 38,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 22,
    justifyContent: 'space-between',
  },
  fullScreenHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#D8D3C8',
    paddingBottom: 14,
  },
  swissHeaderLabel: {
    color: '#111111',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  runInBackgroundBtnTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderColor: '#111111',
    borderWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  swissExitLabel: {
    color: '#111111',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  fullScreenCenterContent: {
    flex: 1,
    justifyContent: 'center',
    gap: 24,
    marginVertical: 12,
  },
  swissSpecStrip: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#D8D3C8',
    paddingVertical: 14,
    gap: 6,
  },
  swissSpecLabel: {
    color: '#6E6A61',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  fullScreenTaskTitle: {
    color: '#111111',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  swissMetaLine: {
    color: '#5E5B54',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  liveLedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullScreenClockText: {
    fontSize: 82,
    fontWeight: '800',
    color: '#111111',
    letterSpacing: -3,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  swissStrictTag: {
    color: '#D92B2B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
    textAlign: 'center',
  },
  swissProgressWrap: {
    width: '100%',
    gap: 8,
  },
  fullScreenProgressBarTrack: {
    width: '100%',
    height: 2,
    backgroundColor: '#D8D3C8',
    overflow: 'hidden',
  },
  fullScreenProgressBarFill: {
    height: '100%',
    backgroundColor: '#111111',
  },
  swissScaleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  swissScaleLabel: {
    color: '#6E6A61',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  fullScreenBottomContainer: {
    borderTopWidth: 1,
    borderTopColor: '#D8D3C8',
    paddingTop: 16,
  },
  fsMainActionBtn: {
    flex: 1,
    height: 50,
    borderRadius: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  swissPrimaryBtnText: {
    color: '#F5F3EE',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 1.6,
  },
  swissSecondaryBtnText: {
    color: '#111111',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 1.6,
  },
});
