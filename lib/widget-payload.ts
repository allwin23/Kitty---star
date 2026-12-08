export interface WidgetTodoSourceTask {
  id: string;
  title: string;
  estimated_minutes?: number | null;
  status?: string | null;
  order?: number | null;
}

export interface WidgetTodoTask {
  id: string;
  title: string;
  estimatedMinutes: number;
  status: 'pending' | 'completed';
  order: number;
}

export interface PendingWidgetToggle {
  taskId: string;
  completed: boolean;
  timestamp: number;
}

/**
 * Sorts today's tasks so actionable pending tasks appear at the top of the home-screen widget,
 * followed by completed tasks, preserving task order within each group.
 */
export function buildWidgetTasksPayload(
  tasks: WidgetTodoSourceTask[],
  limit = 6,
): WidgetTodoTask[] {
  if (!Array.isArray(tasks) || tasks.length === 0) return [];

  const normalized: WidgetTodoTask[] = tasks
    .filter((t) => Boolean(t && typeof t.id === 'string' && t.id.length > 0))
    .map((t, idx) => ({
      id: t.id,
      title: String(t.title || 'Study Task').trim() || 'Study Task',
      estimatedMinutes:
        typeof t.estimated_minutes === 'number' && Number.isFinite(t.estimated_minutes)
          ? Math.max(1, Math.round(t.estimated_minutes))
          : 25,
      status: t.status === 'completed' ? 'completed' : 'pending',
      order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : idx,
    }));

  normalized.sort((a, b) => {
    const aDone = a.status === 'completed' ? 1 : 0;
    const bDone = b.status === 'completed' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return a.order - b.order;
  });

  return normalized.slice(0, Math.max(1, limit));
}

/**
 * Deduplicates buffered widget checkbox toggles by taskId, retaining the most recent action.
 */
export function deduplicatePendingToggles(rawJson: string | null | undefined): PendingWidgetToggle[] {
  if (!rawJson || typeof rawJson !== 'string') return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }

  if (!Array.isArray(parsed)) return [];

  const latestByTask = new Map<string, PendingWidgetToggle>();
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const taskId = typeof rec.taskId === 'string' ? rec.taskId : '';
    if (!taskId) continue;
    const completed = Boolean(rec.completed);
    const timestamp =
      typeof rec.timestamp === 'number' && Number.isFinite(rec.timestamp) ? rec.timestamp : 0;

    const existing = latestByTask.get(taskId);
    if (!existing || timestamp >= existing.timestamp) {
      latestByTask.set(taskId, { taskId, completed, timestamp });
    }
  }

  return Array.from(latestByTask.values());
}

/**
 * Resolves widget deep-link auto-start parameters for Pomodoro focus sessions.
 */
export function resolveWidgetPomodoroLaunch(params: {
  taskId?: string;
  autoStart?: string;
  fullScreen?: string;
  tasks: { id: string; status?: string | null }[];
}): {
  shouldAutoStart: boolean;
  shouldOpenFullScreen: boolean;
  resolvedTaskId: string | null;
} {
  const shouldAutoStart = params.autoStart === '1' || params.autoStart === 'true';
  const shouldOpenFullScreen = params.fullScreen === '1' || params.fullScreen === 'true';

  if (!Array.isArray(params.tasks) || params.tasks.length === 0) {
    return {
      shouldAutoStart: false,
      shouldOpenFullScreen: false,
      resolvedTaskId: null,
    };
  }

  const pendingTasks = params.tasks.filter((t) => t.status !== 'completed');
  const requested = params.taskId
    ? params.tasks.find((t) => t.id === params.taskId && t.status !== 'completed')
    : undefined;

  const resolvedTaskId = requested?.id ?? pendingTasks[0]?.id ?? null;

  return {
    shouldAutoStart: shouldAutoStart && resolvedTaskId !== null,
    shouldOpenFullScreen: shouldOpenFullScreen && resolvedTaskId !== null,
    resolvedTaskId,
  };
}
