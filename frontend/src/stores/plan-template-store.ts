import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  getDefaultPlanTemplate,
  removePlanTemplate,
  toggleDefaultPlanTemplate,
  upsertPlanTemplate,
  type PlanTemplate,
  type PlanTemplateTask,
} from './plan-template-rules';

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

export const usePlanTemplateStore = create<PlanTemplateState>()(
  persist(
    (set) => ({
      templatesByUser: {},
      autoAppliedDatesByUser: {},

      saveTemplate: (userId, input) =>
        set((state) => {
          const key = userId || 'anon';
          const current = state.templatesByUser[key] ?? EMPTY_TEMPLATES;
          const next = upsertPlanTemplate(current, input);
          return {
            templatesByUser: {
              ...state.templatesByUser,
              [key]: next,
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
          const current = state.autoAppliedDatesByUser[key] ?? EMPTY_DATES;
          if (current.includes(dateStr)) return {};
          // Retain only the last 30 applied dates to keep storage compact
          const next = [...current.slice(-29), dateStr];
          return {
            autoAppliedDatesByUser: {
              ...state.autoAppliedDatesByUser,
              [key]: next,
            },
          };
        }),
    }),
    {
      name: 'kitty-star-plan-templates',
      storage: createJSONStorage(() =>
        typeof window !== 'undefined' ? window.localStorage : (null as any),
      ),
    },
  ),
);

export function selectUserTemplates(state: PlanTemplateState, userId?: string | null): PlanTemplate[] {
  return state.templatesByUser[userId || 'anon'] ?? EMPTY_TEMPLATES;
}

export function selectUserDefaultTemplate(
  state: PlanTemplateState,
  userId?: string | null,
): PlanTemplate | null {
  return getDefaultPlanTemplate(selectUserTemplates(state, userId));
}

export function selectUserAutoAppliedDates(
  state: PlanTemplateState,
  userId?: string | null,
): string[] {
  return state.autoAppliedDatesByUser[userId || 'anon'] ?? EMPTY_DATES;
}
