export interface StudyCampaign {
  id: string;
  name: string;
  startDate: string; // yyyy-MM-dd
  endDate: string; // yyyy-MM-dd
  targetHours: number;
  targetApprovedDays: number;
  updatedAt: string;
}

export interface CampaignReportInput {
  user_id?: string;
  date: string;
  completed_minutes?: number | null;
  approval_status?: string | null;
}

export interface CampaignSessionInput {
  duration?: number | null;
  ended_at?: string | null;
  session_type?: string | null;
}

export interface CampaignTaskInput {
  completed_minutes?: number | null;
}

export interface CampaignProgressMetrics {
  completedMinutes: number;
  completedHours: number;
  targetHours: number;
  hoursRemaining: number;
  hoursCompletedPct: number;
  hoursLeftPct: number;
  approvedDaysDone: number;
  targetApprovedDays: number;
  approvedDaysRemaining: number;
  approvedDaysPct: number;
  approvedDaysLeftPct: number;
  overallCompletedPct: number;
  overallLeftPct: number;
  daysLeftInWindow: number;
  dailyHoursNeeded: number;
  isSuccess: boolean;
}

function toLocalDateStr(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp.slice(0, 10);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysInclusive(fromDate: string, toDate: string): number {
  const a = new Date(`${fromDate}T00:00:00Z`).getTime();
  const b = new Date(`${toDate}T00:00:00Z`).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.floor((b - a) / 86400000) + 1;
}

export function calculateCampaignProgress(params: {
  campaign: Pick<StudyCampaign, 'startDate' | 'endDate' | 'targetHours' | 'targetApprovedDays'>;
  reports: CampaignReportInput[];
  sessions?: CampaignSessionInput[];
  todayDate: string;
  todayTasks?: CampaignTaskInput[];
}): CampaignProgressMetrics {
  const { campaign, reports, sessions = [], todayDate, todayTasks = [] } = params;
  const { startDate, endDate } = campaign;
  const targetHours = Math.max(0, Number(campaign.targetHours) || 0);
  const targetApprovedDays = Math.max(0, Math.round(Number(campaign.targetApprovedDays) || 0));

  const reportMinsByDate = new Map<string, number>();
  let approvedDaysDone = 0;

  for (const rep of reports) {
    if (!rep?.date || rep.date < startDate || rep.date > endDate) continue;
    const mins = Math.max(0, Number(rep.completed_minutes) || 0);
    reportMinsByDate.set(rep.date, Math.max(reportMinsByDate.get(rep.date) ?? 0, mins));
    if (rep.approval_status === 'approved') {
      approvedDaysDone += 1;
    }
  }

  const sessionMinsByDate = new Map<string, number>();
  for (const sess of sessions) {
    if (sess.session_type && sess.session_type !== 'focus') continue;
    if (!sess.ended_at) continue;
    const sessDate = toLocalDateStr(sess.ended_at);
    if (sessDate < startDate || sessDate > endDate) continue;
    const dur = Math.max(0, Number(sess.duration) || 0);
    sessionMinsByDate.set(sessDate, (sessionMinsByDate.get(sessDate) ?? 0) + dur);
  }

  const allDates = new Set<string>([
    ...reportMinsByDate.keys(),
    ...sessionMinsByDate.keys(),
  ]);

  const todayInRange = todayDate >= startDate && todayDate <= endDate;
  const todayTaskMins = todayInRange
    ? todayTasks.reduce((sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0), 0)
    : 0;
  if (todayInRange) {
    allDates.add(todayDate);
  }

  let completedMinutes = 0;
  for (const d of allDates) {
    const repM = reportMinsByDate.get(d) ?? 0;
    const sessM = sessionMinsByDate.get(d) ?? 0;
    const extraToday = d === todayDate ? todayTaskMins : 0;
    completedMinutes += Math.max(repM, sessM, extraToday);
  }

  const completedHours = Number((completedMinutes / 60).toFixed(2));
  const hoursRemaining = Math.max(0, Number((targetHours - completedHours).toFixed(2)));

  const hoursCompletedPct =
    targetHours > 0 ? Math.min(100, Math.round((completedHours / targetHours) * 100)) : 100;
  const hoursLeftPct = Math.max(0, 100 - hoursCompletedPct);

  const approvedDaysRemaining = Math.max(0, targetApprovedDays - approvedDaysDone);
  const approvedDaysPct =
    targetApprovedDays > 0
      ? Math.min(100, Math.round((approvedDaysDone / targetApprovedDays) * 100))
      : 100;
  const approvedDaysLeftPct = Math.max(0, 100 - approvedDaysPct);

  let overallCompletedPct = 0;
  if (targetHours > 0 && targetApprovedDays > 0) {
    overallCompletedPct = Math.round((hoursCompletedPct + approvedDaysPct) / 2);
  } else if (targetHours > 0) {
    overallCompletedPct = hoursCompletedPct;
  } else if (targetApprovedDays > 0) {
    overallCompletedPct = approvedDaysPct;
  }
  const overallLeftPct = Math.max(0, 100 - overallCompletedPct);

  const effectiveStart = todayDate > startDate ? todayDate : startDate;
  const daysLeftInWindow = diffDaysInclusive(effectiveStart, endDate);
  const dailyHoursNeeded =
    hoursRemaining > 0 && daysLeftInWindow > 0
      ? Number((hoursRemaining / daysLeftInWindow).toFixed(2))
      : 0;

  const isSuccess =
    (targetHours > 0 || targetApprovedDays > 0) &&
    completedHours >= targetHours &&
    approvedDaysDone >= targetApprovedDays;

  return {
    completedMinutes,
    completedHours,
    targetHours,
    hoursRemaining,
    hoursCompletedPct,
    hoursLeftPct,
    approvedDaysDone,
    targetApprovedDays,
    approvedDaysRemaining,
    approvedDaysPct,
    approvedDaysLeftPct,
    overallCompletedPct,
    overallLeftPct,
    daysLeftInWindow,
    dailyHoursNeeded,
    isSuccess,
  };
}
