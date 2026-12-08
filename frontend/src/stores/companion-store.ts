import { create } from 'zustand';
import urgeData from '../data/urge.json';
import {
  CAT_SCENARIOS,
  DYNAMIC_IDLE_POOL,
  getDefaultTimeBasedScenario,
  isRoutineValid,
  resolveCompanionEvent,
  type CompanionScenario,
  type CompanionTag,
} from './companion-scenarios';

export { type CompanionScenario, type CompanionTag };

interface CompanionQueueStore {
  activeScenario: CompanionScenario;
  queue: CompanionScenario[];
  idleIndex: number;

  /** Push a companion action/event into the queue (swaps immediately if idle/routine) */
  enqueueEvent: (eventType: string, customText?: { headline?: string; subtext?: string }) => void;

  /** Dequeue next valid scenario, or rotate time-based routine / idle tips when empty */
  nextScenario: () => void;

  /** Clear queued events and return to ambient time-based state */
  clearQueue: () => void;
}

const MOTIVATION_QUOTES = Array.isArray(urgeData.motivation_quotes)
  ? urgeData.motivation_quotes
  : [];

export const useCompanionStore = create<CompanionQueueStore>((set, get) => ({
  activeScenario: getDefaultTimeBasedScenario(new Date().getHours(), MOTIVATION_QUOTES),
  queue: [],
  idleIndex: 0,

  enqueueEvent: (eventType, customText) => {
    const scenario = resolveCompanionEvent(eventType, customText);

    // Discard expired time-window routine items
    if (scenario.tag === '[ROUTINE]' && !isRoutineValid(scenario)) {
      return;
    }

    set((state) => {
      // Immediately replace ambient idle/routine with active tool/partner/notification event
      if (state.activeScenario.tag === '[IDLE]' || state.activeScenario.tag === '[ROUTINE]') {
        return { activeScenario: scenario };
      }

      // Avoid stacking identical consecutive active/queued events
      const lastInQueue = state.queue[state.queue.length - 1];
      if (
        (lastInQueue && lastInQueue.eventType === scenario.eventType && lastInQueue.subtext === scenario.subtext) ||
        (state.queue.length === 0 &&
          state.activeScenario.eventType === scenario.eventType &&
          state.activeScenario.subtext === scenario.subtext)
      ) {
        return {};
      }

      return { queue: [...state.queue, scenario] };
    });
  },

  nextScenario: () => {
    const { queue, idleIndex } = get();
    if (queue.length === 0) {
      const currentHour = new Date().getHours();
      const routine = getDefaultTimeBasedScenario(currentHour, MOTIVATION_QUOTES);
      if (routine.tag === '[ROUTINE]') {
        set({ activeScenario: routine });
        return;
      }

      const template = DYNAMIC_IDLE_POOL[idleIndex % DYNAMIC_IDLE_POOL.length];
      const quote =
        MOTIVATION_QUOTES.length > 0
          ? MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)]
          : template.subtext;

      set({
        activeScenario: {
          ...template,
          subtext: quote,
        },
        idleIndex: (idleIndex + 1) % DYNAMIC_IDLE_POOL.length,
      });
      return;
    }

    // Pop next non-expired scenario from queue
    let nextIdx = 0;
    while (nextIdx < queue.length) {
      const candidate = queue[nextIdx];
      if (candidate.tag === '[ROUTINE]' && !isRoutineValid(candidate)) {
        nextIdx += 1;
      } else {
        break;
      }
    }

    if (nextIdx >= queue.length) {
      set({
        queue: [],
        activeScenario: getDefaultTimeBasedScenario(new Date().getHours(), MOTIVATION_QUOTES),
      });
    } else {
      set({
        activeScenario: queue[nextIdx],
        queue: queue.slice(nextIdx + 1),
      });
    }
  },

  clearQueue: () => {
    set({
      queue: [],
      activeScenario: getDefaultTimeBasedScenario(new Date().getHours(), MOTIVATION_QUOTES),
    });
  },
}));

/** Lightweight event emitter helper matching Expo CompanionBus.emit behavior */
export function emitCompanionEvent(
  eventType: keyof typeof CAT_SCENARIOS | string,
  customText?: { headline?: string; subtext?: string },
): void {
  try {
    useCompanionStore.getState().enqueueEvent(eventType, customText);
  } catch (err) {
    console.warn('[CompanionStore] Event enqueue warning:', err);
  }
}
