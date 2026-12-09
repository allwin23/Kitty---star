import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

// Controllable test doubles for AsyncStorage, Auth, Supabase/Backend services, QueryClient, Notifications
const asyncStorageMap = new Map();
const backendCalls = {
  getCurrentPlan: [],
  createDailyPlans: [],
  complete: [],
  invalidateQueries: [],
  cancelNotif: [],
  events: [],
};

let authState = {
  loading: false,
  user: { id: 'user-123' },
};

let mockPlan = {
  id: 'plan-today',
  status: 'editing',
  current_tasks: [
    { id: 'task-today-1', title: 'Today Task 1', status: 'pending' },
    { id: 'task-today-2', title: 'Today Task 2', status: 'completed' },
  ],
};

let mockGetSessionResult = {
  data: { session: { user: { id: 'user-123' } } },
  error: null,
};
let mockGetUserResult = {
  data: { user: { id: 'user-123' } },
  error: null,
};
let mockSupabasePlanRow = {
  data: { id: 'plan-today', status: 'editing', current_tasks: [] },
  error: null,
};

function createStubZustand() {
  return {
    create: () => (initializer) => {
      let state;
      const listeners = new Set();
      const setState = (partial) => {
        const next = typeof partial === 'function' ? partial(state) : partial;
        if (next && typeof next === 'object') {
          state = { ...state, ...next };
          listeners.forEach((l) => l(state));
        }
      };
      const getState = () => state;
      const useStore = (selector) => (selector ? selector(state) : state);
      useStore.getState = getState;
      useStore.setState = setState;
      useStore.subscribe = (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      };
      state = initializer(setState, getState, useStore);
      return useStore;
    },
  };
}

function createStubZustandMiddleware() {
  return {
    createJSONStorage: (getStorage) => ({
      getItem: async (name) => {
        const raw = await getStorage().getItem(name);
        return raw ? JSON.parse(raw) : null;
      },
      setItem: async (name, value) => {
        await getStorage().setItem(name, JSON.stringify(value));
      },
      removeItem: async (name) => {
        await getStorage().removeItem(name);
      },
    }),
    persist: (config, options) => (set, get, api) => {
      const storeState = config(set, get, api);
      api.persist = {
        hasHydrated: () => true,
        onFinishHydration: () => () => {},
        rehydrate: async () => {
          const storage = options.storage;
          const stored = await storage.getItem(options.name);
          const rawState = stored?.state ?? stored;
          const migrated = options.migrate ? options.migrate(rawState, stored?.version ?? 0) : rawState;
          if (migrated) {
            set(migrated);
          }
          const cb = options.onRehydrateStorage?.();
          if (cb) cb(get());
        },
      };
      return storeState;
    },
  };
}

