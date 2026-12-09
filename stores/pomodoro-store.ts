import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  canStartPomodoroSession,
  getTaskPomodoroMinutes,
  type PomodoroTaskDurationInput,
} from '@/frontend/src/stores/pomodoro-rules';

export { canStartPomodoroSession, getTaskPomodoroMinutes };

export type PomodoroSessionType = 'focus' | 'short_break' | 'long_break';

export const POMODORO_STALE_MS = 2 * 60 * 60 * 1000; // 2 hours
export const POMODORO_MAX_SESSION_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours

export interface PersistedPomodoroSlice {
  durationMinutes: number;
  timerSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  sessionType: PomodoroSessionType;
  selectedTaskId: string | null;
  startedAt: string | null;
  targetEndTime: number | null;
  scheduledNotifId: string | null;
  hasAutoOpened: boolean;
  lastActiveDate: string | null;
}

interface PomodoroState extends PersistedPomodoroSlice {
  isFullScreen: boolean;

  // Actions
  setDurationMinutes: (mins: number) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  selectTaskForFocus: (task: PomodoroTaskDurationInput | null) => void;
  setSessionType: (type: PomodoroSessionType, selectedTask?: PomodoroTaskDurationInput | null) => void;
  startTimer: () => boolean;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  tick: () => void;
  setTimerSeconds: (seconds: number) => void;
  setFullScreen: (full: boolean) => void;
  setHasAutoOpened: (autoOpened: boolean) => void;
  setScheduledNotifId: (id: string | null) => void;
  syncBackgroundTime: () => void;
  checkAndLogExpiredTimer: () => Promise<void>;
}

