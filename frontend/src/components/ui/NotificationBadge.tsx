'use client';
import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useNotificationStore } from '@/stores/notification-store';
import { emitCompanionEvent } from '@/stores/companion-store';
import { useAuthStore } from '@/stores';

const MEDALLION_BADGE_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--accent-primary)',
  boxShadow:
    '4px 5px 12px rgba(4, 34, 50, 0.34), -2px -2px 6px rgba(255, 253, 244, 0.24), inset 2px 2px 4px rgba(125, 186, 224, 0.48), inset -2px -2px 4px rgba(4, 34, 50, 0.35)',
};

export function NotificationBadge() {
  const user = useAuthStore((s) => s.user);
  const { unreadCount, fetchNotifications } = useNotificationStore();
  const prevCountRef = useRef<number>(0);

  useEffect(() => {
    if (user) {
      void fetchNotifications();
    }
  }, [user, fetchNotifications]);

  useEffect(() => {
    if (unreadCount > prevCountRef.current && unreadCount > 0) {
      emitCompanionEvent('NotificationAlert');
    }
    prevCountRef.current = unreadCount;
  }, [unreadCount]);

  return (
    <Link
      href="/notifications"
      aria-label="Notifications"
      style={MEDALLION_BADGE_STYLE}
      className="relative w-11 h-11 rounded-full border-2 border-[var(--surface-card)] flex items-center justify-center text-[var(--surface-card)] hover:-translate-y-0.5 hover:scale-105 active:translate-y-0 active:scale-95 transition-all duration-150 shrink-0"
    >
      <Bell className="w-4 h-4 stroke-[2.3]" />
      {unreadCount > 0 && (
        <span
          className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 text-[10px] font-extrabold tabular rounded-full border-2 border-[var(--surface-card)] flex items-center justify-center"
          style={{
            backgroundColor: 'var(--accent-tertiary)',
            color: 'var(--accent-tertiary-ink)',
          }}
        >
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </Link>
  );
}
