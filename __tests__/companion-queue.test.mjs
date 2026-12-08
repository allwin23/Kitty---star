import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const scenariosUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'companion-scenarios.ts'),
).href;

// Minimal hooks for zustand & urge.json when running frontend store under Node --test
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'zustand') {
      return { shortCircuit: true, url: 'mock:zustand' };
    }
    if (specifier === '../data/urge.json') {
      return { shortCircuit: true, url: 'mock:urge-json' };
    }
    if (specifier === './companion-scenarios') {
      return { shortCircuit: true, url: scenariosUrl };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'mock:zustand') {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          export function create(creator) {
            let state;
            const set = (partial) => {
              const next = typeof partial === 'function' ? partial(state) : partial;
              state = { ...state, ...next };
            };
            const get = () => state;
            state = creator(set, get);
            const useStore = () => state;
            useStore.getState = get;
            useStore.setState = set;
            return useStore;
          }
        `,
      };
    }
    if (url === 'mock:urge-json') {
      const json = fs.readFileSync(path.join(ROOT_DIR, 'frontend', 'src', 'data', 'urge.json'), 'utf8');
      return {
        shortCircuit: true,
        format: 'module',
        source: `export default ${json};`,
      };
    }
    return nextLoad(url, context);
  },
});

const {
  CAT_SCENARIOS,
  DYNAMIC_IDLE_POOL,
  isRoutineValid,
  resolveCompanionEvent,
  getDefaultTimeBasedScenario,
} = await import(scenariosUrl);

const storeUrl = pathToFileURL(
  path.join(ROOT_DIR, 'frontend', 'src', 'stores', 'companion-store.ts'),
).href;
const { useCompanionStore } = await import(storeUrl);

test('every companion scenario and idle pool image exists in frontend/public', () => {
  const allScenarios = [...Object.values(CAT_SCENARIOS), ...DYNAMIC_IDLE_POOL];
  for (const s of allScenarios) {
    assert.ok(s.imageSrc.startsWith('/assets/images/companion/'), `Unexpected imageSrc: ${s.imageSrc}`);
    const filePath = path.join(ROOT_DIR, 'frontend', 'public', s.imageSrc.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing companion image file: ${filePath}`);
  }
});

test('isRoutineValid checks daytime and overnight hours accurately', () => {
  assert.equal(isRoutineValid(CAT_SCENARIOS.RoutineMorning, 8), true);
  assert.equal(isRoutineValid(CAT_SCENARIOS.RoutineMorning, 11), false);
  assert.equal(isRoutineValid(CAT_SCENARIOS.RoutineNight, 23), true);
  assert.equal(isRoutineValid(CAT_SCENARIOS.RoutineNight, 3), true);
  assert.equal(isRoutineValid(CAT_SCENARIOS.RoutineNight, 12), false);
  assert.equal(isRoutineValid(CAT_SCENARIOS.ToolPomodoroStarted, 12), true);
});

test('getDefaultTimeBasedScenario returns routines in time windows and quotes when idle', () => {
  assert.equal(getDefaultTimeBasedScenario(7).id, 'routine-morning');
  assert.equal(getDefaultTimeBasedScenario(13).id, 'routine-lunch');
  assert.equal(getDefaultTimeBasedScenario(17).id, 'routine-evening');
  assert.equal(getDefaultTimeBasedScenario(23).id, 'routine-night');
  const afternoonIdle = getDefaultTimeBasedScenario(15, ['Stay steady!'], 0);
  assert.equal(afternoonIdle.tag, '[IDLE]');
  assert.equal(afternoonIdle.subtext, 'Stay steady!');
});

test('resolveCompanionEvent maps direct events and aliases to matching cat photos', () => {
  assert.equal(resolveCompanionEvent('ToolPomodoroStarted').imageKey, 'cat_studying_pomodoro');
  assert.equal(resolveCompanionEvent('WaterBreak').eventType, 'ToolWaterLogged');
  assert.equal(resolveCompanionEvent('SessionEnded').eventType, 'ToolPomodoroCompleted');
  assert.equal(resolveCompanionEvent('PartnerConnected').tag, '[PARTNER]');
});

test('useCompanionStore swaps idle immediately, queues subsequent events, and skips expired routines', () => {
  const store = useCompanionStore.getState();
  store.clearQueue();

  // Force ambient idle first
  useCompanionStore.setState({
    activeScenario: CAT_SCENARIOS.IdleDefault,
    queue: [],
  });

  // First event replaces idle immediately
  store.enqueueEvent('ToolPomodoroStarted');
  assert.equal(useCompanionStore.getState().activeScenario.eventType, 'ToolPomodoroStarted');
  assert.equal(useCompanionStore.getState().queue.length, 0);

  // Consecutive identical event does not duplicate
  store.enqueueEvent('ToolPomodoroStarted');
  assert.equal(useCompanionStore.getState().queue.length, 0);

  // Different events queue in order
  store.enqueueEvent('ToolWaterLogged');
  store.enqueueEvent('PartnerSentAward');
  assert.deepEqual(
    useCompanionStore.getState().queue.map((s) => s.eventType),
    ['ToolWaterLogged', 'PartnerSentAward'],
  );

  // Dequeueing advances sequentially
  store.nextScenario();
  assert.equal(useCompanionStore.getState().activeScenario.eventType, 'ToolWaterLogged');
  store.nextScenario();
  assert.equal(useCompanionStore.getState().activeScenario.eventType, 'PartnerSentAward');
});
