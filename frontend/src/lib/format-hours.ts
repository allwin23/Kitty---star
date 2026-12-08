/**
 * Converts study duration in minutes into a clean rounded hour number (up to 2 decimals).
 */
export function minutesToHoursNumber(minutes: number | null | undefined): number {
  const safeMins = typeof minutes === 'number' && Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  return Number((safeMins / 60).toFixed(2));
}

/** Compact hours string for KPI tiles (e.g. "0h", "0.5h", "2.25h"). */
export function formatHoursShort(minutes: number | null | undefined): string {
  return `${minutesToHoursNumber(minutes)}h`;
}

/** Readable hours label (e.g. "0 hrs", "1 hr", "1.5 hrs"). */
export function formatHoursLabel(minutes: number | null | undefined): string {
  const hrs = minutesToHoursNumber(minutes);
  return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`;
}

/** Completed / total hours ratio (e.g. "1.5 / 3 hrs"). */
export function formatHoursRatio(
  completedMinutes: number | null | undefined,
  totalMinutes: number | null | undefined,
): string {
  const compH = minutesToHoursNumber(completedMinutes);
  const totH = minutesToHoursNumber(totalMinutes);
  return `${compH} / ${totH} hrs`;
}
