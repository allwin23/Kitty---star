'use client';
import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { waterService } from '@/services/backend';
import { useAuthStore } from '@/stores';
import { emitCompanionEvent } from '@/stores/companion-store';
import { Droplets, Plus } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function WaterTrackerPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const statsQ = useQuery({
    queryKey: ['water-today-stats'],
    queryFn: () => waterService.getTodayStats(),
    enabled: !!user,
  });

  const logsQ = useQuery({
    queryKey: ['water-today-logs'],
    queryFn: () => waterService.getTodayLogs(),
    enabled: !!user,
  });

  const stats = statsQ.data;
  const logs = (logsQ.data ?? []) as any[];

  const currentMl = (stats as any)?.total_ml ?? (stats as any)?.total_amount_ml ?? 0;
  const targetMl = 2500;
  const percent = Math.min(100, Math.round((currentMl / targetMl) * 100));

  const logMutation = useMutation({
    mutationFn: (amount: number) => waterService.log({ amount_ml: amount }),
    onSuccess: (_, amount) => {
      void queryClient.invalidateQueries({ queryKey: ['water-today-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['water-today-logs'] });
      emitCompanionEvent('ToolWaterLogged');
      if (currentMl + amount >= targetMl) {
        try {
          confetti({
            particleCount: 90,
            spread: 60,
            origin: { y: 0.6 },
          });
        } catch {}
      }
    },
  });

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <HeaderTitleCard
          title="Hydration & Fluid Tracker"
          subtitle="Keep your cognitive focus sharp with steady water intake"
        />

        {/* Circular Hydration Card */}
        <Card className="p-8 flex flex-col items-center justify-center text-center space-y-6">
          <div className="relative w-52 h-52 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 220 220">
              <circle
                cx="110"
                cy="110"
                r="90"
                stroke="var(--surface-recessed)"
                strokeWidth="12"
                fill="none"
              />
              <circle
                cx="110"
                cy="110"
                r="90"
                stroke="var(--accent-secondary)"
                strokeWidth="12"
                strokeDasharray={2 * Math.PI * 90}
                strokeDashoffset={2 * Math.PI * 90 - (percent / 100) * 2 * Math.PI * 90}
                strokeLinecap="round"
                fill="none"
                className="transition-all duration-500 ease-out"
              />
            </svg>

            <div className="absolute flex flex-col items-center justify-center">
              <Droplets className="w-7 h-7 text-[var(--accent-secondary)] mb-1" />
              <span className="text-4xl font-bold text-[var(--text-primary)] tabular font-heading">
                {currentMl}
              </span>
              <span className="text-xs font-semibold text-[var(--text-muted)] tabular">
                of {targetMl} ml
              </span>
            </div>
          </div>

          <div>
            <span
              className="text-xs font-bold tabular px-3.5 py-1 rounded-full"
              style={{
                backgroundColor: 'var(--accent-tertiary)',
                color: 'var(--accent-tertiary-ink)',
              }}
            >
              {percent}% Daily Target Achieved
            </span>
          </div>

          {/* Quick Log Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {[250, 500, 750].map((amount) => (
              <Button
                key={amount}
                variant="secondary"
                size="md"
                onClick={() => logMutation.mutate(amount)}
                loading={logMutation.isPending}
                className="text-[var(--accent-secondary)] tabular"
                icon={<Plus className="w-4 h-4" />}
              >
                +{amount} ml
              </Button>
            ))}
          </div>
        </Card>

        {/* Today's Intake Log History */}
        <Card className="p-6 space-y-3.5">
          <div className="flex items-center gap-2">
            <div className="neu-section-bar-teal" />
            <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
              Today&apos;s Intake Logs
            </h4>
          </div>
          {logs.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] italic py-2">
              No water logged yet today.
            </p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between p-3 rounded-[12px] neu-well text-xs font-bold"
                >
                  <span className="text-[var(--accent-secondary)] flex items-center gap-1.5 tabular">
                    <Droplets className="w-3.5 h-3.5" /> +{log.amount_ml} ml
                  </span>
                  <span className="text-[var(--text-muted)] text-[11px] tabular">
                    {new Date(log.logged_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
