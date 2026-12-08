'use client';

import React from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import clsx from 'clsx';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Droplets,
  PenTool,
  Trophy,
  Zap,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Loading } from '@/components/ui/Loading';
import { formatHoursLabel, formatHoursRatio, formatHoursShort } from '@/lib/format-hours';
import type {
  AccountabilityStats,
  DailyActivityRow,
  DailyReportRow,
  PomodoroStats,
  TimeFilter,
  UserAchievementRow,
} from '@/services/statistics.service';

// ─── PartnerToggle ────────────────────────────────────────────────────────────

export interface PartnerToggleProps {
  viewingPartner: boolean;
  hasPartner: boolean;
  onToggle: (viewingPartner: boolean) => void;
}

export function PartnerToggle({
  viewingPartner,
  hasPartner,
  onToggle,
}: PartnerToggleProps) {
  const options: { label: string; value: boolean }[] = [
    { label: 'My Statistics', value: false },
    { label: 'Partner Statistics', value: true },
  ];

  return (
    <div className="neu-canvas-tray rounded-full p-1 inline-flex w-full sm:w-auto gap-1">
      {options.map((opt) => {
        const active = viewingPartner === opt.value;
        const disabled = opt.value && !hasPartner;
        return (
          <button
            key={String(opt.value)}
            type="button"
            disabled={disabled}
            onClick={() => !disabled && onToggle(opt.value)}
            className={clsx(
              'flex-1 sm:flex-initial px-4 py-1.5 rounded-full text-xs font-bold transition-all',
              active
                ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                : 'text-[var(--text-on-canvas)]/80 hover:text-[var(--text-on-canvas)]',
              disabled && 'opacity-40 cursor-not-allowed'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── TimeFilterBar ────────────────────────────────────────────────────────────

export interface TimeFilterBarProps {
  value: TimeFilter;
  onChange: (value: TimeFilter) => void;
}

const TIME_FILTERS: { label: string; value: TimeFilter }[] = [
  { label: 'Today', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
  { label: 'All Time', value: 'all' },
];

export function TimeFilterBar({ value, onChange }: TimeFilterBarProps) {
  return (
    <div className="grid grid-cols-4 gap-1.5 neu-canvas-tray p-1.5 rounded-[16px]">
      {TIME_FILTERS.map((f) => {
        const active = f.value === value;
        return (
          <button
            key={f.value}
            type="button"
            onClick={() => onChange(f.value)}
            className={clsx(
              'py-2 px-2 rounded-[12px] text-xs transition-all text-center',
              active
                ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] font-extrabold shadow-sm'
                : 'text-[var(--text-on-canvas)]/80 font-semibold hover:text-[var(--text-on-canvas)]'
            )}
          >
            {f.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── Shared Section & Metric Primitives ───────────────────────────────────────

export interface MetricItem {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  accent?: 'default' | 'signal' | 'success' | 'danger' | 'warning';
}

function accentColorClass(accent?: MetricItem['accent']): string {
  switch (accent) {
    case 'signal':
      return 'text-[var(--accent-signal-text)]';
    case 'success':
      return 'text-[var(--semantic-success)]';
    case 'danger':
      return 'text-[var(--semantic-danger)]';
    case 'warning':
      return 'text-[var(--semantic-warning)]';
    default:
      return 'text-[var(--text-primary)]';
  }
}

export function MetricGrid({
  metrics,
  columns = 'grid-cols-2 sm:grid-cols-3',
}: {
  metrics: MetricItem[];
  columns?: string;
}) {
  return (
    <div className={clsx('grid gap-2.5', columns)}>
      {metrics.map((m) => (
        <div
          key={m.label}
          className="neu-well rounded-[14px] p-3 flex flex-col items-center justify-center text-center gap-1 min-w-0"
        >
          {m.icon && <div className="mb-0.5">{m.icon}</div>}
          <div
            className={clsx(
              'text-lg sm:text-xl font-extrabold font-heading tabular leading-tight truncate max-w-full',
              accentColorClass(m.accent)
            )}
          >
            {m.value}
          </div>
          <div className="text-[11px] font-semibold text-[var(--text-muted)] leading-tight">
            {m.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export interface StatisticsSectionProps {
  title: string;
  icon?: React.ReactNode;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  children?: React.ReactNode;
}

export function StatisticsSection({
  title,
  icon,
  isLoading,
  error,
  onRetry,
  children,
}: StatisticsSectionProps) {
  return (
    <Card>
      <div className="flex items-center gap-2 mb-4">
        <span className="neu-section-bar bg-[var(--accent-tertiary)]" />
        {icon && <span className="text-[var(--accent-signal-text)]">{icon}</span>}
        <h2 className="text-base font-bold text-[var(--text-primary)] font-heading">
          {title}
        </h2>
      </div>
      {isLoading ? (
        <Loading message={`Loading ${title.toLowerCase()}...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : (
        children
      )}
    </Card>
  );
}

// ─── OverviewSection ──────────────────────────────────────────────────────────

export interface OverviewSectionProps {
  userStats: {
    total_minutes: number;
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
  accountInfo?: {
    name?: string | null;
    email?: string | null;
  } | null;
}

export function OverviewSection({
  userStats,
  achievements,
  activityRows,
  isLoading,
  error,
  onRetry,
  accountInfo,
}: OverviewSectionProps) {
  const icon = <BarChart3 className="w-4 h-4" />;
  if (isLoading && !userStats) {
    return <StatisticsSection title="Overview" icon={icon} isLoading />;
  }
  if (error && !userStats) {
    return <StatisticsSection title="Overview" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!userStats) {
    return (
      <StatisticsSection title="Overview" icon={icon}>
        <EmptyState title="No data yet" description="Start studying to see your stats." />
      </StatisticsSection>
    );
  }

  const filteredMinutes = activityRows.reduce((sum, r) => sum + r.study_minutes, 0);
  const isFiltered = activityRows.length > 0;
  const displayMinutes = isFiltered ? filteredMinutes : userStats.total_minutes;

  const metrics: MetricItem[] = [
    {
      label: 'Study Hours',
      value: formatHoursLabel(displayMinutes),
      accent: 'signal',
    },
    {
      label: 'All-Time Hours',
      value: formatHoursLabel(userStats.total_minutes),
    },
    {
      label: 'Current Streak',
      value: `${userStats.current_streak}d`,
      accent: 'signal',
    },
    {
      label: 'Best Streak',
      value: `${userStats.longest_streak}d`,
      accent: 'warning',
    },
    {
      label: 'XP Earned',
      value: userStats.xp,
    },
    {
      label: 'Level',
      value: userStats.level,
    },
    {
      label: 'Achievements',
      value: achievements.length,
      accent: 'warning',
    },
    {
      label: 'Approved Days',
      value: userStats.approved_days,
      accent: 'success',
    },
  ];

  return (
    <StatisticsSection title="Overview" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2 sm:grid-cols-4" />
      {accountInfo?.email && (
        <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--text-muted)]">Account</span>
          <div className="text-right">
            {accountInfo.name && (
              <span className="font-bold text-[var(--text-primary)] mr-2">
                {accountInfo.name}
              </span>
            )}
            <span className="text-[var(--text-faint)] font-medium">{accountInfo.email}</span>
          </div>
        </div>
      )}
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
  const icon = <CheckCircle2 className="w-4 h-4" />;
  if (isLoading && !stats) {
    return <StatisticsSection title="Accountability" icon={icon} isLoading />;
  }
  if (error && !stats) {
    return (
      <StatisticsSection title="Accountability" icon={icon} error={error} onRetry={onRetry} />
    );
  }
  if (!stats || stats.daysSubmitted === 0) {
    return (
      <StatisticsSection title="Accountability" icon={icon}>
        <EmptyState
          title="No submissions yet"
          description="Submit a day to see accountability stats."
        />
      </StatisticsSection>
    );
  }

  const metrics: MetricItem[] = [
    { label: 'Days Submitted', value: stats.daysSubmitted },
    {
      label: 'Partner Approvals',
      value: stats.partnerApprovals,
      accent: 'success',
    },
    {
      label: 'Partner Rejections',
      value: stats.partnerRejections,
      accent: 'danger',
    },
    { label: 'Avg Completion', value: `${stats.avgCompletionPct}%`, accent: 'signal' },
    { label: 'Tasks Planned', value: stats.tasksPlanned },
    { label: 'Tasks Done', value: stats.tasksCompleted, accent: 'success' },
    { label: 'Approval Rate', value: `${stats.submissionRate}%`, accent: 'signal' },
  ];

  return (
    <StatisticsSection title="Accountability" icon={icon}>
      <MetricGrid metrics={metrics} />
    </StatisticsSection>
  );
}

// ─── FocusHoursSection ────────────────────────────────────────────────────────

export interface FocusHoursSectionProps {
  stats: PomodoroStats | null;
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function FocusHoursSection({
  stats,
  isLoading,
  error,
  onRetry,
}: FocusHoursSectionProps) {
  const icon = <Clock className="w-4 h-4" />;
  if (isLoading && !stats) {
    return <StatisticsSection title="Focus Hours" icon={icon} isLoading />;
  }
  if (error && !stats) {
    return <StatisticsSection title="Focus Hours" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!stats || stats.focusMinutes === 0) {
    return (
      <StatisticsSection title="Focus Hours" icon={icon}>
        <EmptyState
          title="No focus hours yet"
          description="Complete a focus session to see time stats."
        />
      </StatisticsSection>
    );
  }

  const metrics: MetricItem[] = [
    {
      label: 'Focus Hours',
      value: formatHoursLabel(stats.focusMinutes),
      accent: 'signal',
    },
    {
      label: 'Avg Focus / Day',
      value: formatHoursLabel(stats.avgSessionMinutes),
    },
    ...(stats.mostProductiveDay
      ? [
          {
            label: 'Best Day',
            value: format(new Date(stats.mostProductiveDay), 'dd MMM'),
            accent: 'warning' as const,
          },
        ]
      : []),
  ];

  return (
    <StatisticsSection title="Focus Hours" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2 sm:grid-cols-3" />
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
  const icon = <BookOpen className="w-4 h-4" />;
  if (isLoading && !stats) {
    return <StatisticsSection title="PYQ Practice" icon={icon} isLoading />;
  }
  if (error && !stats) {
    return <StatisticsSection title="PYQ Practice" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!stats || stats.total_tests === 0) {
    return (
      <StatisticsSection title="PYQ Practice" icon={icon}>
        <EmptyState
          title="No tests yet"
          description="Attempt a PYQ test to see your performance."
        />
      </StatisticsSection>
    );
  }

  const metrics: MetricItem[] = [
    { label: 'Tests Attempted', value: stats.total_tests },
    { label: 'Questions', value: stats.total_questions },
    { label: 'Correct', value: stats.correct_answers, accent: 'success' },
    { label: 'Wrong', value: stats.wrong_answers, accent: 'danger' },
    { label: 'Accuracy', value: `${stats.accuracy.toFixed(1)}%`, accent: 'signal' },
    { label: 'Best Score', value: `${stats.best_score.toFixed(0)}%`, accent: 'warning' },
  ];

  return (
    <StatisticsSection title="PYQ Practice" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2 sm:grid-cols-3" />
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
  const icon = <Zap className="w-4 h-4" />;
  const hasData =
    scheduleStats &&
    (scheduleStats.totalCards > 0 || reviewsCount > 0 || scheduleStats.dueCards > 0);

  if (isLoading) return <StatisticsSection title="Flashcards" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Flashcards" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!hasData || !scheduleStats) {
    return (
      <StatisticsSection title="Flashcards" icon={icon}>
        <EmptyState
          title="No flashcards reviewed"
          description="Review or create flashcards to see stats."
        />
      </StatisticsSection>
    );
  }

  const metrics: MetricItem[] = [
    { label: 'Total Cards', value: scheduleStats.totalCards },
    { label: 'Reviewed', value: reviewsCount, accent: 'signal' },
    {
      label: 'Cards Due',
      value: scheduleStats.dueCards,
      accent: scheduleStats.dueCards > 0 ? 'signal' : 'default',
    },
    { label: 'Avg Interval', value: `${scheduleStats.avgIntervalDays}d` },
    { label: 'Max Interval', value: `${scheduleStats.longestIntervalDays}d` },
    { label: 'Ease Factor', value: scheduleStats.avgEaseFactor.toFixed(1) },
    { label: 'XP Level', value: `Level ${userStats?.level ?? 1}` },
    { label: 'Total XP', value: `${userStats?.xp ?? 0} XP`, accent: 'success' },
  ];

  return (
    <StatisticsSection title="Flashcards" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2 sm:grid-cols-3" />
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
  const icon = <BookOpen className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Vocabulary" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Vocabulary" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!stats || stats.total_words === 0) {
    return (
      <StatisticsSection title="Vocabulary" icon={icon}>
        <EmptyState title="No words learned" description="Learn vocabulary words to see stats." />
      </StatisticsSection>
    );
  }

  const wordsInFilter = activityRows.reduce((s, r) => s + r.vocabulary_words, 0);

  const metrics: MetricItem[] = [
    { label: 'Words Learned', value: stats.total_words },
    { label: 'Vocab Streak', value: `${stats.current_streak}d`, accent: 'signal' },
    { label: 'Today', value: stats.today_words },
    { label: 'In Period', value: wordsInFilter, accent: 'signal' },
  ];

  return (
    <StatisticsSection title="Vocabulary" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2" />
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
  const icon = <PenTool className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Grammar" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Grammar" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (!stats || stats.total_questions === 0) {
    return (
      <StatisticsSection title="Grammar" icon={icon}>
        <EmptyState title="No quizzes yet" description="Complete grammar quizzes to see stats." />
      </StatisticsSection>
    );
  }

  const metrics: MetricItem[] = [
    { label: 'Questions', value: stats.total_questions },
    { label: 'Accuracy', value: `${stats.accuracy.toFixed(1)}%`, accent: 'signal' },
    { label: 'Today', value: stats.today_questions },
    { label: 'Topics Covered', value: topicBreakdown.length },
  ];

  return (
    <StatisticsSection title="Grammar" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2" />
      {topicBreakdown.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="micro-label">Topics</div>
          <div className="flex flex-wrap gap-1.5">
            {topicBreakdown.slice(0, 8).map((t) => (
              <span
                key={t.topic}
                className="neu-well px-2.5 py-1 rounded-full text-[11px] font-semibold text-[var(--text-primary)]"
              >
                {t.topic} ×{t.attempts}
              </span>
            ))}
          </div>
        </div>
      )}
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
  const icon = <Droplets className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Water Tracker" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Water Tracker" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (waterRows.length === 0) {
    return (
      <StatisticsSection title="Water Tracker" icon={icon}>
        <EmptyState
          title="No water logged"
          description="Log water intake to see hydration stats."
        />
      </StatisticsSection>
    );
  }

  const today = waterRows[0];
  const avgDailyMl = Math.round(
    waterRows.reduce((s, r) => s + r.total_ml, 0) / waterRows.length
  );
  const goalCompletedCount = waterRows.filter((r) => r.goal_completed).length;
  const goalCompletionPct = Math.round((goalCompletedCount / waterRows.length) * 100);

  const metrics: MetricItem[] = [
    { label: "Today's Intake", value: `${today.total_ml}ml` },
    { label: 'Avg Daily', value: `${avgDailyMl}ml` },
    { label: 'Goal Completion', value: `${goalCompletionPct}%`, accent: 'signal' },
    { label: 'Hydration Streak', value: `${today.current_streak}d`, accent: 'signal' },
    { label: 'Goal', value: `${today.goal_ml}ml` },
    { label: 'Days Logged', value: waterRows.length },
  ];

  return (
    <StatisticsSection title="Water Tracker" icon={icon}>
      <MetricGrid metrics={metrics} columns="grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" />
    </StatisticsSection>
  );
}

// ─── CalendarHeatmap & DailyActivitySection ───────────────────────────────────

export function CalendarHeatmap({ activityRows }: { activityRows: DailyActivityRow[] }) {
  if (activityRows.length === 0) return null;

  const sorted = [...activityRows].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-2">
      <div className="micro-label">Activity Heatmap</div>
      <div className="flex gap-1.5 overflow-x-auto pb-2">
        {sorted.map((row) => {
          const intensity = Math.min(row.study_minutes / 120, 1);
          const hasActivity =
            row.study_minutes > 0 ||
            row.pyq_tests > 0 ||
            row.vocabulary_words > 0 ||
            row.flashcards_reviewed > 0 ||
            row.grammar_questions > 0;

          return (
            <div
              key={row.date}
              title={`${row.date}: ${formatHoursLabel(row.study_minutes)}, +${row.xp_earned} XP`}
              className="flex flex-col items-center gap-1 shrink-0 w-7"
            >
              <div
                className="w-7 h-7 rounded-[8px] border border-[var(--border-hairline)] transition-transform hover:scale-105"
                style={{
                  backgroundColor: hasActivity
                    ? `rgba(249, 115, 22, ${0.22 + intensity * 0.78})`
                    : 'var(--surface-well)',
                }}
              />
              <span className="text-[10px] font-semibold text-[var(--text-faint)] tabular">
                {format(new Date(row.date), 'dd')}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
  const icon = <CalendarDays className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Daily Activity" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Daily Activity" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (activityRows.length === 0) {
    return (
      <StatisticsSection title="Daily Activity" icon={icon}>
        <EmptyState title="No activity yet" description="Activity appears as you study." />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title="Daily Activity" icon={icon}>
      <CalendarHeatmap activityRows={activityRows} />
      <div className="mt-3 divide-y divide-[var(--border-hairline)]">
        {activityRows.slice(0, 10).map((row) => {
          const pills = [
            row.study_minutes > 0 && `⏱️ ${formatHoursShort(row.study_minutes)}`,
            row.completed_tasks > 0 && `✅ ${row.completed_tasks} tasks`,
            row.flashcards_reviewed > 0 && `⚡ ${row.flashcards_reviewed}`,
            row.vocabulary_words > 0 && `📖 ${row.vocabulary_words}`,
            row.grammar_questions > 0 && `✍️ ${row.grammar_questions}`,
            row.pyq_tests > 0 && `📚 ${row.pyq_tests} tests`,
            row.water_ml > 0 && `💧 ${row.water_ml}ml`,
          ].filter(Boolean) as string[];

          return (
            <div key={row.date} className="py-2.5 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {format(new Date(row.date), 'EEE, dd MMM')}
                </span>
                <span className="text-xs font-extrabold text-[var(--accent-signal-text)] tabular">
                  +{row.xp_earned} XP
                </span>
              </div>
              {pills.length > 0 && (
                <div className="flex flex-wrap gap-2 text-[11px] font-medium text-[var(--text-muted)]">
                  {pills.map((label, i) => (
                    <span key={i}>{label}</span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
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
  const icon = <ClipboardList className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Recent Reports" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Recent Reports" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (reports.length === 0) {
    return (
      <StatisticsSection title="Recent Reports" icon={icon}>
        <EmptyState
          title="No reports yet"
          description="Reports appear after your partner reviews a submission."
        />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title="Recent Reports" icon={icon}>
      <div className="divide-y divide-[var(--border-hairline)]">
        {reports.slice(0, 5).map((r) => {
          const isApproved = r.approval_status === 'approved';
          return (
            <Link
              key={r.id}
              href="/accountability/reports"
              className="py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--surface-well)]/50 px-2 -mx-2 rounded-[10px] transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {format(new Date(r.date), 'EEE, dd MMM yyyy')}
                </div>
                <div className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5 tabular">
                  {r.completed_tasks}/{r.planned_tasks} tasks ·{' '}
                  {formatHoursRatio(r.completed_minutes, r.planned_minutes)} · +
                  {r.xp_earned} XP
                </div>
              </div>
              <span
                className={clsx(
                  'text-[11px] font-bold px-2.5 py-0.5 rounded-full border capitalize shrink-0',
                  isApproved
                    ? 'bg-[var(--semantic-success-soft)] text-[var(--semantic-success)] border-[var(--semantic-success)]/30'
                    : 'bg-[var(--semantic-danger-soft)] text-[var(--semantic-danger)] border-[var(--semantic-danger)]/30'
                )}
              >
                {r.approval_status}
              </span>
            </Link>
          );
        })}
      </div>
    </StatisticsSection>
  );
}

// ─── AchievementsSection ──────────────────────────────────────────────────────

export interface AchievementsSectionProps {
  achievements: UserAchievementRow[];
  isLoading: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function AchievementsSection({
  achievements,
  isLoading,
  error,
  onRetry,
}: AchievementsSectionProps) {
  const icon = <Trophy className="w-4 h-4" />;
  if (isLoading) return <StatisticsSection title="Achievements" icon={icon} isLoading />;
  if (error) {
    return <StatisticsSection title="Achievements" icon={icon} error={error} onRetry={onRetry} />;
  }
  if (achievements.length === 0) {
    return (
      <StatisticsSection title="Achievements" icon={icon}>
        <EmptyState
          title="No achievements yet"
          description="Keep studying to unlock achievements."
        />
      </StatisticsSection>
    );
  }

  return (
    <StatisticsSection title={`Achievements (${achievements.length})`} icon={icon}>
      <div className="divide-y divide-[var(--border-hairline)]">
        {achievements.map((a) => (
          <div key={a.id} className="py-2.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[var(--accent-primary-soft)] text-[var(--accent-signal-text)] flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                {a.achievements?.name ?? '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] line-clamp-1">
                {a.achievements?.description ?? ''}
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[var(--text-faint)] shrink-0 tabular">
              {format(new Date(a.unlocked_at), 'dd MMM')}
            </span>
          </div>
        ))}
      </div>
    </StatisticsSection>
  );
}
