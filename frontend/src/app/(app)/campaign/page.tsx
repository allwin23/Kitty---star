'use client';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Loading } from '@/components/ui/Loading';
import { CampaignProgressCard } from '@/components/ui/CampaignProgressCard';
import { useAuthStore } from '@/stores';
import { useCampaignStore, selectUserCampaign } from '@/stores/campaign-store';
import { reportService } from '@/services/backend';
import { queryKeys } from '@/lib/query-keys';
import { formatHoursLabel } from '@/lib/format-hours';
import { Calendar, CheckCircle2, XCircle } from 'lucide-react';

export default function CampaignPage() {
  const { user } = useAuthStore();
  const campaignState = useCampaignStore();
  const campaign = selectUserCampaign(campaignState, user?.id);

  const reportsQ = useQuery({
    queryKey: queryKeys.reports,
    queryFn: () => reportService.list(),
    enabled: !!user && !!campaign,
  });

  const windowReports = ((reportsQ.data ?? []) as any[]).filter(
    (r) =>
      (!user?.id || !r.user_id || r.user_id === user.id) &&
      campaign &&
      r.date >= campaign.startDate &&
      r.date <= campaign.endDate,
  );

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <HeaderTitleCard
          title="Study Campaign"
          subtitle="Use the corner settings button to configure targets or delete your campaign"
          backUrl="/home"
        />

        {/* Road to Target Card (includes corner Settings popup for Configure & Delete) */}
        <CampaignProgressCard showManageLink={false} />

        {/* Logged Campaign Days Breakdown */}
        {campaign && (
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="neu-section-bar mt-1" />
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] font-heading">
                    Campaign Window Reports
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 tabular">
                    Daily reports counted between {campaign.startDate} and {campaign.endDate}
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-[var(--accent-signal-text)] tabular">
                {windowReports.length} days logged
              </span>
            </div>

            {reportsQ.isLoading ? (
              <Loading message="Loading campaign days…" />
            ) : windowReports.length === 0 ? (
              <EmptyState
                icon={<Calendar className="w-6 h-6" />}
                title="No finalized reports in this campaign window yet"
                description="Live focus hours logged today are already counted above; finalized daily reports appear here as days are reviewed."
              />
            ) : (
              <div className="space-y-2.5">
                {windowReports.map((rep) => {
                  const isApproved = rep.approval_status === 'approved';
                  return (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-[12px] neu-well text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isApproved ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--semantic-success)] shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[var(--semantic-danger)] shrink-0" />
                        )}
                        <span className="font-bold text-[var(--text-primary)] truncate tabular">
                          {format(new Date(`${rep.date}T00:00:00`), 'EEE, MMM d, yyyy')}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 tabular">
                        <span className="font-bold text-[var(--accent-signal-text)]">
                          {formatHoursLabel(rep.completed_minutes)}
                        </span>
                        <span
                          className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full"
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
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}
      </div>
    </AppShell>
  );
}
