'use client';
import React, { useEffect } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { HeaderTitleCard } from '@/components/ui/HeaderTitleCard';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { EmptyState } from '@/components/ui/EmptyState';
import { useNotificationStore } from '@/stores/notification-store';
import { useAuthStore } from '@/stores';
import { Bell, CheckCheck } from 'lucide-react';
import clsx from 'clsx';

export default function NotificationsPage() {
  const { user } = useAuthStore();
  const {
    notifications,
    unreadCount,
    loading,
    activeFilter,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    clearAll,
    setActiveFilter,
  } = useNotificationStore();

  useEffect(() => {
    if (user) {
      void fetchNotifications();
    }
  }, [user, fetchNotifications]);

  const filtered = notifications.filter((n) => {
    if (activeFilter === 'unread') return !n.read_at;
    if (activeFilter === 'partner') return n.category === 'partner';
    if (activeFilter === 'study') return n.category === 'study';
    if (activeFilter === 'water') return n.category === 'water';
    if (activeFilter === 'achievements') return n.category === 'achievements';
    return true;
  });

  const filterChips = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: `Unread (${unreadCount})` },
    { id: 'partner', label: 'Partner' },
    { id: 'study', label: 'Study' },
    { id: 'water', label: 'Water' },
  ];

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <HeaderTitleCard
            title="Notification Center"
            subtitle="Updates on study goals, partner submissions, and milestones"
          />
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void markAllAsRead()}
              icon={<CheckCheck className="w-3.5 h-3.5" />}
            >
              Mark Read
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void clearAll()}
              className="text-[var(--semantic-danger)]"
            >
              Clear
            </Button>
          </div>
        </div>

        {/* Recessed Ocean Filter Tray */}
        <div className="flex flex-wrap rounded-[14px] neu-canvas-tray p-1.5 gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setActiveFilter(chip.id)}
              className={clsx(
                'px-3.5 py-1.5 rounded-[10px] text-xs font-bold tabular transition-all',
                activeFilter === chip.id
                  ? 'bg-[var(--surface-card)] text-[var(--accent-primary)] shadow-sm'
                  : 'text-[var(--text-on-canvas-muted)] hover:text-[var(--text-on-canvas)]'
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {loading ? (
          <Loading message="Syncing notifications…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-7 h-7" />}
            title="No notifications here"
            description="You're all caught up! Updates from your study partner will appear here."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <Card
                key={item.id}
                hoverEffect={!item.read_at}
                onClick={() => !item.read_at && markAsRead(item.id)}
                className={clsx(
                  'p-4 cursor-pointer flex items-start justify-between gap-3',
                  item.read_at && 'opacity-75'
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.read_at && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      />
                    )}
                    <h4 className="text-xs font-bold text-[var(--text-primary)]">{item.title}</h4>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{item.body}</p>
                  <span className="text-[10px] text-[var(--text-faint)] font-semibold tabular block pt-0.5">
                    {new Date(item.created_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
