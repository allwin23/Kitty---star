export type PomodoroSessionType = 'focus' | 'short_break' | 'long_break';

export interface PomodoroTaskDurationInput {
  id: string;
  estimated_minutes?: number | null;
  completed_minutes?: number | null;
  status?: string | null;
}

/**
 * Computes the Pomodoro duration in minutes from the selected task.
 * Uses remaining minutes when progress already exists, falling back to estimated_minutes (default 25m).
 */
export function getTaskPomodoroMinutes(
  task: Pick<PomodoroTaskDurationInput, 'estimated_minutes' | 'completed_minutes'> | null | undefined,
): number {
  if (!task) return 25;
  const estMins =
    typeof task.estimated_minutes === 'number' && Number.isFinite(task.estimated_minutes)
      ? Math.max(1, Math.round(task.estimated_minutes))
      : 25;
  const compMins =
    typeof task.completed_minutes === 'number' && Number.isFinite(task.completed_minutes)
      ? Math.max(0, Math.round(task.completed_minutes))
      : 0;
  const remaining = estMins - compMins;
  return remaining > 0 ? remaining : estMins;
}

/** Focus sessions cannot start without a selected task. Break sessions may start anytime. */
export function canStartPomodoroSession(
  sessionType: PomodoroSessionType,
  selectedTaskId: string | null | undefined,
): boolean {
  if (sessionType !== 'focus') return true;
  return typeof selectedTaskId === 'string' && selectedTaskId.trim().length > 0;
}

/** Keep phone/screen awake whenever Full-Screen Immersion Mode is on OR timer is actively running. */
export function shouldKeepScreenAwake(state: {
  isFullScreen: boolean;
  isRunning: boolean;
  isPaused: boolean;
}): boolean {
  return Boolean(state.isFullScreen || (state.isRunning && !state.isPaused));
}

export interface WidgetLaunchTaskInput {
  id: string;
  title?: string | null;
  status?: string | null;
  order?: number | null;
  estimated_minutes?: number | null;
  completed_minutes?: number | null;
}

/** Sorts pending tasks before completed tasks while preserving original plan order within each group. */
export function sortWidgetTasks<T extends WidgetLaunchTaskInput>(tasks: T[]): T[] {
  if (!Array.isArray(tasks) || tasks.length === 0) return [];
  return tasks
    .filter((t) => Boolean(t && typeof t.id === 'string' && t.id.length > 0))
    .slice()
    .sort((a, b) => {
      const aDone = a.status === 'completed' ? 1 : 0;
      const bDone = b.status === 'completed' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return (a.order ?? 0) - (b.order ?? 0);
    });
}

/** Resolves query-string task launch parameters for web widget -> Pomodoro Full-Screen handoff. */
export function resolveWebWidgetPomodoroLaunch(params: {
  taskId?: string | null;
  autoStart?: string | null;
  fullScreen?: string | null;
  tasks: WidgetLaunchTaskInput[];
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
