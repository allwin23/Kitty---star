'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Flag,
  Clock,
  CheckCircle2,
  Sparkles,
  Calendar,
  Settings,
  Trash2,
  ExternalLink,
  Pin,
} from 'lucide-react';
import { addDays, format } from 'date-fns';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useAuthStore } from '@/stores';
import {
  useCampaignStore,
  selectCampaignPinnedToHome,
  selectUserCampaign,
  type StudyCampaign,
} from '@/stores/campaign-store';
import {
  calculateCampaignProgress,
  type CampaignReportInput,
  type CampaignSessionInput,
  type CampaignTaskInput,
} from '@/stores/campaign-rules';
import { reportService } from '@/services/backend';
import { getCurrentPlan } from '@/services/planner-read.service';
import { queryKeys } from '@/lib/query-keys';
import { supabase } from '@/lib/supabase';
import { todayIso } from '@/lib/supabase-helpers';

interface CampaignProgressCardProps {
  campaignOverride?: StudyCampaign | null;
  showManageLink?: boolean;
}

function formatShortDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return format(parsed, 'MMM d');
}

export function CampaignProgressCard({
  campaignOverride,
  showManageLink = true,
}: CampaignProgressCardProps) {
  const { user } = useAuthStore();
  const userIdKey = user?.id ?? 'anon';
  const campaignState = useCampaignStore();
  const storedCampaign = selectUserCampaign(campaignState, userIdKey);
  const isPinnedToHome = selectCampaignPinnedToHome(campaignState, userIdKey);
  const campaign = campaignOverride !== undefined ? campaignOverride : storedCampaign;
  const today = todayIso();
  const defaultEnd = format(addDays(new Date(), 21), 'yyyy-MM-dd');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [name, setName] = useState(campaign?.name ?? 'Focus Sprint Campaign');
  const [startDate, setStartDate] = useState(campaign?.startDate ?? today);
  const [endDate, setEndDate] = useState(campaign?.endDate ?? defaultEnd);
  const [targetHours, setTargetHours] = useState(String(campaign?.targetHours ?? 60));
  const [targetApprovedDays, setTargetApprovedDays] = useState(
    String(campaign?.targetApprovedDays ?? 15),
  );
  const [pinOnHome, setPinOnHome] = useState(isPinnedToHome);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    setName(campaign?.name ?? 'Focus Sprint Campaign');
    setStartDate(campaign?.startDate ?? today);
    setEndDate(campaign?.endDate ?? defaultEnd);
    setTargetHours(String(campaign?.targetHours ?? 60));
    setTargetApprovedDays(String(campaign?.targetApprovedDays ?? 15));
    setPinOnHome(isPinnedToHome);
    setFormError(null);
  }, [settingsOpen, campaign, isPinnedToHome, today, defaultEnd]);

  const reportsQ = useQuery({
    queryKey: queryKeys.reports,
    queryFn: () => reportService.list(),
    enabled: !!user && !!campaign,
  });

  const currentPlanQ = useQuery({
    queryKey: queryKeys.currentPlan(today),
    queryFn: () => getCurrentPlan(today),
    enabled: !!user && !!campaign,
  });

  const sessionsQ = useQuery({
    queryKey: ['campaign-sessions', user?.id, campaign?.startDate, campaign?.endDate],
    queryFn: async () => {
      if (!user?.id || !campaign) return [];
      const { data, error } = await supabase
        .from('pomodoro_sessions')
        .select('duration, ended_at, session_type')
        .eq('user_id', user.id)
        .eq('session_type', 'focus')
        .gte('ended_at', `${campaign.startDate}T00:00:00`)
        .lte('ended_at', `${campaign.endDate}T23:59:59`);
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user && !!campaign,
  });

  const handleSaveCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!startDate || !endDate) {
      setFormError('Please select both From Date and To Date.');
      return;
    }
    if (endDate < startDate) {
      setFormError('To Date must be on or after From Date.');
      return;
    }
    const hrs = Number(targetHours);
    const days = Number(targetApprovedDays);
    if (!Number.isFinite(hrs) || hrs <= 0) {
      setFormError('Target hours must be greater than 0.');
      return;
    }
    if (!Number.isFinite(days) || days < 0) {
      setFormError('Target approved days cannot be negative.');
      return;
    }

    campaignState.saveCampaign(userIdKey, {
      name: name.trim() || 'Study Campaign',
      startDate,
      endDate,
      targetHours: hrs,
      targetApprovedDays: Math.round(days),
    });
    campaignState.setPinnedToHome(userIdKey, pinOnHome);
    setSettingsOpen(false);
  };

  const handleDeleteCampaign = () => {
    if (!window.confirm('Delete this study campaign? Your logged study hours and reports are not affected.')) {
      return;
    }
    campaignState.clearCampaign(userIdKey);
    setSettingsOpen(false);
  };

  const settingsModal = (
    <Modal
      isOpen={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      title={campaign ? 'Campaign Settings' : 'Start Study Campaign'}
      maxWidth="md"
    >
      <form onSubmit={handleSaveCampaign} className="space-y-4">
        <Input
          label="Campaign Name"
          type="text"
          placeholder="e.g. December Final Revision"
          value={name}
          onChange={(e) => setName(e.target.value)}
          icon={<Flag className="w-4 h-4" />}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="From Date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            icon={<Calendar className="w-4 h-4" />}
            required
          />
          <Input
            label="To Date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            icon={<Calendar className="w-4 h-4" />}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Target Work Hours"
            type="number"
            min="1"
            step="0.5"
            placeholder="e.g. 60"
            value={targetHours}
            onChange={(e) => setTargetHours(e.target.value)}
            icon={<Clock className="w-4 h-4" />}
            required
          />
          <Input
            label="Target Approved Days"
            type="number"
            min="0"
            step="1"
            placeholder="e.g. 15"
            value={targetApprovedDays}
            onChange={(e) => setTargetApprovedDays(e.target.value)}
            icon={<CheckCircle2 className="w-4 h-4" />}
            required
          />
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-[12px] neu-well cursor-pointer">
          <div>
            <span className="text-xs font-bold text-[var(--text-primary)] block">
              Pin campaign card to Home page
            </span>
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              Optional — show your Road to Target card on the opening page.
            </span>
          </div>
          <input
            type="checkbox"
            checked={pinOnHome}
            onChange={(e) => setPinOnHome(e.target.checked)}
            className="w-4 h-4 accent-[#F97316] rounded shrink-0"
          />
        </label>

        {formError && (
          <div
            className="p-3 rounded-[12px] text-xs font-semibold border border-[var(--border-hairline)]"
            style={{
              backgroundColor: 'var(--semantic-danger-soft)',
              color: 'var(--semantic-danger)',
            }}
          >
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          {campaign ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              inOverlay
              onClick={handleDeleteCampaign}
              icon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Delete Campaign
            </Button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              inOverlay
              onClick={() => setSettingsOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" inOverlay>
              Save Campaign
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );

  if (!campaign) {
    return (
      <>
        <div className="relative overflow-hidden rounded-[18px] neu-card p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div
              className="w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary-soft)',
                color: 'var(--accent-signal-text)',
              }}
            >
              <Flag className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                Road to Target Campaign
              </h4>
              <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
                Choose your target dates, hours, and approved days to track how much is left to
                succeed.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-center">
            <Button
              size="sm"
              onClick={() => setSettingsOpen(true)}
              icon={<Settings className="w-4 h-4" />}
            >
              Configure Campaign
            </Button>
            {showManageLink && (
              <Link
                href="/campaign"
                aria-label="Open Campaign Page"
                title="Open Campaign Page"
                className="w-9 h-9 rounded-[10px] neu-raised-sm flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
        {settingsModal}
      </>
    );
  }

  const allReports = ((reportsQ.data ?? []) as unknown as CampaignReportInput[]).filter(
    (r) => !user?.id || !r.user_id || r.user_id === user.id,
  );
  const sessions = (sessionsQ.data ?? []) as CampaignSessionInput[];
  const todayTasks = ((currentPlanQ.data as any)?.current_tasks ?? []) as CampaignTaskInput[];

  const metrics = calculateCampaignProgress({
    campaign,
    reports: allReports,
    sessions,
    todayDate: today,
    todayTasks,
  });

  return (
    <>
      <div className="relative overflow-hidden rounded-[18px] neu-card p-5 sm:p-6 space-y-4">
        <div className="absolute -right-3 -top-3 pointer-events-none opacity-[0.06]">
          <Flag className="w-24 h-24 text-[var(--accent-secondary)]" />
        </div>

        {/* Top Header Row */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="neu-section-bar" />
            <div className="min-w-0">
              <h4 className="micro-label flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                <span>
                  {formatShortDate(campaign.startDate)} – {formatShortDate(campaign.endDate)}
                </span>
              </h4>
              <p className="text-base font-bold text-[var(--text-primary)] truncate">
                {campaign.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className="text-xs font-bold tabular px-3 py-1 rounded-full"
              style={
                metrics.isSuccess
                  ? {
                      backgroundColor: 'var(--semantic-success-soft)',
                      color: 'var(--semantic-success)',
                    }
                  : {
                      backgroundColor: 'var(--accent-tertiary)',
                      color: 'var(--accent-tertiary-ink)',
                    }
              }
            >
              {metrics.isSuccess ? 'Campaign Goal Met!' : `${metrics.overallLeftPct}% Left`}
            </span>

            {showManageLink && (
              <Link
                href="/campaign"
                title="Open Campaign Details"
                aria-label="Open Campaign Details"
                className="w-8 h-8 rounded-[10px] neu-raised-sm flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => campaignState.togglePinToHome(userIdKey)}
              aria-label={isPinnedToHome ? 'Unpin from Home' : 'Pin to Home'}
              title={isPinnedToHome ? 'Pinned to Home (click to unpin)' : 'Pin campaign to Home page'}
              className="h-8 px-2.5 rounded-[10px] neu-raised-sm flex items-center gap-1 text-[11px] font-bold transition-colors"
              style={
                isPinnedToHome
                  ? {
                      backgroundColor: 'var(--accent-primary-soft)',
                      color: 'var(--accent-signal-text)',
                    }
                  : {
                      color: 'var(--text-muted)',
                    }
              }
            >
              <Pin className={`w-3.5 h-3.5 ${isPinnedToHome ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{isPinnedToHome ? 'Pinned' : 'Pin'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Campaign Settings"
              title="Configure or Delete Campaign"
              className="w-8 h-8 rounded-[10px] neu-raised-sm flex items-center justify-center text-[var(--text-primary)] hover:text-[var(--accent-primary)] hover:bg-[var(--surface-well)] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Road to Target Progress Bar */}
        <div className="relative z-10 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold tabular text-[var(--text-muted)]">
            <span>Road to Target</span>
            <span>
              <strong className="text-[var(--text-primary)]">{metrics.overallCompletedPct}%</strong>{' '}
              done •{' '}
              <strong className="text-[var(--accent-signal-text)]">
                {metrics.overallLeftPct}% left
              </strong>
            </span>
          </div>
          <div className="w-full h-3 rounded-full neu-recessed overflow-hidden p-0.5">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${metrics.overallCompletedPct}%`,
                background:
                  'linear-gradient(90deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
              }}
            />
          </div>
        </div>

        {/* 3 Calculation Metric Wells */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Work Hours Remaining */}
          <div className="p-3.5 rounded-[14px] neu-well space-y-1">
            <div className="flex items-center justify-between">
              <span className="micro-label">Hours Progress</span>
              <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] tabular">
              {metrics.completedHours} / {metrics.targetHours} hrs
            </p>
            <p className="text-[11px] font-semibold text-[var(--accent-signal-text)] tabular">
              {metrics.hoursRemaining > 0
                ? `${metrics.hoursRemaining} hrs left (${metrics.hoursLeftPct}%)`
                : 'Hours target reached!'}
            </p>
          </div>

          {/* Approved Days Remaining */}
          <div className="p-3.5 rounded-[14px] neu-well space-y-1">
            <div className="flex items-center justify-between">
              <span className="micro-label">Approved Days</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--semantic-success)]" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] tabular">
              {metrics.approvedDaysDone} / {metrics.targetApprovedDays} days
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)] tabular">
              {metrics.approvedDaysRemaining > 0
                ? `${metrics.approvedDaysRemaining} more days (${metrics.approvedDaysLeftPct}% left)`
                : 'Approved days target met!'}
            </p>
          </div>

          {/* Daily Pace Calculation */}
          <div className="p-3.5 rounded-[14px] neu-well space-y-1">
            <div className="flex items-center justify-between">
              <span className="micro-label">Required Pace</span>
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-tertiary)]" />
            </div>
            <p className="text-lg font-bold text-[var(--text-primary)] tabular">
              {metrics.dailyHoursNeeded} hrs/day
            </p>
            <p className="text-[11px] font-semibold text-[var(--text-muted)] tabular">
              {metrics.daysLeftInWindow > 0
                ? `${metrics.daysLeftInWindow} days left in window`
                : 'Campaign window ended'}
            </p>
          </div>
        </div>
      </div>

      {settingsModal}
    </>
  );
}