const virtualMocks = {
  zustand: () => `
    export const create = ${createStubZustand.toString()}().create;
  `,
  'zustand/middleware': () => `
    const mw = (${createStubZustandMiddleware.toString()})();
    export const createJSONStorage = mw.createJSONStorage;
    export const persist = mw.persist;
  `,
  '@react-native-async-storage/async-storage': () => `
    const map = globalThis.__TEST_ASYNC_STORAGE__;
    export default {
      getItem: async (k) => (map.has(k) ? map.get(k) : null),
      setItem: async (k, v) => { map.set(k, v); },
      removeItem: async (k) => { map.delete(k); },
    };
  `,
  'react-native': () => `
    export const Platform = { OS: 'android' };
  `,
  'expo-notifications': () => `
    export async function cancelScheduledNotificationAsync(id) {
      globalThis.__TEST_BACKEND_CALLS__.cancelNotif.push(id);
    }
  `,
  '@/stores/auth-store': () => `
    export const useAuthStore = {
      getState: () => globalThis.__TEST_AUTH_STATE__(),
    };
  `,
  '@/stores/chrome-blocker-store': () => `
    export const useChromeBlockerStore = {
      getState: () => ({ isChromeSyncEnabled: false }),
    };
  `,
  '@/stores/growth-anim-store': () => `
    export const useGrowthAnimStore = {
      getState: () => ({ queuePomodoro: () => {}, queueXp: () => {} }),
    };
  `,
  '@/services/planner-read.service': () => `
    export async function getCurrentPlan(date) {
      globalThis.__TEST_BACKEND_CALLS__.getCurrentPlan.push(date);
      return globalThis.__TEST_MOCK_PLAN__();
    }
  `,
  '@/services/backend': () => `
    export const pomodoroService = {
      complete: async (payload) => {
        globalThis.__TEST_BACKEND_CALLS__.complete.push(payload);
        return { id: 'session-1', ...payload };
      },
    };
    export const plannerService = {
      createDailyPlans: async (date) => {
        globalThis.__TEST_BACKEND_CALLS__.createDailyPlans.push(date);
        return {};
      },
    };
  `,
  '@/lib/supabase-helpers': () => `
    export class ServiceError extends Error {
      constructor(message, code = 'UNKNOWN') {
        super(message);
        this.name = 'ServiceError';
        this.code = code;
      }
    }
    export function throwIfError(data, error) {
      if (error) throw new ServiceError(error.message, error.code ?? 'SUPABASE_ERROR');
      return data;
    }
    export function todayIso() {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + day;
    }
  `,
  '@/lib/query-client': () => `
    export const queryClient = {
      invalidateQueries: async (arg) => {
        globalThis.__TEST_BACKEND_CALLS__.invalidateQueries.push(arg);
      },
    };
  `,
  '@/lib/query-keys': () => `
    export const queryKeys = {
      currentPlan: (d) => ['current-plan', d],
      partnerPlan: (d) => ['partner-plan', d],
      reports: ['reports'],
      userStats: ['user-stats'],
      achievements: ['achievements'],
      notifications: ['notifications'],
    };
  `,
  '@/lib/focus-lock-sync': () => `
    export const focusLockSyncService = {
      completeFocusLockSession: async () => {},
    };
  `,
  '@/features/notifications/event-bus': () => `
    export const EventBus = {
      emit: (evt) => {
        globalThis.__TEST_BACKEND_CALLS__.events.push(evt);
      },
    };
  `,
  '@/lib/supabase': () => `
    export const supabase = {
      auth: {
        getSession: async () => globalThis.__TEST_MOCK_GET_SESSION__(),
        getUser: async () => globalThis.__TEST_MOCK_GET_USER__(),
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => globalThis.__TEST_MOCK_SUPABASE_PLAN__(),
            }),
          }),
        }),
      }),
    };
  `,
};

globalThis.__TEST_ASYNC_STORAGE__ = asyncStorageMap;
globalThis.__TEST_BACKEND_CALLS__ = backendCalls;
globalThis.__TEST_AUTH_STATE__ = () => authState;
globalThis.__TEST_MOCK_PLAN__ = () => mockPlan;
globalThis.__TEST_MOCK_GET_SESSION__ = () => mockGetSessionResult;
globalThis.__TEST_MOCK_GET_USER__ = () => mockGetUserResult;
globalThis.__TEST_MOCK_SUPABASE_PLAN__ = () => mockSupabasePlanRow;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (Object.hasOwn(virtualMocks, specifier)) {
      return { shortCircuit: true, url: `mock://${encodeURIComponent(specifier)}` };
    }
    if (specifier === './auth-store' && context.parentURL?.endsWith('pomodoro-store.ts')) {
      return { shortCircuit: true, url: `mock://${encodeURIComponent('@/stores/auth-store')}` };
    }
    if (specifier === './chrome-blocker-store' && context.parentURL?.endsWith('pomodoro-store.ts')) {
      return { shortCircuit: true, url: `mock://${encodeURIComponent('@/stores/chrome-blocker-store')}` };
    }
    if (specifier === './growth-anim-store' && context.parentURL?.endsWith('pomodoro-store.ts')) {
      return { shortCircuit: true, url: `mock://${encodeURIComponent('@/stores/growth-anim-store')}` };
    }
    if (specifier.startsWith('@/')) {
      const targetPath = path.join(ROOT_DIR, specifier.slice(2));
      const candidates = [targetPath, `${targetPath}.ts`, `${targetPath}.tsx`];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          return { shortCircuit: true, url: pathToFileURL(candidate).href };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('mock://')) {
      const specifier = decodeURIComponent(url.slice('mock://'.length));
      return {
        shortCircuit: true,
        format: 'module',
        source: virtualMocks[specifier](),
      };
    }
    return nextLoad(url, context);
  },
});

