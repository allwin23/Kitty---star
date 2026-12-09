import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  getDefaultPlanTemplate,
  removePlanTemplate,
  toggleDefaultPlanTemplate,
  upsertPlanTemplate,
  type PlanTemplate,
  type PlanTemplateTask,
} from '@/frontend/src/stores/plan-template-rules';

export { type PlanTemplate, type PlanTemplateTask };

interface PlanTemplateState {
  templatesByUser: Record<string, PlanTemplate[]>;
  autoAppliedDatesByUser: Record<string, string[]>;

  saveTemplate: (
    userId: string,
    input: {
      id?: string;
      name: string;
      tasks: PlanTemplateTask[];
      makeDefault?: boolean;
    },
  ) => void;
  toggleDefault: (userId: string, templateId: string) => void;
  deleteTemplate: (userId: string, templateId: string) => void;
  markDateAutoApplied: (userId: string, dateStr: string) => void;
}

const EMPTY_TEMPLATES: PlanTemplate[] = [];
const EMPTY_DATES: string[] = [];

/** AsyncStorage-backed morning plan templates store matching web frontend behavior. */
export const usePlanTemplateStore = create<PlanTemplateState>()(
  persist(
    (set) => ({
      templatesByUser: {},
      autoAppliedDatesByUser: {},

      saveTemplate: (userId, input) =>
        set((state) => {
          const key = userId || 'anon';
          const current = state.templatesByUser[key] ?? EMPTY_TEMPLATES;
          return {
            templatesByUser: {
              ...state.templatesByUser,
              [key]: upsertPlanTemplate(current, input),
            },
          };
        }),

      toggleDefault: (userId, templateId) =>
        set((state) => {
          const key = userId || 'anon';
          const current = state.templatesByUser[key] ?? EMPTY_TEMPLATES;
          return {
            templatesByUser: {
              ...state.templatesByUser,
              [key]: toggleDefaultPlanTemplate(current, templateId),
            },
          };
        }),

      deleteTemplate: (userId, templateId) =>
        set((state) => {
          const key = userId || 'anon';
          const current = state.templatesByUser[key] ?? EMPTY_TEMPLATES;
          return {
            templatesByUser: {
              ...state.templatesByUser,
              [key]: removePlanTemplate(current, templateId),
            },
          };
        }),

      markDateAutoApplied: (userId, dateStr) =>
        set((state) => {
          const key = userId || 'anon';
          const existing = state.autoAppliedDatesByUser[key] ?? EMPTY_DATES;
          if (existing.includes(dateStr)) return state;
          return {
            autoAppliedDatesByUser: {
              ...state.autoAppliedDatesByUser,
              [key]: [...existing.slice(-29), dateStr],
            },
          };
        }),
    }),
    {
      name: 'kitty-plan-templates-store',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export function selectUserTemplates(state: PlanTemplateState, userId: string): PlanTemplate[] {
  return state.templatesByUser[userId || 'anon'] ?? EMPTY_TEMPLATES;
}

export function selectDefaultTemplate(state: PlanTemplateState, userId: string): PlanTemplate | null {
  return getDefaultPlanTemplate(selectUserTemplates(state, userId));
}

export function selectAutoAppliedDates(state: PlanTemplateState, userId: string): string[] {
  return state.autoAppliedDatesByUser[userId || 'anon'] ?? EMPTY_DATES;
}
