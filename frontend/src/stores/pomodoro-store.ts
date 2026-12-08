import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { plannerService, pomodoroService } from '@/services/backend';
import { getCurrentPlan } from '@/services/planner-read.service';
import { queryClient } from '@/lib/query-client';
import { queryKeys } from '@/lib/query-keys';
import { todayIso } from '@/lib/supabase-helpers';
import { playChime, unlockAudio } from '@/lib/audio';
import { sendWebNotification } from '@/lib/notifications';
import { requestScreenWakeLock, releaseScreenWakeLock } from '@/lib/wake-lock';
import { emitCompanionEvent } from './companion-store';
import confetti from 'canvas-confetti';

import {
  getTaskPomodoroMinutes,
  canStartPomodoroSession,
  shouldKeepScreenAwake,
  type PomodoroSessionType,
  type PomodoroTaskDurationInput,
} from './pomodoro-rules';

export {
  getTaskPomodoroMinutes,
  canStartPomodoroSession,
  shouldKeepScreenAwake,
  type PomodoroSessionType,
  type PomodoroTaskDurationInput,
};

interface PomodoroState {
  durationMinutes: number;
  timerSeconds: number;
  isRunning: boolean;
  isPaused: boolean;
  isCompleting: boolean;
  sessionType: PomodoroSessionType;
  selectedTaskId: string | null;
  startedAt: string | null;
  targetEndTime: number | null;
  isFullScreen: boolean;
  soundEnabled: boolean;
  lastActiveDate: string | null;

  // Actions
  setDurationMinutes: (mins: number) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  selectTaskForFocus: (task: PomodoroTaskDurationInput | null) => void;
  setSessionType: (type: PomodoroSessionType, selectedTask?: PomodoroTaskDurationInput | null) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setFullScreen: (full: boolean) => void;
  startTimer: () => boolean;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  tick: () => void;
  syncBackgroundTime: () => void;
  completeCurrentSession: (earlyComplete?: boolean) => Promise<void>;
}

let completionInFlight = false;