const pomodoroStoreModule = await import('../stores/pomodoro-store.ts');
const {
  usePomodoroStore,
  sanitizePersistedPomodoroState,
  isStalePomodoroSession,
  resolvePomodoroTaskId,
  getLocalDateString,
  POMODORO_STALE_MS,
} = pomodoroStoreModule;

function resetTestHarness() {
  asyncStorageMap.clear();
  backendCalls.getCurrentPlan.length = 0;
  backendCalls.createDailyPlans.length = 0;
  backendCalls.complete.length = 0;
  backendCalls.invalidateQueries.length = 0;
  backendCalls.cancelNotif.length = 0;
  backendCalls.events.length = 0;
  authState = { loading: false, user: { id: 'user-123' } };
  mockPlan = {
    id: 'plan-today',
    status: 'editing',
    current_tasks: [
      { id: 'task-today-1', title: 'Today Task 1', status: 'pending' },
      { id: 'task-today-2', title: 'Today Task 2', status: 'completed' },
    ],
  };
  usePomodoroStore.getState().resetTimer();
  usePomodoroStore.setState({ selectedTaskId: null });
}

test('3-day stale running timer in AsyncStorage is purged on rehydration without calling Supabase', async () => {
  resetTestHarness();
  const nowMs = Date.now();
  const threeDaysAgoMs = nowMs - 72 * 60 * 60 * 1000;

  asyncStorageMap.set(
    'pomodoro-timer-storage',
    JSON.stringify({
      version: 1,
      state: {
        durationMinutes: 25,
        timerSeconds: 0,
        isRunning: true,
        isPaused: false,
        sessionType: 'focus',
        selectedTaskId: 'task-from-3-days-ago',
        startedAt: new Date(threeDaysAgoMs - 25 * 60 * 1000).toISOString(),
        targetEndTime: threeDaysAgoMs,
        scheduledNotifId: 'old-notif-1',
        hasAutoOpened: true,
      },
    }),
  );

  await usePomodoroStore.persist.rehydrate();
  usePomodoroStore.getState().syncBackgroundTime();
  await usePomodoroStore.getState().checkAndLogExpiredTimer();

  const state = usePomodoroStore.getState();
  assert.equal(state.isRunning, false);
  assert.equal(state.isPaused, false);
  assert.equal(state.targetEndTime, null);
  assert.equal(state.selectedTaskId, null);
  assert.equal(state.timerSeconds, 25 * 60);
  assert.equal(backendCalls.complete.length, 0);
});

test('3-day stale paused timer (targetEndTime: null) is detected as stale and purged', () => {
  const nowMs = Date.now();
  const threeDaysAgoMs = nowMs - 72 * 60 * 60 * 1000;

  const rawPaused3DaysAgo = {
    durationMinutes: 25,
    timerSeconds: 900,
    isRunning: true,
    isPaused: true,
    sessionType: 'focus',
    selectedTaskId: 'task-from-3-days-ago',
    startedAt: new Date(threeDaysAgoMs).toISOString(),
    targetEndTime: null,
    scheduledNotifId: null,
    hasAutoOpened: false,
    lastActiveDate: getLocalDateString(threeDaysAgoMs),
  };

  assert.equal(isStalePomodoroSession(rawPaused3DaysAgo, nowMs), true);

  const healed = sanitizePersistedPomodoroState(rawPaused3DaysAgo, nowMs);
  assert.equal(healed.isRunning, false);
  assert.equal(healed.isPaused, false);
  assert.equal(healed.selectedTaskId, null);
  assert.equal(healed.startedAt, null);
  assert.equal(healed.timerSeconds, 25 * 60);
  assert.equal(healed.lastActiveDate, getLocalDateString(nowMs));
});

test('3-day stale idle selectedTaskId is cleared when calendar day advances', () => {
  const nowMs = Date.now();
  const threeDaysAgoMs = nowMs - 72 * 60 * 60 * 1000;

  const healed = sanitizePersistedPomodoroState(
    {
      durationMinutes: 30,
      timerSeconds: 1800,
      isRunning: false,
      isPaused: false,
      sessionType: 'focus',
      selectedTaskId: 'stale-task-uuid-day-1',
      startedAt: null,
      targetEndTime: null,
      lastActiveDate: getLocalDateString(threeDaysAgoMs),
    },
    nowMs,
  );

  assert.equal(healed.selectedTaskId, null);
  assert.equal(healed.durationMinutes, 30);
  assert.equal(healed.timerSeconds, 1800);
  assert.equal(healed.lastActiveDate, getLocalDateString(nowMs));
});

