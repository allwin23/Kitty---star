import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Clock, Flame, Hourglass } from 'lucide-react-native';
import { StarryBeigeBackdrop } from '@/components/ui/starry-beige-backdrop';
import { formatHoursLabel, formatHoursRatio } from '@/frontend/src/lib/format-hours';
import { neuCardStyle, neuRaisedSmStyle } from '@/theme';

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
 * Compact 4-tile Home Progress Bar matching `frontend/src/components/ui/HomeStatsBar.tsx`:
 * #FFEFC4 warm well card with animated StarryBeigeBackdrop (blue-outlined dark-beige & blue stars)
 * behind 4 raised neumorphic #FFF6DC summary tiles.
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
      valueColor: '#B84208',
      iconBg: '#FFE4CE',
      iconColor: '#B84208',
      iconBorder: 'transparent',
      Icon: Hourglass,
      fillIcon: false,
    },
    {
      label: 'TOTAL HOURS',
      value: formatHoursLabel(totalMinutes),
      valueColor: '#063B54',
      iconBg: '#FFEFC4',
      iconColor: '#086288',
      iconBorder: 'rgba(6, 59, 84, 0.12)',
      Icon: Clock,
      fillIcon: false,
    },
    {
      label: 'APPROVED DAYS',
      value: `${approvedDays} ${approvedDays === 1 ? 'day' : 'days'}`,
      valueColor: '#063B54',
      iconBg: '#DAF3E9',
      iconColor: '#187958',
      iconBorder: 'transparent',
      Icon: CheckCircle2,
      fillIcon: false,
    },
    {
      label: 'STREAK',
      value: `${streak} ${streak === 1 ? 'day' : 'days'}`,
      valueColor: '#063B54',
      iconBg: '#FFE4CE',
      iconColor: '#B84208',
      iconBorder: 'transparent',
      Icon: Flame,
      fillIcon: true,
    },
  ];

  return (
    <View style={styles.outerCard}>
      <StarryBeigeBackdrop outlineBeigeStars />
      <View style={styles.gridRow}>
        {cells.map((cell) => {
          const Icon = cell.Icon;
          return (
            <View key={cell.label} style={styles.cell}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: cell.iconBg,
                    borderColor: cell.iconBorder,
                    borderWidth: cell.iconBorder === 'transparent' ? 0 : 1,
                  },
                ]}
              >
                <Icon
                  size={15}
                  color={cell.iconColor}
                  fill={cell.fillIcon ? cell.iconColor : 'none'}
                  strokeWidth={2.2}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.labelText} numberOfLines={1}>
                  {cell.label}
                </Text>
                <Text style={[styles.valueText, { color: cell.valueColor }]} numberOfLines={1}>
                  {cell.value}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerCard: {
    ...neuCardStyle,
    backgroundColor: '#FFEFC4',
    padding: 12,
    position: 'relative',
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    zIndex: 10,
  },
  cell: {
    ...neuRaisedSmStyle,
    width: '48%',
    flexGrow: 1,
    borderColor: 'rgba(8, 98, 136, 0.16)',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  labelText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2E5E76',
    letterSpacing: 0.5,
  },
  valueText: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
});
