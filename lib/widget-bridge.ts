import { NativeModules, Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { todayIso } from '@/lib/supabase-helpers';
import { plannerService } from '@/services/backend';
import { getCurrentPlan } from '@/services/planner-read.service';
import {
  buildWidgetTasksPayload,
  deduplicatePendingToggles,
  type WidgetTodoSourceTask,
} from '@/lib/widget-payload';

interface NativeTodoWidgetBridge {
  syncTasks?: (payloadJson: string) => Promise<boolean>;
  consumePendingToggles?: () => Promise<string>;
  getWidgetStatus?: () => Promise<{ canPin: boolean; widgetCount: number }>;
  requestPinWidget?: () => Promise<{ status: 'requested' | 'unsupported'; widgetCount: number }>;
}

const TodoWidgetBridge: NativeTodoWidgetBridge | undefined = NativeModules?.TodoWidgetBridge;

export interface WidgetSupportStatus {
  supported: boolean;
  canPin: boolean;
  widgetCount: number;
}

export interface PinWidgetResult {
  status: 'requested' | 'unsupported';
  widgetCount: number;
}

export async function syncTodoWidgetTasks(
  tasks: WidgetTodoSourceTask[],
  dateStr = todayIso(),
): Promise<boolean> {
  if (Platform.OS !== 'android' || !TodoWidgetBridge?.syncTasks) {
    return false;
  }

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const payload = {
      dateStr,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
      accessToken: session?.access_token || '',
      tasks: buildWidgetTasksPayload(tasks),
    };

    return await TodoWidgetBridge.syncTasks(JSON.stringify(payload));
  } catch (err) {
    console.warn('[WidgetBridge] Failed to sync tasks to home-screen widget:', err);
    return false;
  }
}

export async function reconcilePendingWidgetToggles(): Promise<number> {
  if (Platform.OS !== 'android' || !TodoWidgetBridge?.consumePendingToggles) {
    return 0;
  }

  try {
    const raw = await TodoWidgetBridge.consumePendingToggles();
    const toggles = deduplicatePendingToggles(raw);
    if (toggles.length === 0) return 0;

    let synced = 0;
    for (const toggle of toggles) {
      try {
        await plannerService.updateTask(toggle.taskId, {
          status: toggle.completed ? 'completed' : 'pending',
        });
        synced += 1;
      } catch (err) {
        console.warn('[WidgetBridge] Failed to reconcile toggle for task:', toggle.taskId, err);
      }
    }
    return synced;
  } catch (err) {
    console.warn('[WidgetBridge] Failed to consume pending widget toggles:', err);
    return 0;
  }
}

export async function refreshWidgetFromCurrentPlan(dateStr = todayIso()): Promise<boolean> {
  try {
    const plan = (await getCurrentPlan(dateStr)) as {
      current_tasks?: WidgetTodoSourceTask[];
    } | null;
    const tasks = Array.isArray(plan?.current_tasks) ? plan.current_tasks : [];
    return await syncTodoWidgetTasks(tasks, dateStr);
  } catch (err) {
    console.warn('[WidgetBridge] Failed to refresh widget from current plan:', err);
    return false;
  }
}

export async function getWidgetSupportStatus(): Promise<WidgetSupportStatus> {
  if (Platform.OS !== 'android' || !TodoWidgetBridge?.getWidgetStatus) {
    return { supported: false, canPin: false, widgetCount: 0 };
  }

  try {
    const status = await TodoWidgetBridge.getWidgetStatus();
    return {
      supported: true,
      canPin: Boolean(status?.canPin),
      widgetCount: Number(status?.widgetCount ?? 0),
    };
  } catch (err) {
    console.warn('[WidgetBridge] Failed to read widget status:', err);
    return { supported: false, canPin: false, widgetCount: 0 };
  }
}

export async function requestPinTodoWidget(): Promise<PinWidgetResult> {
  if (Platform.OS !== 'android' || !TodoWidgetBridge?.requestPinWidget) {
    return { status: 'unsupported', widgetCount: 0 };
  }

  try {
    await refreshWidgetFromCurrentPlan();
    return await TodoWidgetBridge.requestPinWidget();
  } catch (err) {
    console.warn('[WidgetBridge] Failed to request pin widget:', err);
    return { status: 'unsupported', widgetCount: 0 };
  }
}
