import { supabase } from '@/lib/supabase';
import { todayIso } from '@/lib/supabase-helpers';
import { sortWidgetTasks, type WidgetLaunchTaskInput } from '@/stores/pomodoro-rules';

interface Timer23AndroidInterface {
  isNativeApp?: () => boolean;
  requestPinWidget?: () => string;
  syncWidgetTasks?: (payloadJson: string) => void;
  getWidgetStatus?: () => string;
  setKeepScreenAwake?: (keep: boolean) => void;
}

declare global {
  interface Window {
    Timer23Android?: Timer23AndroidInterface;
  }
}

export interface AndroidWidgetStatus {
  isNativeAndroid: boolean;
  canPin: boolean;
  widgetCount: number;
}

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://rqkgavwtdtunsctjclpm.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_o4DJ-nSwhjMZAd-pNJJiGw_hMHuLsJn';

function getBridge(): Timer23AndroidInterface | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.Timer23Android;
}

export function isRunningInsideTimer23Android(): boolean {
  try {
    return Boolean(getBridge()?.isNativeApp?.());
  } catch {
    return false;
  }
}

export function getAndroidWidgetStatus(): AndroidWidgetStatus {
  const bridge = getBridge();
  if (!bridge?.getWidgetStatus) {
    return { isNativeAndroid: false, canPin: false, widgetCount: 0 };
  }
  try {
    const parsed = JSON.parse(bridge.getWidgetStatus() || '{}') as {
      canPin?: boolean;
      widgetCount?: number;
    };
    return {
      isNativeAndroid: true,
      canPin: Boolean(parsed.canPin),
      widgetCount: Number(parsed.widgetCount) || 0,
    };
  } catch {
    return { isNativeAndroid: true, canPin: false, widgetCount: 0 };
  }
}

export async function syncAndroidWidgetTasks(
  tasks: WidgetLaunchTaskInput[],
  date = todayIso(),
): Promise<boolean> {
  const bridge = getBridge();
  if (!bridge?.syncWidgetTasks) return false;

  try {
    const { data } = await supabase.auth.getSession();
    const sorted = sortWidgetTasks(tasks).slice(0, 6).map((t, idx) => ({
      id: t.id,
      title: String(t.title || 'Study Task').trim() || 'Study Task',
      estimatedMinutes:
        typeof t.estimated_minutes === 'number' && Number.isFinite(t.estimated_minutes)
          ? Math.max(1, Math.round(t.estimated_minutes))
          : 25,
      status: t.status === 'completed' ? 'completed' : 'pending',
      order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : idx,
    }));

    const payload = JSON.stringify({
      date,
      updatedAt: Date.now(),
      supabaseUrl: SUPABASE_URL,
      supabaseAnonKey: SUPABASE_ANON_KEY,
      accessToken: data.session?.access_token ?? '',
      tasks: sorted,
    });
    bridge.syncWidgetTasks(payload);
    return true;
  } catch {
    return false;
  }
}

export function requestAndroidPinWidget(): { status: 'requested' | 'unsupported'; widgetCount: number } {
  const bridge = getBridge();
  if (!bridge?.requestPinWidget) {
    return { status: 'unsupported', widgetCount: 0 };
  }
  try {
    const parsed = JSON.parse(bridge.requestPinWidget() || '{}') as {
      status?: 'requested' | 'unsupported';
      widgetCount?: number;
    };
    return {
      status: parsed.status === 'requested' ? 'requested' : 'unsupported',
      widgetCount: Number(parsed.widgetCount) || 0,
    };
  } catch {
    return { status: 'unsupported', widgetCount: 0 };
  }
}

export function setNativeScreenKeepAwake(keep: boolean): void {
  try {
    getBridge()?.setKeepScreenAwake?.(keep);
  } catch {}
}
