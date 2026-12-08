'use client';
import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Compass,
  Trophy,
  BookOpen,
  Zap,
  Droplets,
  MessageSquare,
  ChevronRight,
  Flag,
} from 'lucide-react';

interface ToolItem {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLS: ToolItem[] = [
  {
    id: 'accountability',
    title: 'Accountability',
    subtitle: 'Plan daily study blocks and share proof with your partner.',
    route: '/accountability',
    icon: CheckCircle2,
  },
  {
    id: 'campaign',
    title: 'Campaign',
    subtitle: 'Set target dates, calculate pace, and pin goals to Home.',
    route: '/campaign',
    icon: Flag,
  },
  {
    id: 'journey',
    title: 'Journey',
    subtitle: 'Earn XP toward checkpoints and unlock partner surprises.',
    route: '/journey',
    icon: Compass,
  },
  {
    id: 'achievements',
    title: 'Achievements',
    subtitle: 'View earned study badges and track upcoming milestones.',
    route: '/achievements',
    icon: Trophy,
  },
  {
    id: 'pyq',
    title: 'Practice',
    subtitle: 'Attempt previous year questions and track exam accuracy.',
    route: '/pyq',
    icon: BookOpen,
  },
  {
    id: 'flashcards',
    title: 'Flashcards',
    subtitle: 'Revise tricky concepts daily using spaced repetition cards.',
    route: '/flashcards',
    icon: Zap,
  },
  {
    id: 'water',
    title: 'Hydration',
    subtitle: 'Log daily water intake targets and keep hydration streaks.',
    route: '/water',
    icon: Droplets,
  },
  {
    id: 'english',
    title: 'English',
    subtitle: 'Master new vocabulary, grammar sets, and AI writing reviews.',
    route: '/english',
    icon: MessageSquare,
  },
];

const NEU_DARK_BEIGE_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--surface-recessed)',
  boxShadow: '3px 3px 6px rgba(6, 59, 84, 0.16), -2px -2px 5px rgba(255, 253, 244, 0.72)',
};

const NEU_BLUE_TITLE_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--accent-primary)',
  boxShadow: '3px 3px 6px rgba(4, 34, 50, 0.24), -2px -2px 5px rgba(77, 141, 186, 0.28)',
};

export function CreativeToolsGrid() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        return (
          <Link
            key={tool.id}
            href={tool.route}
            className="group relative overflow-hidden rounded-[18px] neu-card neu-lift p-4 flex flex-col justify-between min-h-[112px]"
          >
            {/* Background Corner Watermark Icon */}
            <div className="absolute -right-3 -bottom-3 z-0 pointer-events-none opacity-[0.14] group-hover:opacity-[0.24] transition-opacity duration-200">
              <Icon className="w-20 h-20 text-[var(--accent-primary)] stroke-[1.9]" />
            </div>

            {/* Top row: dark-beige 3D neumorphic icon box + title box right next to it */}
            <div className="flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  style={NEU_DARK_BEIGE_STYLE}
                  className="w-10 h-10 shrink-0 rounded-[12px] border border-[rgba(6,59,84,0.08)] flex items-center justify-center text-[var(--accent-primary)] transition-all duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0 group-active:shadow-[var(--shadow-pressed)]"
                >
                  <Icon className="w-[18px] h-[18px] stroke-[2.3]" />
                </div>

                <div
                  style={NEU_BLUE_TITLE_STYLE}
                  className="h-10 min-w-0 px-3 rounded-[12px] border border-[rgba(4,34,50,0.16)] flex items-center transition-all duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0 group-active:shadow-[inset_2px_2px_4px_rgba(4,34,50,0.35)]"
                >
                  <h5 className="text-xs sm:text-sm font-bold text-[var(--surface-card)] transition-colors truncate">
                    {tool.title}
                  </h5>
                </div>
              </div>

              <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-faint)] group-hover:text-[var(--accent-primary)] transition-colors" />
            </div>

            {/* Bottom row: clean 2-line plain blue subtext without any card box */}
            <p className="pt-3 relative z-10 text-xs font-semibold text-[var(--accent-primary)] leading-snug line-clamp-2 min-h-[34px]">
              {tool.subtitle}
            </p>
          </Link>
        );
      })}
    </div>
  );
}