/** Local calendar date string (YYYY-MM-DD) without external date-fns runtime dependency in store helpers. */
export function getLocalDateString(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDefaultDurationForType(type: PomodoroSessionType): number {
  if (type === 'short_break') return 5;
  if (type === 'long_break') return 15;
  return 25;
}

export function sanitizeDurationMinutes(mins: unknown, fallback = 25): number {
  const n = Number(mins);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(180, Math.round(n));
}

export function sanitizeTimerSeconds(secs: unknown, fallbackSeconds: number): number {
  const n = Number(secs);
  if (!Number.isFinite(n) || n < 0) return fallbackSeconds;
  return Math.floor(n);
}

export function sanitizeSessionType(type: unknown): PomodoroSessionType {
  if (type === 'focus' || type === 'short_break' || type === 'long_break') {
    return type;
  }
  return 'focus';
}

/**
 * Determines whether a persisted Pomodoro session is stale (e.g. left running/paused
 * days ago, corrupted timestamps, or orphaned without targetEndTime).
 */
export function isStalePomodoroSession(
  state: Partial<PersistedPomodoroSlice>,
  nowMs = Date.now(),
): boolean {
  const today = getLocalDateString(nowMs);

  // 1. Validate targetEndTime if present
  if (state.targetEndTime !== null && state.targetEndTime !== undefined) {
    if (!Number.isFinite(state.targetEndTime)) return true;
    if (nowMs - state.targetEndTime > POMODORO_STALE_MS) return true;
  }

  // 2. Validate startedAt if present
  if (state.startedAt !== null && state.startedAt !== undefined) {
    const startedMs = Date.parse(state.startedAt);
    if (Number.isNaN(startedMs)) return true;
    if (nowMs - startedMs > POMODORO_MAX_SESSION_AGE_MS) return true;
    if (state.isPaused && getLocalDateString(startedMs) !== today) return true;
  }

  // 3. Running & unpaused without a valid targetEndTime is orphaned/corrupted unless just started
  if (state.isRunning && !state.isPaused && !state.targetEndTime) {
    if (!state.startedAt) return true;
    const startedMs = Date.parse(state.startedAt);
    if (Number.isNaN(startedMs) || nowMs - startedMs > POMODORO_STALE_MS) return true;
  }

  // 4. Active session with no startedAt & no targetEndTime is invalid
  if (state.isRunning && !state.startedAt && !state.targetEndTime) {
    return true;
  }

  return false;
}

/**
 * Sanitizes and self-heals persisted Pomodoro state on rehydration or date rollover.
 * Purges zombie timers (>2h expired or from days ago), clears cross-day task IDs,
 * and replaces any NaN/corrupted numeric fields with safe defaults.
 */
export function sanitizePersistedPomodoroState(
  rawState: Partial<PersistedPomodoroSlice> | undefined,
  nowMs = Date.now(),
): PersistedPomodoroSlice & { isFullScreen: false } {
  const today = getLocalDateString(nowMs);
  const sessionType = sanitizeSessionType(rawState?.sessionType);
  const durationMinutes = sanitizeDurationMinutes(
    rawState?.durationMinutes,
    getDefaultDurationForType(sessionType),
  );
  const defaultSeconds = durationMinutes * 60;

  if (!rawState || isStalePomodoroSession(rawState, nowMs)) {
    return {
      durationMinutes,
      timerSeconds: defaultSeconds,
      isRunning: false,
      isPaused: false,
      sessionType,
      selectedTaskId: null,
      startedAt: null,
      targetEndTime: null,
      scheduledNotifId: null,
      hasAutoOpened: false,
      lastActiveDate: today,
      isFullScreen: false,
    };
  }

  const isRunning = Boolean(rawState.isRunning);
  const isPaused = isRunning && Boolean(rawState.isPaused);
  const targetEndTime =
    isRunning && !isPaused && typeof rawState.targetEndTime === 'number' && Number.isFinite(rawState.targetEndTime)
      ? rawState.targetEndTime
      : null;

  let timerSeconds = sanitizeTimerSeconds(rawState.timerSeconds, defaultSeconds);
  if (isRunning && !isPaused && targetEndTime !== null) {
    timerSeconds = Math.max(0, Math.ceil((targetEndTime - nowMs) / 1000));
  } else if (!isRunning) {
    // Idle timer should never hold 0 or NaN seconds
    timerSeconds = timerSeconds > 0 ? timerSeconds : defaultSeconds;
  }

  // Clear selectedTaskId from previous calendar days when no active focus session is running
  const prevDate = typeof rawState.lastActiveDate === 'string' ? rawState.lastActiveDate : null;
  const selectedTaskId =
    !isRunning && prevDate && prevDate !== today
      ? null
      : typeof rawState.selectedTaskId === 'string' && rawState.selectedTaskId.length > 0
        ? rawState.selectedTaskId
        : null;

  return {
    durationMinutes,
    timerSeconds,
    isRunning,
    isPaused,
    sessionType,
    selectedTaskId,
    startedAt: typeof rawState.startedAt === 'string' && isRunning ? rawState.startedAt : null,
    targetEndTime,
    scheduledNotifId:
      typeof rawState.scheduledNotifId === 'string' && isRunning ? rawState.scheduledNotifId : null,
    hasAutoOpened: isRunning ? Boolean(rawState.hasAutoOpened) : false,
    lastActiveDate: today,
    isFullScreen: false,
  };
}

/**
 * Validates that a selectedTaskId belongs to the given plan's tasks; if not (e.g., stale
 * task ID from a previous day), falls back to the first pending or first available task.
 */
export function resolvePomodoroTaskId(
  sessionType: PomodoroSessionType,
  selectedTaskId: string | null,
  tasks: { id: string; status?: string }[],
): string | undefined {
  if (sessionType !== 'focus') return undefined;
  if (!Array.isArray(tasks) || tasks.length === 0) return undefined;

  if (selectedTaskId && tasks.some((t) => t.id === selectedTaskId)) {
    return selectedTaskId;
  }

  const firstPending = tasks.find((t) => t.status !== 'completed');
  return firstPending?.id ?? tasks[0]?.id;
}

const getStorage = () => AsyncStorage;

let isLoggingExpiredTimer = false;

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      durationMinutes: 25,
      timerSeconds: 25 * 60,
      isRunning: false,
      isPaused: false,
      sessionType: 'focus',
      selectedTaskId: null,
      startedAt: null,
      targetEndTime: null,
      isFullScreen: false,
      scheduledNotifId: null,
      hasAutoOpened: false,
      lastActiveDate: getLocalDateString(),

      setDurationMinutes: (mins) =>
        set((state) => {
          if (state.isRunning) return {};
          const safeMins = sanitizeDurationMinutes(mins, state.durationMinutes);
          return {
            durationMinutes: safeMins,
            timerSeconds: safeMins * 60,
            lastActiveDate: getLocalDateString(),
          };
        }),

      setSelectedTaskId: (taskId) =>
        set((state) => {
          if (state.isRunning && state.sessionType === 'focus') return {};
          return {
            selectedTaskId: taskId,
            lastActiveDate: getLocalDateString(),
          };
        }),

      selectTaskForFocus: (task) =>
        set((state) => {
          if (state.isRunning && state.sessionType === 'focus') return {};
          if (!task || task.status === 'completed') {
            if (!state.isRunning && state.sessionType === 'focus') {
              return {
                selectedTaskId: null,
                durationMinutes: 25,
                timerSeconds: 25 * 60,
                lastActiveDate: getLocalDateString(),
              };
            }
            return { selectedTaskId: null, lastActiveDate: getLocalDateString() };
          }
          const taskMins = getTaskPomodoroMinutes(task);
          if (state.isRunning) {
            return { selectedTaskId: task.id, lastActiveDate: getLocalDateString() };
          }
          return {
            selectedTaskId: task.id,
            sessionType: 'focus',
            durationMinutes: taskMins,
            timerSeconds: taskMins * 60,
            lastActiveDate: getLocalDateString(),
          };
        }),

      setSessionType: (type, selectedTask) =>
        set((state) => {
          if (state.isRunning) return {};
          const safeType = sanitizeSessionType(type);
          let nextMins = getDefaultDurationForType(safeType);
          if (safeType === 'focus' && selectedTask && selectedTask.status !== 'completed') {
            nextMins = getTaskPomodoroMinutes(selectedTask);
          }

          return {
            sessionType: safeType,
            durationMinutes: nextMins,
            timerSeconds: nextMins * 60,
            lastActiveDate: getLocalDateString(),
          };
        }),

      startTimer: () => {
        const current = get();
        if (current.isRunning) return false;
        if (!canStartPomodoroSession(current.sessionType, current.selectedTaskId)) {
          return false;
        }
        set((state) => {
          if (state.isRunning) return {};
          const safeDuration = sanitizeDurationMinutes(state.durationMinutes);
          const safeSeconds = Math.max(1, sanitizeTimerSeconds(state.timerSeconds, safeDuration * 60));
          const nowMs = Date.now();
          const targetEndTime = nowMs + safeSeconds * 1000;
          return {
            isRunning: true,
            isPaused: false,
            timerSeconds: safeSeconds,
            startedAt: new Date(nowMs).toISOString(),
            targetEndTime,
            hasAutoOpened: false,
            lastActiveDate: getLocalDateString(nowMs),
          };
        });
        return true;
      },

      pauseTimer: () =>
        set((state) => {
          if (!state.isRunning || state.isPaused) return {};
          let remaining = sanitizeTimerSeconds(state.timerSeconds, 0);
          if (state.targetEndTime && Number.isFinite(state.targetEndTime)) {
            remaining = Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000));
          }
          return {
            isPaused: true,
            timerSeconds: remaining,
            targetEndTime: null,
          };
        }),

      resumeTimer: () =>
        set((state) => {
          if (!state.isRunning || !state.isPaused) return {};
          const safeDuration = sanitizeDurationMinutes(state.durationMinutes);
          const safeSeconds = Math.max(1, sanitizeTimerSeconds(state.timerSeconds, safeDuration * 60));
          const nowMs = Date.now();
          const targetEndTime = nowMs + safeSeconds * 1000;
          return {
            isPaused: false,
            timerSeconds: safeSeconds,
            targetEndTime,
            lastActiveDate: getLocalDateString(nowMs),
          };
        }),

      resetTimer: () =>
        set((state) => {
          const safeDuration = sanitizeDurationMinutes(state.durationMinutes);
          return {
            isRunning: false,
            isPaused: false,
            durationMinutes: safeDuration,
            timerSeconds: safeDuration * 60,
            startedAt: null,
            targetEndTime: null,
            isFullScreen: false,
            scheduledNotifId: null,
            hasAutoOpened: false,
            lastActiveDate: getLocalDateString(),
          };
        }),

      tick: () =>
        set((state) => {
          if (!state.isRunning || state.isPaused) return {};

          let remaining = sanitizeTimerSeconds(state.timerSeconds, 1) - 1;
          if (state.targetEndTime && Number.isFinite(state.targetEndTime)) {
            remaining = Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000));
          }

          // Keep targetEndTime intact when remaining reaches 0 so staleness checks
          // still have an anchor timestamp if the OS terminates the app mid-completion.
          return { timerSeconds: Math.max(0, remaining) };
        }),

      setTimerSeconds: (seconds) =>
        set((state) => {
          if (state.isRunning) return {};
          const safeDuration = sanitizeDurationMinutes(state.durationMinutes);
          return { timerSeconds: sanitizeTimerSeconds(seconds, safeDuration * 60) };
        }),

      setFullScreen: (full) => set({ isFullScreen: Boolean(full) }),

      setHasAutoOpened: (autoOpened) => set({ hasAutoOpened: Boolean(autoOpened) }),

      setScheduledNotifId: (id) => set({ scheduledNotifId: id }),

      syncBackgroundTime: () => {
        const state = get();
        const nowMs = Date.now();
        const today = getLocalDateString(nowMs);

        // Day rollover cleanup for idle state
        if (!state.isRunning && state.lastActiveDate && state.lastActiveDate !== today) {
          set({ selectedTaskId: null, lastActiveDate: today });
          return;
        }

        // Purge any stale/corrupted running or paused session (>2h expired or from days ago)
        if (state.isRunning && isStalePomodoroSession(state, nowMs)) {
          console.log('[PomodoroStore] Purging stale session during syncBackgroundTime');
          get().resetTimer();
          set({ selectedTaskId: null });
          return;
        }

        if (state.isRunning && !state.isPaused && state.targetEndTime) {
          const remaining = Math.max(0, Math.ceil((state.targetEndTime - nowMs) / 1000));
          if (remaining <= 0) {
            if (!isLoggingExpiredTimer) {
              void get().checkAndLogExpiredTimer();
            }
          } else {
            set({ timerSeconds: remaining });
          }
          return;
        }

        // Safety: if timer is running & unpaused without targetEndTime and expired/invalid
        if (state.isRunning && !state.isPaused && !state.targetEndTime) {
          get().resetTimer();
        }
      },

      checkAndLogExpiredTimer: async () => {
        if (isLoggingExpiredTimer) return;
        const state = get();
        const {
          isRunning,
          isPaused,
          targetEndTime,
          sessionType,
          selectedTaskId,
          startedAt,
          durationMinutes,
          resetTimer,
          scheduledNotifId,
        } = state;

        if (!isRunning || isPaused) return;

        const nowMs = Date.now();

        // Purge stale or orphaned sessions before attempting any Supabase calls
        if (isStalePomodoroSession(state, nowMs) || !targetEndTime) {
          console.log('[PomodoroStore] Purging expired/stale timer');
          resetTimer();
          set({ selectedTaskId: null });
          return;
        }

        if (nowMs < targetEndTime) return;

        isLoggingExpiredTimer = true;

        try {
          // Wait until auth has finished initializing on cold start (avoid premature Supabase calls)
          const { useAuthStore } = await import('./auth-store');
          const auth = useAuthStore.getState();
          if (auth.loading || !auth.user) {
            return;
          }

          // Immediately clear running flags so duplicate triggers cannot fire
          set({
            isRunning: false,
            isPaused: false,
            targetEndTime: null,
            timerSeconds: 0,
          });

          const { getCurrentPlan } = await import('@/services/planner-read.service');
          const { pomodoroService, plannerService } = await import('@/services/backend');
          const { todayIso } = await import('@/lib/supabase-helpers');
          const { queryClient } = await import('@/lib/query-client');
          const { queryKeys } = await import('@/lib/query-keys');
          const { focusLockSyncService } = await import('@/lib/focus-lock-sync');
          const { useChromeBlockerStore } = await import('./chrome-blocker-store');
          const { useGrowthAnimStore } = await import('./growth-anim-store');
          const Notifications = await import('expo-notifications');
          const { Platform } = await import('react-native');

          const today = todayIso();
          let targetPlan = (await getCurrentPlan(today)) as {
            id: string;
            status?: string;
            current_tasks?: { id: string; title: string; status?: string }[];
          } | null;

          if (!targetPlan) {
            try {
              await plannerService.createDailyPlans(today);
              targetPlan = (await getCurrentPlan(today)) as typeof targetPlan;
            } catch (e) {
              // Ignore if draft does not exist or day is finalized
            }
          }

          if (!targetPlan || (targetPlan.status && targetPlan.status !== 'editing' && targetPlan.status !== 'submitted')) {
            console.warn('[PomodoroStore] No active plan found for today.');
            if (scheduledNotifId && Platform.OS !== 'web') {
              try {
                await Notifications.cancelScheduledNotificationAsync(scheduledNotifId);
              } catch (e) {}
            }
            resetTimer();
            return;
          }

          const planTasks = Array.isArray(targetPlan.current_tasks) ? targetPlan.current_tasks : [];
          const resolvedTaskId = resolvePomodoroTaskId(sessionType, selectedTaskId, planTasks);

          if (sessionType === 'focus' && !resolvedTaskId) {
            console.warn('[PomodoroStore] Active plan has no tasks; skipping focus log.');
            if (scheduledNotifId && Platform.OS !== 'web') {
              try {
                await Notifications.cancelScheduledNotificationAsync(scheduledNotifId);
              } catch (e) {}
            }
            resetTimer();
            return;
          }

          if (resolvedTaskId && resolvedTaskId !== selectedTaskId) {
            set({ selectedTaskId: resolvedTaskId });
          }

          const loggedDuration = sanitizeDurationMinutes(durationMinutes);
          const parsedStarted = startedAt ? Date.parse(startedAt) : NaN;
          const pStartedAt = Number.isNaN(parsedStarted)
            ? new Date(nowMs - loggedDuration * 60000).toISOString()
            : new Date(parsedStarted).toISOString();
          const pEndedAt = new Date(targetEndTime).toISOString();

          await pomodoroService.complete({
            planId: targetPlan.id,
            taskId: resolvedTaskId,
            duration: loggedDuration,
            sessionType,
            startedAt: pStartedAt,
            endedAt: pEndedAt,
          });

          const isChromeSyncEnabled = useChromeBlockerStore.getState().isChromeSyncEnabled;
          if (sessionType === 'focus' && isChromeSyncEnabled) {
            try {
              await focusLockSyncService.completeFocusLockSession();
            } catch (e) {
              console.error('[PomodoroStore] Failed to sync session completion to Supabase:', e);
            }
          }

          try {
            useGrowthAnimStore.getState().queuePomodoro();
            useGrowthAnimStore.getState().queueXp(2);
          } catch (e) {}

          try {
            const { useAuthStore } = await import('./auth-store');
            const user = useAuthStore.getState().user;
            if (user?.id) {
              const { EventBus } = await import('@/features/notifications/event-bus');
              const activeTask = planTasks.find((t) => t.id === resolvedTaskId);
              EventBus.emit({
                type: sessionType === 'focus' ? 'SessionEnded' : 'BreakReminder',
                userId: user.id,
                targetId: `pomo-${Date.now()}`,
                data: {
                  taskTitle: activeTask?.title || 'Study Task',
                  duration: loggedDuration,
                  xpEarned: 2,
                },
              });
            }
          } catch (e) {}

          if (scheduledNotifId && Platform.OS !== 'web') {
            try {
              await Notifications.cancelScheduledNotificationAsync(scheduledNotifId);
            } catch (e) {}
          }

          resetTimer();

          void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.partnerPlan(today) });
          void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
          void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
          void queryClient.invalidateQueries({ queryKey: queryKeys.achievements });
          void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
        } catch (error) {
          console.error('[PomodoroStore] Error auto-logging background pomodoro completion:', error);
          if (scheduledNotifId) {
            try {
              const Notifications = await import('expo-notifications');
              const { Platform } = await import('react-native');
              if (Platform.OS !== 'web') {
                await Notifications.cancelScheduledNotificationAsync(scheduledNotifId);
              }
            } catch (e) {}
          }
          resetTimer();
        } finally {
          isLoggingExpiredTimer = false;
        }
      },
    }),
    {
      name: 'pomodoro-timer-storage',
      version: 2,
      storage: createJSONStorage(() => getStorage()),
      migrate: (persistedState: unknown) => {
        const sanitized = sanitizePersistedPomodoroState(
          persistedState as Partial<PersistedPomodoroSlice> | undefined,
        );
        return sanitized as unknown as PomodoroState;
      },
      partialize: (state) => ({
        durationMinutes: state.durationMinutes,
        timerSeconds: state.timerSeconds,
        isRunning: state.isRunning,
        isPaused: state.isPaused,
        sessionType: state.sessionType,
        selectedTaskId: state.selectedTaskId,
        startedAt: state.startedAt,
        targetEndTime: state.targetEndTime,
        scheduledNotifId: state.scheduledNotifId,
        hasAutoOpened: state.hasAutoOpened,
        lastActiveDate: state.lastActiveDate,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;

        const sanitized = sanitizePersistedPomodoroState(state);
        usePomodoroStore.setState(sanitized);
      },
    },
  ),
);
