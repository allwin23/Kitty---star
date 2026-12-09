/**
 * Statistics feature — reusable UI components.
 *
 * All components are purely presentational.  Data is passed in via props.
 * No backend calls happen inside components.
 */

import React from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Droplets,
  FileText,
  Flame,
  HelpCircle,
  Layers,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react-native';

import { Card, Loading, ErrorState, EmptyState } from '@/components/ui';
import { formatHoursLabel } from '@/frontend/src/lib/format-hours';
import { palette, radius, spacing } from '@/theme';
import type {
  DailyActivityRow,
  DailyReportRow,
  UserAchievementRow,
  AccountabilityStats,
  PomodoroStats,
  TimeFilter,
} from '@/services/statistics.service';

function usePalette() {
  return palette;
}

// ─── PartnerToggle ─────────────────────────────────────────────────────────────

export interface PartnerToggleProps {
  viewingPartner: boolean;
  hasPartner: boolean;
  onToggle: (viewingPartner: boolean) => void;
}

export function PartnerToggle({ viewingPartner, hasPartner, onToggle }: PartnerToggleProps) {
  const palette = usePalette();
  const options: { label: string; value: boolean }[] = [
    { label: 'My Statistics', value: false },
    { label: 'Partner Statistics', value: true },
  ];

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: '#064D6B',
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: 'rgba(255, 239, 196, 0.20)',
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((opt) => {
        const active = viewingPartner === opt.value;
        const disabled = opt.value && !hasPartner;
        return (
          <Pressable
            key={String(opt.value)}
            onPress={() => !disabled && onToggle(opt.value)}
            style={{
              flex: 1,
              paddingVertical: 7,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.full,
              alignItems: 'center',
              backgroundColor: active ? '#FFF6DC' : 'transparent',
              opacity: disabled ? 0.4 : 1,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '800',
                color: active ? '#086288' : '#FFEFC4',
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── TimeFilter ────────────────────────────────────────────────────────────────

export interface TimeFilterBarProps {
  value: TimeFilter;
  onChange: (v: TimeFilter) => void;
}

const TIME_FILTERS: { label: string; value: TimeFilter }[] = [
  { label: 'Today', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: 'All Time', value: 'all' },
];

export function TimeFilterBar({ value, onChange }: TimeFilterBarProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: '#064D6B',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 239, 196, 0.20)',
        padding: 5,
        gap: 5,
      }}
    >
      {TIME_FILTERS.map((f) => {
        const active = f.value === value;
        return (
          <Pressable
            key={f.value}
            onPress={() => onChange(f.value)}
            style={{
              flex: 1,
              paddingVertical: 7,
              borderRadius: 12,
              alignItems: 'center',
              backgroundColor: active ? '#FFF6DC' : 'transparent',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: active ? '800' : '600',
                color: active ? '#086288' : '#FFEFC4',
              }}
            >
              {f.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── MetricCard ────────────────────────────────────────────────────────────────

export interface MetricCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  emoji?: string;
  valueColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function MetricCard({ label, value, icon, emoji, valueColor, style }: MetricCardProps) {
  const palette = usePalette();
  return (
    <View
      style={[
        {
          flex: 1,
          minWidth: 90,
          backgroundColor: '#FFEFC4',
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: 'rgba(6, 59, 84, 0.10)',
          padding: spacing.sm,
          alignItems: 'center',
          gap: 5,
        },
        style,
      ]}
    >
      {icon ? (
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 9,
            backgroundColor: '#FFF6DC',
            borderWidth: 1,
            borderColor: 'rgba(6, 59, 84, 0.10)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </View>
      ) : emoji ? (
        <Text style={{ fontSize: 18 }}>{emoji}</Text>
      ) : null}
      <Text
        style={{
          fontSize: 20,
          fontWeight: '800',
          color: valueColor ?? palette.primary,
          fontVariant: ['tabular-nums'],
        }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text
        style={{ fontSize: 11, fontWeight: '700', color: palette.mutedText, textAlign: 'center' }}
        numberOfLines={2}
      >
        {label}
      </Text>
    </View>
  );
}

// ─── StatisticsSection ─────────────────────────────────────────────────────────

export interface StatisticsSectionProps {
  title: string;
  icon?: React.ReactNode;
  emoji?: string;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function StatisticsSection({
  title,
  icon,
  emoji,
  isLoading,
  error,
  onRetry,
  children,
  style,
}: StatisticsSectionProps) {
  const palette = usePalette();
  return (
    <Card style={style}>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              width: 3,
              height: 18,
              borderRadius: 99,
              backgroundColor: '#086288',
            }}
          />
          {icon}
          <Text style={{ color: palette.text, fontWeight: '800', fontSize: 15 }}>
            {!icon && emoji ? `${emoji}  ` : ''}
            {title}
          </Text>
        </View>
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : (
          children
        )}
      </View>
    </Card>
  );
}

// ─── MetricGrid ────────────────────────────────────────────────────────────────

export interface MetricGridProps {
  metrics: {
    label: string;
    value: string | number;
    icon?: React.ReactNode;
    emoji?: string;
    valueColor?: string;
  }[];
}

export function MetricGrid({ metrics }: MetricGridProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
      }}
    >
      {metrics.map((m) => (
        <MetricCard
          key={m.label}
          label={m.label}
          value={m.value}
          icon={m.icon}
          emoji={m.emoji}
          valueColor={m.valueColor}
          style={{ minWidth: '30%' }}
        />
      ))}
    </View>
  );
}

// ─── OverviewSection ───────────────────────────────────────────────────────────

export interface OverviewSectionProps {
  userStats: {
    total_minutes: number;
    total_pomodoros: number;
    current_streak: number;
    longest_streak: number;
    xp: number;
    level: number;
    approved_days: number;
    rejected_days: number;
  } | null;
  achievements: UserAchievementRow[];
  activityRows: DailyActivityRow[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function OverviewSection({
  userStats,
  achievements,
  activityRows,
  isLoading,
  error,
  onRetry,
}: OverviewSectionProps) {
  const overviewIcon = <BarChart3 size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading && !userStats)
    return <StatisticsSection title="Overview" icon={overviewIcon} isLoading />;
  if (error && !userStats)
    return <StatisticsSection title="Overview" icon={overviewIcon} error={error} onRetry={onRetry} />;
  if (!userStats) {
    return (
      <StatisticsSection title="Overview" icon={overviewIcon}>
        <EmptyState title="No data yet" description="Start studying to see your stats." />
      </StatisticsSection>
    );
  }

  const filteredMinutes = activityRows.reduce((s, r) => s + r.study_minutes, 0);
  const isFiltered = activityRows.length > 0;
  const displayMinutes = isFiltered ? filteredMinutes : userStats.total_minutes;
  const displayXP = userStats.xp;

  const metrics = [
    {
      label: 'Study Minutes',
      value: displayMinutes,
      icon: <Clock size={14} color="#086288" />,
    },
    {
      label: 'Study Hours',
      value: formatHoursLabel(displayMinutes),
      icon: <TrendingUp size={14} color="#086288" />,
    },
    {
      label: 'Current Streak',
      value: `${userStats.current_streak}d`,
      icon: <Flame size={14} color="#086288" />,
      valueColor: '#086288',
    },
    {
      label: 'Best Streak',
      value: `${userStats.longest_streak}d`,
      icon: <Star size={14} color="#086288" />,
      valueColor: '#063B54',
    },
    { label: 'XP Earned', value: displayXP, icon: <Sparkles size={14} color="#086288" /> },
    { label: 'Level', value: userStats.level, icon: <Award size={14} color="#086288" /> },
    {
      label: 'Achievements',
      value: achievements.length,
      icon: <Trophy size={14} color="#086288" />,
      valueColor: '#063B54',
    },
    {
      label: 'Approved Days',
      value: userStats.approved_days,
      icon: <CheckCircle2 size={14} color="#187958" />,
      valueColor: '#187958',
    },
  ];

  return (
    <StatisticsSection title="Overview" icon={overviewIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── AccountabilitySection ────────────────────────────────────────────────────

export interface AccountabilitySectionProps {
  stats: AccountabilityStats | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function AccountabilitySection({
  stats,
  isLoading,
  error,
  onRetry,
}: AccountabilitySectionProps) {
  const accIcon = <ShieldCheck size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading && !stats)
    return <StatisticsSection title="Accountability" icon={accIcon} isLoading />;
  if (error && !stats)
    return (
      <StatisticsSection title="Accountability" icon={accIcon} error={error} onRetry={onRetry} />
    );
  if (!stats || stats.daysSubmitted === 0) {
    return (
      <StatisticsSection title="Accountability" icon={accIcon}>
        <EmptyState
          title="No submissions yet"
          description="Submit a day to see accountability stats."
        />
      </StatisticsSection>
    );
  }

  const metrics = [
    { label: 'Days Submitted', value: stats.daysSubmitted, icon: <Calendar size={14} color="#086288" /> },
    {
      label: 'Partner Approvals',
      value: stats.partnerApprovals,
      icon: <ThumbsUp size={14} color="#187958" />,
      valueColor: '#187958',
    },
    {
      label: 'Partner Rejections',
      value: stats.partnerRejections,
      icon: <ThumbsDown size={14} color="#B43228" />,
      valueColor: '#B43228',
    },
    {
      label: 'Avg Completion',
      value: `${stats.avgCompletionPct}%`,
      icon: <TrendingUp size={14} color="#086288" />,
    },
    { label: 'Tasks Planned', value: stats.tasksPlanned, icon: <ClipboardList size={14} color="#086288" /> },
    { label: 'Tasks Done', value: stats.tasksCompleted, icon: <CheckCircle2 size={14} color="#187958" /> },
    {
      label: 'Approval Rate',
      value: `${stats.submissionRate}%`,
      icon: <Target size={14} color="#086288" />,
    },
  ];

  return (
    <StatisticsSection title="Accountability" icon={accIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── PomodoroSection ──────────────────────────────────────────────────────────

export interface PomodoroSectionProps {
  stats: PomodoroStats | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function PomodoroSection({ stats, isLoading, error, onRetry }: PomodoroSectionProps) {
  const focusIcon = <Clock size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading && !stats) return <StatisticsSection title="Focus Hours" icon={focusIcon} isLoading />;
  if (error && !stats)
    return <StatisticsSection title="Focus Hours" icon={focusIcon} error={error} onRetry={onRetry} />;
  if (!stats || stats.focusMinutes === 0) {
    return (
      <StatisticsSection title="Focus Hours" icon={focusIcon}>
        <EmptyState
          title="No focus hours yet"
          description="Complete a focus session to log hours."
        />
      </StatisticsSection>
    );
  }

  const metrics = [
    { label: 'Focus Hours', value: formatHoursLabel(stats.focusMinutes), icon: <Clock size={14} color="#086288" /> },
    { label: 'Focus Minutes', value: `${stats.focusMinutes}m`, icon: <Zap size={14} color="#086288" /> },
    { label: 'Avg/Day', value: `${stats.avgSessionMinutes}m`, icon: <BarChart3 size={14} color="#086288" /> },
    ...(stats.mostProductiveDay
      ? [
          {
            label: 'Best Day',
            value: format(new Date(stats.mostProductiveDay), 'dd MMM'),
            icon: <Trophy size={14} color="#086288" />,
          },
        ]
      : []),
  ];

  return (
    <StatisticsSection title="Focus Hours" icon={focusIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── PYQSection ───────────────────────────────────────────────────────────────

export interface PYQSectionProps {
  stats: {
    total_tests: number;
    total_questions: number;
    correct_answers: number;
    wrong_answers: number;
    accuracy: number;
    best_score: number;
    today_tests: number;
    today_questions: number;
  } | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function PYQSection({ stats, isLoading, error, onRetry }: PYQSectionProps) {
  const pyqIcon = <BookOpen size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading && !stats) return <StatisticsSection title="PYQ Practice" icon={pyqIcon} isLoading />;
  if (error && !stats)
    return <StatisticsSection title="PYQ Practice" icon={pyqIcon} error={error} onRetry={onRetry} />;
  if (!stats || stats.total_tests === 0) {
    return (
      <StatisticsSection title="PYQ Practice" icon={pyqIcon}>
        <EmptyState
          title="No tests yet"
          description="Attempt a PYQ test to see your performance."
        />
      </StatisticsSection>
    );
  }

  const metrics = [
    { label: 'Tests Attempted', value: stats.total_tests, icon: <FileText size={14} color="#086288" /> },
    { label: 'Questions', value: stats.total_questions, icon: <HelpCircle size={14} color="#086288" /> },
    {
      label: 'Correct',
      value: stats.correct_answers,
      icon: <CheckCircle2 size={14} color="#187958" />,
      valueColor: '#187958',
    },
    {
      label: 'Wrong',
      value: stats.wrong_answers,
      icon: <XCircle size={14} color="#B43228" />,
      valueColor: '#B43228',
    },
    {
      label: 'Accuracy',
      value: `${stats.accuracy.toFixed(1)}%`,
      icon: <Target size={14} color="#086288" />,
    },
    { label: 'Best Score', value: `${stats.best_score.toFixed(0)}%`, icon: <Trophy size={14} color="#086288" /> },
  ];

  return (
    <StatisticsSection title="PYQ Practice" icon={pyqIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── FlashcardSection ─────────────────────────────────────────────────────────

export interface FlashcardSectionProps {
  scheduleStats: {
    totalCards: number;
    dueCards: number;
    avgIntervalDays: number;
    longestIntervalDays: number;
    avgEaseFactor: number;
  } | null;
  reviewsCount: number;
  userStats?: {
    xp: number;
    level: number;
  } | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function FlashcardSection({
  scheduleStats,
  reviewsCount,
  userStats,
  isLoading,
  error,
  onRetry,
}: FlashcardSectionProps) {
  const fcIcon = <Layers size={16} color="#086288" strokeWidth={2.3} />;
  const hasData =
    scheduleStats &&
    (scheduleStats.totalCards > 0 || reviewsCount > 0 || scheduleStats.dueCards > 0);

  if (isLoading) return <StatisticsSection title="Flashcards" icon={fcIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Flashcards" icon={fcIcon} error={error} onRetry={onRetry} />;
  if (!hasData) {
    return (
      <StatisticsSection title="Flashcards" icon={fcIcon}>
        <EmptyState
          title="No flashcards reviewed"
          description="Review or create flashcards to see stats."
        />
      </StatisticsSection>
    );
  }

  const metrics = [
    { label: 'Total Cards', value: scheduleStats.totalCards, icon: <Layers size={14} color="#086288" /> },
    { label: 'Reviewed Today', value: reviewsCount, icon: <RefreshCw size={14} color="#086288" /> },
    {
      label: 'Cards Due',
      value: scheduleStats.dueCards,
      icon: <Calendar size={14} color="#086288" />,
      valueColor: scheduleStats.dueCards > 0 ? '#086288' : undefined,
    },
    {
      label: 'Avg Interval',
      value: `${scheduleStats.avgIntervalDays}d`,
      icon: <BarChart3 size={14} color="#086288" />,
    },
    {
      label: 'Max Interval',
      value: `${scheduleStats.longestIntervalDays}d`,
      icon: <Star size={14} color="#086288" />,
    },
    {
      label: 'Ease Factor',
      value: scheduleStats.avgEaseFactor.toFixed(1),
      icon: <Target size={14} color="#086288" />,
    },
    {
      label: 'XP Level',
      value: `Level ${userStats?.level ?? 1}`,
      icon: <Award size={14} color="#086288" />,
    },
    {
      label: 'Total XP',
      value: `${userStats?.xp ?? 0} XP`,
      icon: <Sparkles size={14} color="#187958" />,
      valueColor: '#187958',
    },
  ];

  return (
    <StatisticsSection title="Flashcards" icon={fcIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── VocabularySection ────────────────────────────────────────────────────────

export interface VocabularySectionProps {
  stats: {
    today_words: number;
    total_words: number;
    current_streak: number;
  } | null;
  activityRows: DailyActivityRow[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function VocabularySection({
  stats,
  activityRows,
  isLoading,
  error,
  onRetry,
}: VocabularySectionProps) {
  const vocabIcon = <BookOpen size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Vocabulary" icon={vocabIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Vocabulary" icon={vocabIcon} error={error} onRetry={onRetry} />;
  if (!stats || stats.total_words === 0) {
    return (
      <StatisticsSection title="Vocabulary" icon={vocabIcon}>
        <EmptyState title="No words learned" description="Learn vocabulary words to see stats." />
      </StatisticsSection>
    );
  }

  const wordsInFilter = activityRows.reduce((s, r) => s + r.vocabulary_words, 0);

  const metrics = [
    { label: 'Words Learned', value: stats.total_words, icon: <BookOpen size={14} color="#086288" /> },
    {
      label: 'Vocab Streak',
      value: `${stats.current_streak}d`,
      icon: <Flame size={14} color="#086288" />,
      valueColor: '#086288',
    },
    { label: 'Today', value: stats.today_words, icon: <Calendar size={14} color="#086288" /> },
    {
      label: 'In Period',
      value: wordsInFilter,
      icon: <TrendingUp size={14} color="#086288" />,
    },
  ];

  return (
    <StatisticsSection title="Vocabulary" icon={vocabIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── GrammarSection ───────────────────────────────────────────────────────────

export interface GrammarSectionProps {
  stats: {
    total_questions: number;
    today_questions: number;
    today_correct: number;
    accuracy: number;
  } | null;
  topicBreakdown: { topic: string; attempts: number }[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function GrammarSection({
  stats,
  topicBreakdown,
  isLoading,
  error,
  onRetry,
}: GrammarSectionProps) {
  const palette = usePalette();
  const grammarIcon = <PenLine size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Grammar" icon={grammarIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Grammar" icon={grammarIcon} error={error} onRetry={onRetry} />;
  if (!stats || stats.total_questions === 0) {
    return (
      <StatisticsSection title="Grammar" icon={grammarIcon}>
        <EmptyState title="No quizzes yet" description="Complete grammar quizzes to see stats." />
      </StatisticsSection>
    );
  }

  const metrics = [
    { label: 'Questions', value: stats.total_questions, icon: <HelpCircle size={14} color="#086288" /> },
    { label: 'Accuracy', value: `${stats.accuracy.toFixed(1)}%`, icon: <Target size={14} color="#086288" /> },
    { label: 'Today', value: stats.today_questions, icon: <Calendar size={14} color="#086288" /> },
    {
      label: 'Topics Covered',
      value: topicBreakdown.length,
      icon: <BookOpen size={14} color="#086288" />,
    },
  ];

  return (
    <StatisticsSection title="Grammar" icon={grammarIcon}>
      <MetricGrid metrics={metrics} />
      {topicBreakdown.length > 0 ? (
        <View style={{ gap: 4, marginTop: spacing.xs }}>
          <Text style={{ color: palette.mutedText, fontSize: 12, fontWeight: '600' }}>Topics</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {topicBreakdown.slice(0, 8).map((t) => (
              <View
                key={t.topic}
                style={{
                  backgroundColor: palette.background,
                  borderRadius: radius.sm,
                  borderWidth: 1,
                  borderColor: palette.border,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ color: palette.text, fontSize: 11 }}>
                  {t.topic} ×{t.attempts}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </StatisticsSection>
  );
}

// ─── WaterSection ─────────────────────────────────────────────────────────────

export interface WaterSectionProps {
  waterRows: {
    total_ml: number;
    goal_ml: number;
    goal_completed: boolean;
    current_streak: number;
    date: string;
  }[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function WaterSection({ waterRows, isLoading, error, onRetry }: WaterSectionProps) {
  const waterIcon = <Droplets size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Water Tracker" icon={waterIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Water Tracker" icon={waterIcon} error={error} onRetry={onRetry} />;
  if (waterRows.length === 0) {
    return (
      <StatisticsSection title="Water Tracker" icon={waterIcon}>
        <EmptyState
          title="No water logged"
          description="Log water intake to see hydration stats."
        />
      </StatisticsSection>
    );
  }

  const today = waterRows[0]; // rows sorted desc so index 0 is most recent
  const avgDailyMl =
    waterRows.length > 0
      ? Math.round(waterRows.reduce((s, r) => s + r.total_ml, 0) / waterRows.length)
      : 0;
  const goalCompletedCount = waterRows.filter((r) => r.goal_completed).length;
  const goalCompletionPct =
    waterRows.length > 0 ? Math.round((goalCompletedCount / waterRows.length) * 100) : 0;

  const metrics = [
    {
      label: "Today's Intake",
      value: `${today.total_ml}ml`,
      icon: <Droplets size={14} color="#086288" />,
    },
    { label: 'Avg Daily', value: `${avgDailyMl}ml`, icon: <BarChart3 size={14} color="#086288" /> },
    {
      label: 'Goal Completion',
      value: `${goalCompletionPct}%`,
      icon: <Target size={14} color="#086288" />,
    },
    {
      label: 'Hydration Streak',
      value: `${today.current_streak}d`,
      icon: <Flame size={14} color="#086288" />,
      valueColor: '#086288',
    },
    { label: 'Goal', value: `${today.goal_ml}ml`, icon: <CheckCircle2 size={14} color="#086288" /> },
    { label: 'Days Logged', value: waterRows.length, icon: <Calendar size={14} color="#086288" /> },
  ];

  return (
    <StatisticsSection title="Water Tracker" icon={waterIcon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── CalendarHeatmap ──────────────────────────────────────────────────────────

export interface CalendarHeatmapProps {
  activityRows: DailyActivityRow[];
}

export function CalendarHeatmap({ activityRows }: CalendarHeatmapProps) {
  const palette = usePalette();

  if (activityRows.length === 0) return null;

  // Sort ascending for display
  const sorted = [...activityRows].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={{ color: palette.mutedText, fontSize: 12, fontWeight: '600' }}>
        Activity Heatmap
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {sorted.map((row) => {
            const intensity = Math.min(row.study_minutes / 120, 1); // saturate at 2 hours
            const hasActivity =
              row.study_minutes > 0 ||
              row.pyq_tests > 0 ||
              row.vocabulary_words > 0 ||
              row.flashcards_reviewed > 0 ||
              row.grammar_questions > 0;
            const bg = hasActivity
              ? `rgba(8, 98, 136, ${0.22 + intensity * 0.78})`
              : '#FFEFC4';
            return (
              <View
                key={row.date}
                style={{
                  width: 28,
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: radius.sm,
                    backgroundColor: bg,
                    borderWidth: 1,
                    borderColor: palette.border,
                  }}
                />
                <Text style={{ fontSize: 8, color: palette.mutedText }}>
                  {format(new Date(row.date), 'dd')}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── DailyActivitySection ─────────────────────────────────────────────────────

export interface DailyActivitySectionProps {
  activityRows: DailyActivityRow[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function DailyActivitySection({
  activityRows,
  isLoading,
  error,
  onRetry,
}: DailyActivitySectionProps) {
  const palette = usePalette();

  const dailyIcon = <Calendar size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Daily Activity" icon={dailyIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Daily Activity" icon={dailyIcon} error={error} onRetry={onRetry} />;
  if (activityRows.length === 0) {
    return (
      <StatisticsSection title="Daily Activity" icon={dailyIcon}>
        <EmptyState title="No activity yet" description="Activity appears as you study." />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title="Daily Activity" icon={dailyIcon}>
      <CalendarHeatmap activityRows={activityRows} />

      <View style={{ gap: spacing.xs, marginTop: spacing.xs }}>
        {activityRows.slice(0, 10).map((row) => (
          <View
            key={row.date}
            style={{
              borderBottomColor: palette.border,
              borderBottomWidth: 1,
              paddingVertical: spacing.xs,
              gap: 4,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                {format(new Date(row.date), 'EEE, dd MMM')}
              </Text>
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 12 }}>
                +{row.xp_earned} XP
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {[
                row.study_minutes > 0 && formatHoursLabel(row.study_minutes),
                row.completed_tasks > 0 && `${row.completed_tasks} tasks`,
                row.flashcards_reviewed > 0 && `${row.flashcards_reviewed} cards`,
                row.vocabulary_words > 0 && `${row.vocabulary_words} words`,
                row.grammar_questions > 0 && `${row.grammar_questions} grammar`,
                row.pyq_tests > 0 && `${row.pyq_tests} tests`,
                row.water_ml > 0 && `${row.water_ml}ml water`,
              ]
                .filter(Boolean)
                .map((label, i) => (
                  <Text key={i} style={{ color: palette.mutedText, fontSize: 11 }}>
                    {label}
                  </Text>
                ))}
            </View>
          </View>
        ))}
      </View>
    </StatisticsSection>
  );
}

// ─── RecentReportsSection ─────────────────────────────────────────────────────

export interface RecentReportsSectionProps {
  reports: DailyReportRow[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function RecentReportsSection({
  reports,
  isLoading,
  error,
  onRetry,
}: RecentReportsSectionProps) {
  const palette = usePalette();
  const router = useRouter();

  const reportsIcon = <FileText size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Recent Reports" icon={reportsIcon} isLoading />;
  if (error)
    return <StatisticsSection title="Recent Reports" icon={reportsIcon} error={error} onRetry={onRetry} />;
  if (reports.length === 0) {
    return (
      <StatisticsSection title="Recent Reports" icon={reportsIcon}>
        <EmptyState
          title="No reports yet"
          description="Reports appear after your partner reviews a submission."
        />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title="Recent Reports" icon={reportsIcon}>
      <View style={{ gap: spacing.sm }}>
        {reports.slice(0, 5).map((r) => (
          <Pressable
            key={r.id}
            onPress={() =>
              router.push({
                pathname: '/(app)/accountability/report',
                params: { reportId: r.id },
              })
            }
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottomColor: palette.border,
                borderBottomWidth: 1,
                paddingVertical: spacing.xs,
              }}
            >
              <View style={{ gap: 2 }}>
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                  {format(new Date(r.date), 'EEE, dd MMM yyyy')}
                </Text>
                <Text style={{ color: palette.mutedText, fontSize: 11 }}>
                  {r.completed_tasks}/{r.planned_tasks} tasks · {formatHoursLabel(r.completed_minutes)} · +
                  {r.xp_earned} XP
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: r.approval_status === 'approved' ? '#16a34a' : '#dc2626',
                  borderWidth: 1,
                  borderColor: r.approval_status === 'approved' ? '#16a34a' : '#dc2626',
                  borderRadius: radius.sm,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  textTransform: 'capitalize',
                }}
              >
                {r.approval_status}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </StatisticsSection>
  );
}

// ─── AchievementsSection ──────────────────────────────────────────────────────

export interface AchievementsSectionProps {
  achievements: UserAchievementRow[];
  isLoading: boolean;
  error?: string | null;
}

export function AchievementsSection({ achievements, isLoading, error }: AchievementsSectionProps) {
  const palette = usePalette();
  const achIcon = <Trophy size={16} color="#086288" strokeWidth={2.3} />;
  if (isLoading) return <StatisticsSection title="Achievements" icon={achIcon} isLoading />;
  if (error) return <StatisticsSection title="Achievements" icon={achIcon} error={error} />;
  if (achievements.length === 0) {
    return (
      <StatisticsSection title="Achievements" icon={achIcon}>
        <EmptyState
          title="No achievements yet"
          description="Keep studying to unlock achievements."
        />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title={`Achievements (${achievements.length})`} icon={achIcon}>
      <View style={{ gap: spacing.xs }}>
        {achievements.map((a) => (
          <View
            key={a.id}
            style={{
              flexDirection: 'row',
              gap: spacing.sm,
              alignItems: 'center',
              borderBottomColor: palette.border,
              borderBottomWidth: 1,
              paddingVertical: spacing.xs,
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#FFEFC4',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Trophy size={17} color="#086288" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>
                {a.achievements?.name ?? '—'}
              </Text>
              <Text style={{ color: palette.mutedText, fontSize: 11 }}>
                {a.achievements?.description ?? ''}
              </Text>
            </View>
            <Text style={{ color: palette.mutedText, fontSize: 11 }}>
              {format(new Date(a.unlocked_at), 'dd MMM')}
            </Text>
          </View>
        ))}
      </View>
    </StatisticsSection>
  );
}
