export interface PlanTemplateTask {
  title: string;
  estimated_minutes: number;
}

export interface PlanTemplate {
  id: string;
  name: string;
  tasks: PlanTemplateTask[];
  isDefault: boolean;
  createdAt: string;
}

export function sanitizeTemplateTasks(
  tasks: { title?: string | null; estimated_minutes?: number | null }[],
): PlanTemplateTask[] {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .map((t) => ({
      title: String(t?.title ?? '').trim().slice(0, 160),
      estimated_minutes:
        typeof t?.estimated_minutes === 'number' && Number.isFinite(t.estimated_minutes)
          ? Math.min(1440, Math.max(1, Math.round(t.estimated_minutes)))
          : 30,
    }))
    .filter((t) => t.title.length > 0);
}

export function getDefaultPlanTemplate(templates: PlanTemplate[]): PlanTemplate | null {
  return templates.find((t) => t.isDefault && t.tasks.length > 0) ?? null;
}

export function upsertPlanTemplate(
  templates: PlanTemplate[],
  input: {
    id?: string;
    name: string;
    tasks: { title?: string | null; estimated_minutes?: number | null }[];
    makeDefault?: boolean;
  },
): PlanTemplate[] {
  const cleanName = input.name.trim().slice(0, 80);
  const cleanTasks = sanitizeTemplateTasks(input.tasks);
  if (!cleanName || cleanTasks.length === 0) return templates;

  const existing = input.id
    ? templates.find((t) => t.id === input.id)
    : templates.find((t) => t.name.toLowerCase() === cleanName.toLowerCase());

  const targetId = existing?.id ?? `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nextDefault = input.makeDefault ?? existing?.isDefault ?? false;

  const updatedEntry: PlanTemplate = {
    id: targetId,
    name: cleanName,
    tasks: cleanTasks,
    isDefault: nextDefault,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  const baseList = existing
    ? templates.map((t) => (t.id === targetId ? updatedEntry : t))
    : [updatedEntry, ...templates];

  if (!nextDefault) return baseList;
  return baseList.map((t) => ({ ...t, isDefault: t.id === targetId }));
}

export function toggleDefaultPlanTemplate(
  templates: PlanTemplate[],
  templateId: string,
): PlanTemplate[] {
  const target = templates.find((t) => t.id === templateId);
  if (!target) return templates;
  const nextState = !target.isDefault;
  return templates.map((t) => ({
    ...t,
    isDefault: t.id === templateId ? nextState : false,
  }));
}

export function removePlanTemplate(
  templates: PlanTemplate[],
  templateId: string,
): PlanTemplate[] {
  return templates.filter((t) => t.id !== templateId);
}

/**
 * Determines whether a default template should auto-populate `targetDate`.
 * Safely no-ops when no default template exists, tasks already exist, or date was already initialized.
 */
export function shouldAutoApplyDefaultTemplate(params: {
  defaultTemplate: PlanTemplate | null;
  existingTasksCount: number;
  targetDate: string;
  autoAppliedDates: string[];
}): boolean {
  const { defaultTemplate, existingTasksCount, targetDate, autoAppliedDates } = params;
  if (!defaultTemplate || defaultTemplate.tasks.length === 0) return false;
  if (existingTasksCount > 0) return false;
  if (!targetDate || autoAppliedDates.includes(targetDate)) return false;
  return true;
}
