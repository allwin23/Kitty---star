'use client';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Loading } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { reportService } from '@/services/backend';
import { useAuthStore } from '@/stores';
import { queryKeys } from '@/lib/query-keys';
import { formatHoursRatio } from '@/lib/format-hours';
import type { TableRow } from '@/types/database';
import { format } from 'date-fns';
import {
  CheckCircle2,
  XCircle,
  Circle,
  FileText,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Sparkles,
} from 'lucide-react';
import clsx from 'clsx';

type ReportWithTasks = TableRow<'daily_reports'> & {
  report_tasks?: TableRow<'report_tasks'>[];
};

export default function ReportsHistoryPage() {
  const { user, profile } = useAuthStore();
  const partnerId = profile?.partner_id ?? null;
  const [selectedTab, setSelectedTab] = useState<'my' | 'partner'>('my');
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);

  const reportsQ = useQuery({
    queryKey: queryKeys.reports,
    queryFn: () => reportService.list(),
    enabled: !!user,
  });

  const allReports = (reportsQ.data ?? []) as unknown as ReportWithTasks[];
  const myReports = user?.id ? allReports.filter((r) => r.user_id === user.id) : allReports;
  const partnerReports = partnerId ? allReports.filter((r) => r.user_id === partnerId) : [];
  const activeReports = selectedTab === 'partner' && partnerId ? partnerReports : myReports;

  return (
    <AppShell>
      <div className="space-y-6">
        <HeaderTitleCard
          title="Daily Accountability Reports"
          subtitle="Complete record of approved & reviewed study days"
          backUrl="/accountability"
        />

        {partnerId && (
          <div className="inline-flex rounded-full p-1 neu-canvas-tray gap-1">
            <button
              onClick={() => setSelectedTab('my')}
              className={clsx(
                'px-4 py-1.5 rounded-full text-xs font-semibold transition-colors',
                selectedTab === 'my'
                  ? 'bg-[var(--surface-card)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
              )}
            >
              My Reports ({myReports.length})
            </button>
            <button
              onClick={() => setSelectedTab('partner')}
              className={clsx(
                'px-4 py-1.5 rounded-full text-xs font-semibold transition-colors',
                selectedTab === 'partner'
                  ? 'bg-[var(--surface-card)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
              )}
            >
              Partner&apos;s Reports ({partnerReports.length})
            </button>
          </div>
        )}

        {reportsQ.isLoading ? (
          <Loading message="Loading reports history…" />
        ) : activeReports.length === 0 ? (
          <EmptyState
            icon={<FileText className="w-7 h-7" />}
            title="No past reports yet"
            description={
              selectedTab === 'partner'
                ? 'Your partner has no approved or rejected report history yet.'
                : 'Submit daily proof and get it verified by your partner to compile your first report!'
            }
          />
        ) : (
          <div className="space-y-3.5">
            {activeReports.map((rep) => {
              const isApproved = rep.approval_status === 'approved';
              const isExpanded = expandedReportId === rep.id;
              const rawTasks = Array.isArray(rep.report_tasks)
                ? rep.report_tasks
                : rep.report_tasks
                  ? [rep.report_tasks]
                  : [];
              const tasks = [...rawTasks].sort((a, b) => a.order - b.order);

              return (
                <Card key={rep.id} className="p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-[12px] neu-raised-sm flex items-center justify-center shrink-0">
                        {isApproved ? (
                          <CheckCircle2 className="w-5 h-5 text-[var(--semantic-success)]" />
                        ) : (
                          <XCircle className="w-5 h-5 text-[var(--semantic-danger)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] font-heading tabular truncate">
                          {format(new Date(rep.date + 'T00:00:00'), 'EEEE, MMMM d, yyyy')}
                        </h4>
                        <span className="text-xs font-medium text-[var(--text-muted)] tabular">
                          {rep.completed_tasks}/{rep.planned_tasks} tasks •{' '}
                          {formatHoursRatio(rep.completed_minutes, rep.planned_minutes)} studied
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className="text-[11px] font-bold uppercase tracking-[0.06em] px-3 py-1 rounded-full"
                        style={{
                          backgroundColor: isApproved
                            ? 'var(--semantic-success-soft)'
                            : 'var(--semantic-danger-soft)',
                          color: isApproved
                            ? 'var(--semantic-success)'
                            : 'var(--semantic-danger)',
                        }}
                      >
                        {rep.approval_status}
                      </span>

                      <button
                        type="button"
                        onClick={() => setExpandedReportId(isExpanded ? null : rep.id)}
                        aria-label={isExpanded ? 'Hide report details' : 'View report details'}
                        className="w-8 h-8 rounded-[10px] neu-raised-sm flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Original report metrics row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="neu-well rounded-[10px] px-3 py-2">
                      <span className="micro-label block">Tasks Done</span>
                      <span className="text-sm font-bold text-[var(--text-primary)] tabular">
                        {rep.completed_tasks} / {rep.planned_tasks}
                      </span>
                    </div>
                    <div className="neu-well rounded-[10px] px-3 py-2">
                      <span className="micro-label block">Hours Studied</span>
                      <span className="text-sm font-bold text-[var(--text-primary)] tabular flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                        {formatHoursRatio(rep.completed_minutes, rep.planned_minutes)}
                      </span>
                    </div>
                    <div className="neu-well rounded-[10px] px-3 py-2">
                      <span className="micro-label block">XP Earned</span>
                      <span className="text-sm font-bold text-[var(--accent-primary)] tabular flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />+
                        {rep.xp_earned} XP
                      </span>
                    </div>
                    <div className="neu-well rounded-[10px] px-3 py-2">
                      <span className="micro-label block">Streak</span>
                      <span className="text-sm font-bold text-[var(--text-primary)] tabular flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        {rep.streak_after_day}d
                      </span>
                    </div>
                  </div>

                  {rep.review_comment && (
                    <p className="text-xs text-[var(--text-primary)] neu-well p-3 rounded-[12px]">
                      💬 <strong>Partner note:</strong> &quot;{rep.review_comment}&quot;
                    </p>
                  )}

                  {isExpanded && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                      <p className="micro-label">Task Breakdown ({tasks.length})</p>
                      {tasks.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          No individual task breakdown stored for this day.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {tasks.map((task) => (
                            <div
                              key={task.id}
                              className="flex items-center justify-between gap-3 px-3 py-2 rounded-[10px] neu-well text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {task.completed ? (
                                  <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0" />
                                ) : (
                                  <Circle className="w-4 h-4 text-[var(--text-faint)] shrink-0" />
                                )}
                                <span
                                  className={clsx(
                                    'font-semibold truncate',
                                    task.completed
                                      ? 'text-[var(--text-primary)]'
                                      : 'text-[var(--text-muted)]'
                                  )}
                                >
                                  {task.title}
                                </span>
                              </div>
                              <span className="text-[11px] font-medium text-[var(--text-muted)] tabular shrink-0">
                                {formatHoursRatio(task.completed_minutes, task.estimated_minutes)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