test('corrupted/NaN storage values are healed safely to prevent Yoga NaN% crashes', () => {
  const nowMs = Date.now();
  const healed = sanitizePersistedPomodoroState(
    {
      durationMinutes: Number.NaN,
      timerSeconds: Number.NaN,
      isRunning: true,
      isPaused: false,
      sessionType: 'corrupted_type',
      selectedTaskId: 'bad-task',
      startedAt: 'not-a-valid-date',
      targetEndTime: Number.NaN,
    },
    nowMs,
  );

  assert.equal(healed.durationMinutes, 25);
  assert.equal(healed.timerSeconds, 25 * 60);
  assert.equal(healed.sessionType, 'focus');
  assert.equal(healed.isRunning, false);
  assert.equal(healed.targetEndTime, null);
  assert.equal(healed.selectedTaskId, null);
});

test('tick() preserves targetEndTime at 00:00 so mid-completion crashes retain staleness anchor', () => {
  resetTestHarness();
  const target = Date.now() + 500;
  usePomodoroStore.setState({
    durationMinutes: 25,
    timerSeconds: 1,
    isRunning: true,
    isPaused: false,
    startedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    targetEndTime: target,
  });

  // Simulate clock moving past targetEndTime
  usePomodoroStore.setState({ targetEndTime: Date.now() - 1000 });
  usePomodoroStore.getState().tick();

  const state = usePomodoroStore.getState();
  assert.equal(state.timerSeconds, 0);
  assert.notEqual(state.targetEndTime, null);
});

test('auth loading guard defers Supabase logging until session refresh finishes, then resolves stale taskId safely', async () => {
  resetTestHarness();
  const nowMs = Date.now();
  const expiredRecently = nowMs - 30 * 1000; // 30s ago (< 2h window)

  usePomodoroStore.setState({
    durationMinutes: 25,
    timerSeconds: 0,
    isRunning: true,
    isPaused: false,
    sessionType: 'focus',
    selectedTaskId: 'task-from-yesterday-not-in-today-plan',
    startedAt: new Date(expiredRecently - 25 * 60 * 1000).toISOString(),
    targetEndTime: expiredRecently,
    scheduledNotifId: 'notif-active-1',
    lastActiveDate: getLocalDateString(nowMs),
  });

  // 1. Cold boot: auth is still refreshing 3-day-old JWT
  authState = { loading: true, user: null };
  await usePomodoroStore.getState().checkAndLogExpiredTimer();
  assert.equal(backendCalls.complete.length, 0);
  // Valid (<2h) timer is NOT discarded while auth is still loading
  assert.equal(usePomodoroStore.getState().isRunning, true);

  // 2. Auth completes; checkAndLogExpiredTimer runs again (also test concurrency lock)
  authState = { loading: false, user: { id: 'user-123' } };
  await Promise.all([
    usePomodoroStore.getState().checkAndLogExpiredTimer(),
    usePomodoroStore.getState().checkAndLogExpiredTimer(),
  ]);

  assert.equal(backendCalls.complete.length, 1);
  // Stale task ID was replaced with today's active pending task, never sent as invalid FK
  assert.equal(backendCalls.complete[0].taskId, 'task-today-1');
  assert.equal(backendCalls.complete[0].planId, 'plan-today');
  assert.equal(backendCalls.cancelNotif.length, 1);
  assert.equal(usePomodoroStore.getState().isRunning, false);
});

test('resolvePomodoroTaskId handles empty task lists and completed tasks safely', () => {
  assert.equal(resolvePomodoroTaskId('focus', 'old-task', []), undefined);
  assert.equal(
    resolvePomodoroTaskId('focus', 'old-task', [{ id: 't1', status: 'completed' }]),
    't1',
  );
  assert.equal(
    resolvePomodoroTaskId('focus', 't2', [
      { id: 't1', status: 'pending' },
      { id: 't2', status: 'pending' },
    ]),
    't2',
  );
  assert.equal(
    resolvePomodoroTaskId('short_break', 't2', [{ id: 't2', status: 'pending' }]),
    undefined,
  );
});

