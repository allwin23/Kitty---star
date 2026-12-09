'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores';
import { getPartnerProfile } from '@/services/planner-read.service';
import { testingService } from '@/services/backend';
import { supabase } from '@/lib/supabase';
import { Users, LogOut, RotateCcw, Play, CheckCircle2, Smartphone, PlusSquare } from 'lucide-react';
import { getCurrentPlan } from '@/services/planner-read.service';
import { todayIso } from '@/lib/supabase-helpers';
import { sortWidgetTasks } from '@/stores/pomodoro-rules';
import { unlockAudio } from '@/lib/audio';
import {
  getAndroidWidgetStatus,
  requestAndroidPinWidget,
  syncAndroidWidgetTasks,
  type AndroidWidgetStatus,
} from '@/lib/android-widget-bridge';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const { user, profile, logout } = useAuthStore();
  const [resetting, setResetting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showMobileGuide, setShowMobileGuide] = useState(false);
  const [addedToHome, setAddedToHome] = useState(false);
  const [androidWidget, setAndroidWidget] = useState<AndroidWidgetStatus>({
    isNativeAndroid: false,
    canPin: false,
    widgetCount: 0,
  });
  const today = todayIso();

  useEffect(() => {
    setAndroidWidget(getAndroidWidgetStatus());
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setAddedToHome(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleAddMobileWidget = async () => {
    const rawTasks = (planQ.data as { current_tasks?: any[] } | null)?.current_tasks ?? [];
    await syncAndroidWidgetTasks(rawTasks, today);

    if (androidWidget.isNativeAndroid) {
      const pinRes = requestAndroidPinWidget();
      setAndroidWidget(getAndroidWidgetStatus());
      if (pinRes.status === 'requested') {
        setAddedToHome(true);
        return;
      }
    }

    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setAddedToHome(true);
        setInstallPrompt(null);
        return;
      }
    }
    setShowMobileGuide((prev) => !prev);
  };

  const partnerQ = useQuery({
    queryKey: ['partner-profile'],
    queryFn: () => getPartnerProfile(),
    enabled: !!user,
  });

  const planQ = useQuery({
    queryKey: ['current-plan', today],
    queryFn: () => getCurrentPlan(today),
    enabled: !!user,
  });

  const previewTasks = sortWidgetTasks(
    ((planQ.data as { current_tasks?: any[] } | null)?.current_tasks ?? []),
  ).slice(0, 3);

  const partner = partnerQ.data;

  const handleResetData = async () => {
    if (window.confirm('⚠️ Danger Zone: Are you sure you want to reset all daily plans, tasks, submissions, reports, and notification history?')) {
      setResetting(true);
      try {
        await testingService.resetAllData();
        queryClient.clear();
        alert('Database successfully reset to clean state!');
      } catch (err: any) {
        alert(`Failed to reset: ${err.message}`);
      } finally {
        setResetting(false);
      }
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <HeaderTitleCard
          title="Account & Study Settings"
          subtitle="Manage your profile, partner pairing, and study preferences"
        />

        {/* User Details Card */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-[18px] text-white flex items-center justify-center text-2xl font-bold shrink-0"
              style={{
                backgroundColor: 'var(--sidebar-surface)',
                boxShadow: 'var(--shadow-raised-sm)',
              }}
            >
              {profile?.full_name ? profile.full_name[0].toUpperCase() : '🐱'}
            </div>
            <div>
              <h3 className="text-lg font-bold text-[var(--text-primary)] font-heading">
                {profile?.full_name || 'Study Explorer'}
              </h3>
              <p className="text-xs font-medium text-[var(--text-muted)]">{user?.email}</p>
              <span
                className="inline-block mt-1.5 text-[10px] font-bold uppercase tracking-[0.06em] px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-signal-text)',
                }}
              >
                Dual-Accountability Member
              </span>
            </div>
          </div>
        </Card>

        {/* Connected Study Partner Card */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="neu-section-bar-teal" />
              <Users className="w-4 h-4 text-[var(--accent-secondary)]" />
              <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                Connected Study Partner
              </h4>
            </div>
            {partner ? (
              <span
                className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--semantic-success-soft)',
                  color: 'var(--semantic-success)',
                }}
              >
                Active Pairing
              </span>
            ) : null}
          </div>

          {partner ? (
            <div className="p-4 rounded-[14px] neu-well flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {partner.full_name || 'Partner'}
                </p>
                <p className="text-xs text-[var(--text-muted)]">{partner.email}</p>
              </div>
              <Button
                variant="tertiary"
                size="sm"
                className="text-[var(--semantic-danger)] hover:bg-[var(--semantic-danger-soft)]"
                onClick={async () => {
                  if (window.confirm('Are you sure you want to unlink from your partner?')) {
                    await supabase.from('profiles').update({ partner_id: null }).eq('id', user!.id);
                    window.location.reload();
                  }
                }}
              >
                Unlink
              </Button>
            </div>
          ) : (
            <div className="p-4 rounded-[14px] neu-well flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                No study partner linked yet. Share an invite code to pair up!
              </p>
              <Link href="/partner-linking">
                <Button size="sm">Link Partner</Button>
              </Link>
            </div>
          )}
        </Card>

        {/* Adding Widget Card (Mobile Home Screen Widget) */}
        <Card id="adding-widget" className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="neu-section-bar" />
              <Smartphone className="w-4 h-4 text-[var(--accent-primary)]" />
              <h4 className="text-base font-bold text-[var(--text-primary)] font-heading">
                Adding Widget
              </h4>
            </div>
            <span
              className="text-xs font-bold px-2.5 py-0.5 rounded-full"
              style={
                addedToHome
                  ? {
                      backgroundColor: 'var(--semantic-success-soft)',
                      color: 'var(--semantic-success)',
                    }
                  : {
                      backgroundColor: 'var(--surface-well)',
                      color: 'var(--text-primary)',
                    }
              }
            >
              {addedToHome ? 'Added to Home Screen' : 'Mobile Home Screen'}
            </span>
          </div>

          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Place <strong>Today&apos;s To-Do &amp; Focus</strong> directly on your mobile phone&apos;s home
            screen. Tapping any task from the mobile home-screen widget launches Pomodoro for that
            specific task in the full-screen Swiss design takeover.
          </p>

          {/* Live Mobile Home-Screen Widget Preview */}
          <div className="p-3.5 rounded-[14px] neu-well border border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-[var(--accent-primary)]">
              <span>Today&apos;s To-Do &amp; Focus (Mobile Widget Preview)</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-primary)] text-[var(--surface-card)] text-[10px]">
                Home Screen
              </span>
            </div>
            {previewTasks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-1">
                No tasks scheduled yet — tasks added in Today&apos;s Plan appear automatically.
              </p>
            ) : (
              previewTasks.map((task) => {
                const done = task.status === 'completed';
                return (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] bg-[var(--surface-card)] border border-[var(--border-hairline)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          done ? 'text-[var(--semantic-success)]' : 'text-[var(--accent-primary)]'
                        }`}
                      />
                      <span
                        className={`text-xs font-semibold truncate ${
                          done ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {task.title}
                      </span>
                    </div>
                    {!done ? (
                      <Link
                        href={`/pomodoro?taskId=${encodeURIComponent(task.id)}&autoStart=1&fullScreen=1`}
                        onClick={() => unlockAudio()}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[7px] bg-[var(--accent-primary)] text-[var(--surface-card)] text-[10px] font-bold shrink-0 hover:opacity-90"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        <span>{task.estimated_minutes ?? 25}m</span>
                      </Link>
                    ) : (
                      <span className="text-[10px] font-bold text-[var(--semantic-success)] shrink-0">
                        Done
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="sm"
              variant="primary"
              onClick={() => void handleAddMobileWidget()}
              icon={<PlusSquare className="w-3.5 h-3.5" />}
            >
              {installPrompt ? 'Add Widget to Mobile Home Screen' : 'Adding Widget to Mobile Home Screen'}
            </Button>
          </div>

          {showMobileGuide && (
            <div className="p-3.5 rounded-[12px] bg-[var(--surface-well)] border border-[var(--border-control)] space-y-1.5 text-xs text-[var(--text-primary)]">
              <p className="font-bold">How to place on your Mobile Home Screen:</p>
              <p className="text-[var(--text-muted)] leading-relaxed">
                <strong>Android App (Timer23):</strong> Long-press empty space on your phone&apos;s Home
                Screen &rarr; tap <strong>Widgets</strong> &rarr; select <strong>Timer23</strong>{' '}
                &rarr; drag <strong>Today&apos;s To-Do &amp; Focus</strong> onto your home screen.
              </p>
              <p className="text-[var(--text-muted)] leading-relaxed">
                <strong>Mobile Browser:</strong> Tap Chrome menu (<strong>⋮</strong>) &rarr;{' '}
                <strong>Add to Home screen</strong> (or iOS Safari Share &rarr;{' '}
                <strong>Add to Home Screen</strong>).
              </p>
            </div>
          )}
        </Card>

        {/* Developer Testing / Reset Tool */}
        <Card className="p-6 space-y-3">
          <div className="flex items-center gap-2">
            <div className="neu-section-bar" />
            <h4 className="micro-label text-[var(--semantic-danger)]">
              Developer &amp; Reset Tools
            </h4>
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Reset all daily plans, tasks, submissions, reports, and notification histories back to a clean slate.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleResetData}
            loading={resetting}
            className="text-[var(--semantic-danger)]"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            Reset Database (Unseed)
          </Button>
        </Card>

        {/* Sign Out Button */}
        <Button
          variant="secondary"
          size="lg"
          className="w-full text-[var(--semantic-danger)]"
          onClick={() => void logout()}
          icon={<LogOut className="w-4 h-4" />}
        >
          Sign Out of Companion Space
        </Button>
      </div>
    </AppShell>
  );
}
