'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CheckSquare, Timer, BarChart2, Grid } from 'lucide-react';
import clsx from 'clsx';

export function BottomNav() {
  const pathname = usePathname();

  const navItems = [
    { name: 'Home', href: '/home', icon: Home },
    { name: 'Plan', href: '/accountability', icon: CheckSquare },
    { name: 'Timer', href: '/pomodoro', icon: Timer },
    { name: 'Stats', href: '/statistics', icon: BarChart2 },
    { name: 'Tools', href: '/profile', icon: Grid },
  ];

  return (
    <div className="fixed bottom-3 inset-x-0 z-40 px-4 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto max-w-md mx-auto h-[62px] rounded-full bg-[var(--surface-card)] border border-[#F97316]/35 px-3 flex items-center justify-around"
        style={{ boxShadow: 'var(--shadow-raised)' }}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || (item.href !== '/home' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.name}
              href={item.href}
              aria-label={item.name}
              className={clsx(
                'flex flex-col items-center justify-center w-14 h-11 rounded-full transition-colors gap-0.5',
                isActive
                  ? 'bg-[var(--accent-primary)] text-[#FFEFC4]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-well)]'
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] font-semibold leading-none">{item.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
