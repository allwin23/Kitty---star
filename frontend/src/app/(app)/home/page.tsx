'use client';
import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { NotificationBadge } from '@/components/ui/NotificationBadge';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CatBulletinStage } from '@/components/companion/CatBulletinStage';
import { CampaignProgressCard } from '@/components/ui/CampaignProgressCard';
import { HomeStatsBar } from '@/components/ui/HomeStatsBar';
import { CreativeToolsGrid } from '@/components/ui/CreativeToolsGrid';
import { queryKeys } from '@/lib/query-keys';
import { getUserStats } from '@/services/statistics.service';
import { useAuthStore } from '@/stores';
import {
  selectCampaignPinnedToHome,
  selectUserCampaign,
  useCampaignStore,
} from '@/stores/campaign-store';
import { Users, ArrowRight, Play, CheckCircle2, CalendarDays, Sparkles } from 'lucide-react';

export default function HomePage() {
  const { user, profile } = useAuthStore();
  const campaignState = useCampaignStore();
  const campaign = selectUserCampaign(campaignState, user?.id);
  const isCampaignPinned = selectCampaignPinnedToHome(campaignState, user?.id);

  const userStatsQuery = useQuery({
    queryKey: user?.id ? queryKeys.statsUserStats(user.id) : ['stats-user-stats', 'anon'],
    queryFn: () => getUserStats(user!.id),
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  const level = userStatsQuery.data?.level ?? 1;
  const compactDateLabel = format(new Date(), 'MMM d');
  const fullDateLabel = format(new Date(), 'EEE, MMM d');

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header greeting bar filled cleanly across mobile and desktop + Pop-Out Actions */}
        <div className="flex items-center justify-between gap-3">
          <HeaderTitleCard
            title={`Hello, ${profile?.full_name?.split(' ')[0] ?? 'there'}`}
            subtitle="Daily Study Space"
            className="flex-1 min-w-0"
            rightContent={
              <div className="inline-flex items-center gap-1.5 sm:gap-2">
                <span
                  style={{ backgroundColor: 'var(--surface-recessed)' }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold text-[var(--accent-primary)] tabular"
                >
                  <CalendarDays className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span className="sm:hidden">{compactDateLabel}</span>
                  <span className="hidden sm:inline">{fullDateLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--accent-primary-soft)] text-[11px] font-extrabold text-[var(--accent-signal-text)] tabular">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>Lv.{level}</span>
                </span>
              </div>
            }
          />

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/pomodoro"
              className="hidden sm:inline-flex items-center gap-1.5 h-11 px-4 rounded-full neu-card neu-lift text-[var(--text-primary)] hover:text-[var(--accent-primary)] text-xs font-bold transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current text-[var(--accent-primary)]" />
              <span>Quick Focus</span>
            </Link>
            <NotificationBadge />
          </div>
        </div>

        {/* Mascot companion stage */}
        <CatBulletinStage />

        {/* Overall & Today Study Stats Bar */}
        <HomeStatsBar />

        {/* Optional Pinned Study Campaign Card */}
        {isCampaignPinned && campaign ? <CampaignProgressCard showManageLink /> : null}

        {/* Partner Connection Banner */}
        {!profile?.partner_id ? (
          <Card className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-center gap-3.5 text-center sm:text-left">
              <div
                className="w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0 text-white"
                style={{
                  backgroundColor: 'var(--accent-secondary)',
                  boxShadow: 'var(--shadow-raised-sm)',
                }}
              >
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                  Dual Accountability Study Buddy
                </h4>
                <p className="text-xs font-medium text-[var(--text-muted)] mt-0.5">
                  Link with your study partner to review each other&apos;s daily proof photos and lock streaks.
                </p>
              </div>
            </div>
            <Link href="/partner-linking" className="w-full sm:w-auto shrink-0">
              <Button size="md" className="w-full sm:w-auto" icon={<ArrowRight className="w-4 h-4" />}>
                Connect Partner
              </Button>
            </Link>
          </Card>
        ) : null}

        {/* Study Tools Grid */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-[var(--text-on-canvas)]" />
              <h3 className="text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--text-on-canvas)]">
                Study Space &amp; Specialized Tools
              </h3>
            </div>
            <Link
              href="/accountability"
              className="text-xs font-bold text-[var(--text-on-canvas)] hover:underline flex items-center gap-1"
            >
              <span>Today&apos;s Plan</span>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </Link>
          </div>

          <CreativeToolsGrid />
        </div>
      </div>
    </AppShell>
  );
}