export const usePomodoroStore = create<PomodoroState>()(
  persist(
    (set, get) => ({
      durationMinutes: 25,
      timerSeconds: 25 * 60,
      isRunning: false,
      isPaused: false,
      isCompleting: false,
      sessionType: 'focus',
      selectedTaskId: null,
      startedAt: null,
      targetEndTime: null,
      isFullScreen: false,
      soundEnabled: true,
      lastActiveDate: null,

      setDurationMinutes: (mins) =>
        set((state) => {
          if (state.isRunning) return {};
          const safeMins = Number.isFinite(mins) ? Math.max(1, Math.round(mins)) : 25;
          return {
            durationMinutes: safeMins,
            timerSeconds: safeMins * 60,
          };
        }),

      setSelectedTaskId: (taskId) =>
        set((state) => {
          if (state.isRunning && state.sessionType === 'focus') return {};
          return { selectedTaskId: taskId };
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
              };
            }
            return { selectedTaskId: null };
          }
          const taskMins = getTaskPomodoroMinutes(task);
          if (state.isRunning) {
            return { selectedTaskId: task.id };
          }
          return {
            selectedTaskId: task.id,
            sessionType: 'focus',
            durationMinutes: taskMins,
            timerSeconds: taskMins * 60,
            lastActiveDate: todayIso(),
          };
        }),

      setSessionType: (type, selectedTask) =>
        set((state) => {
          if (state.isRunning) return {};
          let mins = 25;
          if (type === 'short_break') mins = 5;
          else if (type === 'long_break') mins = 15;
          else if (type === 'focus' && selectedTask && selectedTask.status !== 'completed') {
            mins = getTaskPomodoroMinutes(selectedTask);
          }
          return {
            sessionType: type,
            durationMinutes: mins,
            timerSeconds: mins * 60,
          };
        }),

      setSoundEnabled: (enabled) => {
        if (enabled) unlockAudio();
        set({ soundEnabled: enabled });
      },
      setFullScreen: (full) => {
        set({ isFullScreen: full });
        const state = get();
        if (shouldKeepScreenAwake({ isFullScreen: full, isRunning: state.isRunning, isPaused: state.isPaused })) {
          void requestScreenWakeLock();
        } else {
          void releaseScreenWakeLock();
        }
      },

      startTimer: () => {
        const state = get();
        if (state.isRunning) return false;
        if (!canStartPomodoroSession(state.sessionType, state.selectedTaskId)) {
          return false;
        }

        const safeSecs =
          Number.isFinite(state.timerSeconds) && state.timerSeconds > 0
            ? state.timerSeconds
            : Math.max(1, state.durationMinutes) * 60;
        const targetEndTime = Date.now() + safeSecs * 1000;
        set({
          isRunning: true,
          isPaused: false,
          timerSeconds: safeSecs,
          startedAt: new Date().toISOString(),
          targetEndTime,
          lastActiveDate: todayIso(),
        });

        unlockAudio();
        if (state.sessionType === 'focus') {
          emitCompanionEvent('ToolPomodoroStarted');
        }
        if (shouldKeepScreenAwake({ isFullScreen: state.isFullScreen, isRunning: true, isPaused: false })) {
          void requestScreenWakeLock();
        }
        return true;
      },

      pauseTimer: () => {
        const state = get();
        if (!state.isRunning || state.isPaused) return;

        let remaining = state.timerSeconds;
        if (state.targetEndTime) {
          remaining = Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000));
        }

        set({
          isPaused: true,
          timerSeconds: remaining,
          targetEndTime: null,
        });

        if (!state.isFullScreen) {
          void releaseScreenWakeLock();
        }
      },

      resumeTimer: () => {
        const state = get();
        if (!state.isRunning || !state.isPaused) return;

        const targetEndTime = Date.now() + state.timerSeconds * 1000;
        set({
          isPaused: false,
          targetEndTime,
        });

        unlockAudio();
        if (state.sessionType === 'focus') {
          emitCompanionEvent('ToolPomodoroStarted');
        }
        if (shouldKeepScreenAwake({ isFullScreen: state.isFullScreen, isRunning: true, isPaused: false })) {
          void requestScreenWakeLock();
        }
      },

      resetTimer: () => {
        const state = get();
        if (!state.isFullScreen) {
          void releaseScreenWakeLock();
        }
        set({
          isRunning: false,
          isPaused: false,
          timerSeconds: state.durationMinutes * 60,
          startedAt: null,
          targetEndTime: null,
        });
      },

      tick: () => {
        const state = get();
        if (!state.isRunning || state.isPaused || completionInFlight) return;

        let remaining = state.timerSeconds - 1;
        if (state.targetEndTime) {
          remaining = Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000));
        }

        if (remaining <= 0) {
          set({ timerSeconds: 0 });
          void get().completeCurrentSession(false);
        } else if (remaining !== state.timerSeconds) {
          set({ timerSeconds: remaining });
        }
      },

      syncBackgroundTime: () => {
        const state = get();
        const today = todayIso();

        // Clear stale yesterday selection/counter when idle
        if (!state.isRunning && state.lastActiveDate && state.lastActiveDate !== today) {
          set({
            selectedTaskId: null,
            lastActiveDate: today,
            durationMinutes: state.sessionType === 'focus' ? 25 : state.durationMinutes,
            timerSeconds: (state.sessionType === 'focus' ? 25 : state.durationMinutes) * 60,
          });
          return;
        }

        if (state.isRunning && !state.isPaused && state.targetEndTime && !completionInFlight) {
          const remaining = Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000));
          if (remaining <= 0) {
            set({ timerSeconds: 0 });
            void get().completeCurrentSession(false);
          } else {
            set({ timerSeconds: remaining });
          }
        }
      },

      completeCurrentSession: async (earlyComplete = false) => {
        if (completionInFlight) return;
        completionInFlight = true;
        set({ isCompleting: true });

        const state = get();
        void releaseScreenWakeLock();

        try {
          const today = todayIso();
          let plan = (await getCurrentPlan(today)) as {
            id: string;
            current_tasks?: { id: string; status: string }[];
          } | null;

          if (!plan?.id) {
            try {
              await plannerService.createDailyPlans(today);
              plan = (await getCurrentPlan(today)) as typeof plan;
            } catch {
              // Draft may not exist for today; handled below
            }
          }

          const planTasks = Array.isArray(plan?.current_tasks) ? plan.current_tasks : [];
          let resolvedTaskId: string | undefined = undefined;
          if (state.sessionType === 'focus') {
            const matched = state.selectedTaskId
              ? planTasks.find((t) => t.id === state.selectedTaskId && t.status !== 'completed')
              : undefined;
            resolvedTaskId = matched?.id ?? planTasks.find((t) => t.status !== 'completed')?.id;
          }

          const remainingSecs =
            state.targetEndTime && !state.isPaused
              ? Math.max(0, Math.ceil((state.targetEndTime - Date.now()) / 1000))
              : Math.max(0, state.timerSeconds);
          const safeDuration = Math.max(1, Number(state.durationMinutes) || 25);
          const elapsedSecs = Math.max(0, safeDuration * 60 - remainingSecs);
          const loggedDuration =
            !earlyComplete && remainingSecs === 0
              ? safeDuration
              : Math.max(1, Math.floor(elapsedSecs / 60));

          if (plan?.id && (state.sessionType !== 'focus' || resolvedTaskId)) {
            await pomodoroService.complete({
              planId: plan.id,
              taskId: resolvedTaskId,
              duration: loggedDuration,
              sessionType: state.sessionType,
              startedAt:
                state.startedAt ?? new Date(Date.now() - loggedDuration * 60000).toISOString(),
              endedAt: new Date().toISOString(),
            });

            void queryClient.invalidateQueries({ queryKey: queryKeys.currentPlan(today) });
            void queryClient.invalidateQueries({ queryKey: queryKeys.partnerCurrentPlan(today) });
            void queryClient.invalidateQueries({ queryKey: queryKeys.userStats });
            void queryClient.invalidateQueries({ queryKey: queryKeys.reports });
            void queryClient.invalidateQueries({ queryKey: ['daily-reports'] });
            void queryClient.invalidateQueries({ queryKey: queryKeys.achievements });
            void queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
          }

          // Sound & Notifications
          if (state.soundEnabled) {
            if (state.sessionType === 'focus') {
              playChime('pomodoroComplete');
            } else {
              playChime('breakComplete');
            }
          }

          if (state.sessionType === 'focus') {
            emitCompanionEvent('ToolPomodoroCompleted');
            sendWebNotification('⏱️ Focus Session Complete!', {
              body: 'Amazing focus! Your study block is logged. Time for a well-deserved break.',
            });
            try {
              confetti({
                particleCount: 80,
                spread: 60,
                origin: { y: 0.6 },
              });
            } catch {
              // Ignore if headless
            }
          } else {
            sendWebNotification('☕ Break Finished!', {
              body: 'Break time is over! Ready to get back into the study groove?',
            });
          }

          const nextType: PomodoroSessionType =
            state.sessionType === 'focus' ? 'short_break' : 'focus';
          const nextMins = nextType === 'focus' ? 25 : 5;

          set({
            isRunning: false,
            isPaused: false,
            isFullScreen: false,
            sessionType: nextType,
            durationMinutes: nextMins,
            timerSeconds: nextMins * 60,
            startedAt: null,
            targetEndTime: null,
            lastActiveDate: today,
          });
        } catch (err) {
          console.warn('[PomodoroStore] Complete session error:', err);
          set({
            isRunning: false,
            isPaused: false,
            timerSeconds: state.durationMinutes * 60,
            startedAt: null,
            targetEndTime: null,
          });
        } finally {
          completionInFlight = false;
          set({ isCompleting: false });
        }
      },
    }),
    {
      name: 'kitty-star-pomodoro',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? window.localStorage : (null as any),
      ),
      partialize: (state) => ({
        durationMinutes: state.durationMinutes,
        timerSeconds: state.timerSeconds,
        isRunning: state.isRunning,
        isPaused: state.isPaused,
        startedAt: state.startedAt,
        targetEndTime: state.targetEndTime,
        sessionType: state.sessionType,
        selectedTaskId: state.selectedTaskId,
        soundEnabled: state.soundEnabled,
        lastActiveDate: state.lastActiveDate,
      }),
      onRehydrateStorage: () => (rehydrated) => {
        if (!rehydrated) return;
        const today = todayIso();
        const safeMins = Number.isFinite(rehydrated.durationMinutes)
          ? Math.max(1, rehydrated.durationMinutes)
          : 25;

        // Purge stale >2h expired or cross-day sessions safely
        const staleExpired =
          rehydrated.targetEndTime !== null &&
          Date.now() - rehydrated.targetEndTime > 2 * 60 * 60 * 1000;
        const crossDay =
          Boolean(rehydrated.lastActiveDate) && rehydrated.lastActiveDate !== today;

        if (!rehydrated.isRunning || staleExpired || (crossDay && !rehydrated.isRunning)) {
          rehydrated.isRunning = false;
          rehydrated.isPaused = false;
          rehydrated.startedAt = null;
          rehydrated.targetEndTime = null;
          rehydrated.timerSeconds = safeMins * 60;
          if (crossDay) {
            rehydrated.selectedTaskId = null;
            rehydrated.lastActiveDate = today;
          }
        } else if (rehydrated.isRunning && !rehydrated.isPaused && rehydrated.targetEndTime) {
          rehydrated.timerSeconds = Math.max(
            0,
            Math.ceil((rehydrated.targetEndTime - Date.now()) / 1000),
          );
        }
      },
    },
  ),
);
