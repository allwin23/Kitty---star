'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  CheckSquare,
  Timer,
  BarChart2,
  Grid,
  User,
  LogOut,
  ChevronDown,
  Zap,
  BookOpen,
  Droplets,
  MessageSquare,
  Trophy,
  Compass,
  ShieldAlert,
} from 'lucide-react';
import { NotificationBadge } from '@/components/ui/NotificationBadge';
import { useAuthStore } from '@/stores';
import clsx from 'clsx';

export function Navbar() {
  const pathname = usePathname();
  const { user, profile, logout } = useAuthStore();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const mainNav = [
    { name: 'Home', href: '/home', icon: Home },
    { name: 'Plan', href: '/accountability', icon: CheckSquare },
    { name: 'Timer', href: '/pomodoro', icon: Timer },
    { name: 'Stats', href: '/statistics', icon: BarChart2 },
  ];

  const tools = [
    { name: 'Duolingo Journey', href: '/journey', icon: Compass, desc: 'Milestones & Surprise Rewards' },
    { name: 'Spaced Flashcards', href: '/flashcards', icon: Zap, desc: 'SM-2 Memory Revision' },
    { name: 'English & AI Writing', href: '/english', icon: MessageSquare, desc: 'Vocabulary & Gemini Evaluation' },
    { name: 'PYQ Mock Exams', href: '/pyq', icon: BookOpen, desc: 'Timed Test Simulations' },
    { name: 'Water & Hydration', href: '/water', icon: Droplets, desc: 'Fluid Tracker & Streaks' },
    { name: 'Urge Control & Detox', href: '/urge-control', icon: ShieldAlert, desc: 'Dopamine Interruption Dice' },
    { name: 'Achievements & Badges', href: '/achievements', icon: Trophy, desc: 'Milestone Recognition' },
  ];

  return (
    <header className="sticky top-0 z-40 w-full px-4 sm:px-6 pt-3 pb-2">
      <div className="max-w-5xl mx-auto flex items-center justify-between neu-card rounded-[20px] px-4 py-2.5">
        {/* Brand */}
        <Link href="/home" className="flex items-center gap-2.5 group">
          <div
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-base"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: '#FFEFC4',
            }}
          >
            🐱
          </div>
          <div>
            <span className="font-heading font-bold text-lg text-[var(--text-primary)] tracking-[-0.01em] group-hover:text-[var(--accent-primary-text)] transition-colors leading-none block">
              Kitty &amp; Star
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
              StudyPartner
            </span>
          </div>
        </Link>

        {/* Desktop Nav Items */}
        <nav className="hidden md:flex items-center gap-1.5">
          {mainNav.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.name}
                href={item.href}
                className={clsx(
                  'flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors',
                  isActive
                    ? 'bg-[var(--accent-primary)] text-[#FFEFC4]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-well)]'
                )}
              >
                <Icon
                  className={clsx(
                    'w-4 h-4',
                    isActive ? 'text-[var(--accent-tertiary)]' : 'text-[var(--text-muted)]'
                  )}
                />
                <span>{item.name}</span>
              </Link>
            );
          })}

          {/* Tools Dropdown */}
          <div className="relative">
            <button
              onClick={() => setToolsOpen(!toolsOpen)}
              onBlur={() => setTimeout(() => setToolsOpen(false), 200)}
              className={clsx(
                'flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors',
                toolsOpen
                  ? 'bg-[var(--surface-well)] text-[var(--accent-primary-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-well)]'
              )}
            >
              <Grid className="w-4 h-4" />
              <span>Tools</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {toolsOpen && (
              <div className="absolute right-0 top-full mt-2.5 w-72 neu-popover rounded-[18px] p-2 z-50 neu-fade-up">
                <div className="px-3 py-1.5 micro-label">
                  Specialized Modules
                </div>
                {tools.map((t) => {
                  const ToolIcon = t.icon;
                  return (
                    <Link
                      key={t.name}
                      href={t.href}
                      className="flex items-center gap-2.5 p-2 rounded-[12px] hover:bg-[var(--surface-well)] text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] transition-colors"
                    >
                      <div className="w-8 h-8 rounded-[10px] bg-[var(--accent-secondary-soft)] text-[var(--accent-secondary)] flex items-center justify-center shrink-0 border border-[var(--border-hairline)]">
                        <ToolIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold">{t.name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{t.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Right side: Notifications & Profile */}
        <div className="flex items-center gap-2.5">
          <NotificationBadge />

          <div className="relative">
            <button
              onClick={() => setProfileOpen(!profileOpen)}
              onBlur={() => setTimeout(() => setProfileOpen(false), 200)}
              className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-[10px] bg-[var(--surface-well)] hover:bg-[var(--surface-recessed)] border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-primary)] transition-colors"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: 'var(--accent-secondary)' }}
              >
                {profile?.full_name ? profile.full_name[0].toUpperCase() : '🐱'}
              </div>
              <span className="hidden sm:inline max-w-[96px] truncate">
                {profile?.full_name?.split(' ')[0] ?? 'Profile'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-full mt-2.5 w-60 neu-popover rounded-[18px] p-2 z-50 neu-fade-up">
                <div className="px-3 py-2 border-b border-[var(--border-hairline)] mb-1.5">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {profile?.full_name || 'Study Explorer'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.email}</p>
                  {profile?.partner_id ? (
                    <span
                      className="inline-block mt-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--semantic-success-soft)',
                        color: 'var(--semantic-success)',
                      }}
                    >
                      🤝 Partner Linked
                    </span>
                  ) : (
                    <Link
                      href="/partner-linking"
                      className="inline-block mt-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full hover:underline"
                      style={{
                        backgroundColor: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary-text)',
                      }}
                    >
                      🔗 Link Partner
                    </Link>
                  )}
                </div>

                <Link
                  href="/profile"
                  className="flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-[var(--surface-well)] text-xs font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary-text)] transition-colors"
                >
                  <User className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Profile &amp; Settings</span>
                </Link>

                <button
                  onClick={() => void logout()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-[10px] hover:bg-[var(--semantic-danger-soft)] text-xs font-semibold text-[var(--semantic-danger)] transition-colors text-left"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
