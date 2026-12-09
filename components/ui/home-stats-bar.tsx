import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Clock, Flame, Timer } from 'lucide-react-native';
import { StarryBeigeBackdrop } from '@/components/ui/starry-beige-backdrop';
import { formatHoursLabel, formatHoursRatio } from '@/frontend/src/lib/format-hours';

interface PlanTaskHours {
  completed_minutes?: number | null;
  estimated_minutes?: number | null;
}

export interface HomeStatsBarProps {
  todayTasks: PlanTaskHours[];
  totalMinutes: number;
  approvedDays: number;
  streak: number;
}

/**
 * Compact 4-tile Home Progress Bar showing Today (Done/Plan), Total Hours, Approved Days, and Streak.
 * Uses StarryBeigeBackdrop with blue-outlined dark-beige stars over #FFEFC4 well surface.
 */
export function HomeStatsBar({
  todayTasks,
  totalMinutes,
  approvedDays,
  streak,
}: HomeStatsBarProps) {
  const todayCompletedMins = todayTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.completed_minutes) || 0),
    0,
  );
  const todayPlannedMins = todayTasks.reduce(
    (sum, t) => sum + Math.max(0, Number(t.estimated_minutes) || 0),
    0,
  );

  const cells = [
    {
      label: 'TODAY DONE / PLAN',
      value: formatHoursRatio(todayCompletedMins, todayPlannedMins),
      icon: Timer,
    },
    {
      label: 'TOTAL HOURS',
      value: formatHoursLabel(totalMinutes),
      icon: Clock,
    },
    {
      label: 'APPROVED DAYS',
      value: String(approvedDays),
      icon: CheckCircle2,
    },
    {
      label: 'DAY STREAK',
      value: `${streak}d`,
      icon: Flame,
    },
  ];

  return (
    <View style={styles.outerCard}>
      <StarryBeigeBackdrop outlineBeigeStars />
      <View style={styles.gridRow}>
        {cells.map((cell) => {
          const Icon = cell.icon;
          return (
            <View key={cell.label} style={styles.cell}>
              <View style={styles.iconRow}>
                <View style={styles.iconBox}>
                  <Icon size={13} color="#086288" strokeWidth={2.3} />
                </View>
                <Text style={styles.labelText} numberOfLines={1}>
                  {cell.label}
                </Text>
              </View>
              <Text style={styles.valueText} numberOfLines={1}>
                {cell.value}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerCard: {
    backgroundColor: '#FFEFC4',
    borderColor: 'rgba(6, 59, 84, 0.14)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    zIndex: 10,
  },
  cell: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(6, 59, 84, 0.10)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 5,
    elevation: 2,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#F2DFAC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2E5E76',
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  valueText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#063B54',
    fontVariant: ['tabular-nums'],
  },
});