test('AppBlocker modules, config plugin, permissions, and UI references are completely removed', () => {
  const deletedFiles = [
    'android/app/src/main/java/com/studypartner/app/AppBlockerModule.kt',
    'android/app/src/main/java/com/studypartner/app/AppBlockerPackage.kt',
    'android/app/src/main/java/com/studypartner/app/AppBlockingService.kt',
    'withAppBlockingService.js',
    'stores/app-block-store.ts',
  ];

  for (const rel of deletedFiles) {
    assert.equal(fs.existsSync(path.join(ROOT_DIR, rel)), false, `${rel} should be deleted`);
  }

  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'app.json'), 'utf8'));
  const perms = appJson.expo.android.permissions;
  for (const forbidden of [
    'android.permission.SYSTEM_ALERT_WINDOW',
    'android.permission.PACKAGE_USAGE_STATS',
    'android.permission.FOREGROUND_SERVICE',
    'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
    'android.permission.QUERY_ALL_PACKAGES',
  ]) {
    assert.equal(perms.includes(forbidden), false, `app.json must not include ${forbidden}`);
  }
  assert.equal(
    appJson.expo.plugins.includes('./withAppBlockingService.js'),
    false,
    'app.json plugins must not include ./withAppBlockingService.js',
  );

  const pkgSegments = (appJson.expo.android?.package || 'com.studypartner.app').split('.');
  const mainAppPath = path.join('android', 'app', 'src', 'main', 'java', ...pkgSegments, 'MainApplication.kt');

  const filesToCheck = [
    'app/(app)/pomodoro.tsx',
    'app/(app)/notifications-settings.tsx',
    ...(fs.existsSync(path.join(ROOT_DIR, mainAppPath)) ? [mainAppPath] : []),
    'stores/index.ts',
  ];

  for (const rel of filesToCheck) {
    const content = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
    assert.equal(
      /AppBlocker|AppBlockingService|useAppBlockStore|app-block-store/.test(content),
      false,
      `${rel} must not reference AppBlocker`,
    );
  }
});

test('planner-read.service getCurrentPlan uses refreshed session and throws ServiceError on auth failure', async () => {
  const { getCurrentPlan } = await import('../services/planner-read.service.ts');

  mockGetSessionResult = { data: { session: { user: { id: 'user-123' } } }, error: null };
  mockSupabasePlanRow = { data: { id: 'plan-1', current_tasks: [] }, error: null };
  const plan = await getCurrentPlan('2026-12-06');
  assert.equal(plan.id, 'plan-1');

  mockGetSessionResult = {
    data: { session: null },
    error: { message: 'Refresh token expired' },
  };
  await assert.rejects(() => getCurrentPlan('2026-12-06'), {
    name: 'ServiceError',
    message: 'Refresh token expired',
  });
});

test('focus session expiration with 0 tasks in today plan skips Supabase complete and resets cleanly', async () => {
  resetTestHarness();
  const nowMs = Date.now();
  mockPlan = {
    id: 'plan-empty-today',
    status: 'editing',
    current_tasks: [],
  };
  usePomodoroStore.setState({
    durationMinutes: 25,
    timerSeconds: 0,
    isRunning: true,
    isPaused: false,
    sessionType: 'focus',
    selectedTaskId: 'old-task-id',
    startedAt: new Date(nowMs - 25 * 60 * 1000).toISOString(),
    targetEndTime: nowMs - 5000,
    scheduledNotifId: 'notif-empty-plan',
    lastActiveDate: getLocalDateString(nowMs),
  });

  await usePomodoroStore.getState().checkAndLogExpiredTimer();

  assert.equal(backendCalls.complete.length, 0);
  assert.equal(backendCalls.cancelNotif.includes('notif-empty-plan'), true);
  assert.equal(usePomodoroStore.getState().isRunning, false);
  assert.equal(usePomodoroStore.getState().targetEndTime, null);
});

test('POMODORO_STALE_MS is 2 hours (7200000ms)', () => {
  assert.equal(POMODORO_STALE_MS, 2 * 60 * 60 * 1000);
});
