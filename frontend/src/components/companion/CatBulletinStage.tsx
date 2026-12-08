'use client';

import React, { useEffect, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { StarryBeigeBackdrop } from '@/components/ui/StarryBeigeBackdrop';
import { useCompanionStore } from '@/stores/companion-store';

export function CatBulletinStage() {
  const { activeScenario, queue, nextScenario } = useCompanionStore();
  const [typedText, setTypedText] = useState(activeScenario.subtext);

  // Subtle typewriter reveal for incoming scenario text
  useEffect(() => {
    const fullText = activeScenario.subtext;
    let idx = 0;
    setTypedText('');

    const interval = setInterval(() => {
      idx += 1;
      if (idx <= fullText.length) {
        setTypedText(fullText.slice(0, idx));
      } else {
        clearInterval(interval);
      }
    }, 24);

    return () => clearInterval(interval);
  }, [activeScenario]);

  // Auto-advance every 45 seconds (same cadence as Expo CatBulletinStage)
  useEffect(() => {
    const timer = setInterval(() => {
      nextScenario();
    }, 45000);
    return () => clearInterval(timer);
  }, [nextScenario]);

  return (
    <div className="flex items-stretch gap-3 sm:gap-4">
      {/* 1. Separate Expanded Cat Photo Card */}
      <div className="shrink-0 w-36 sm:w-44 rounded-[22px] neu-card p-2 sm:p-2.5 flex items-center justify-center">
        <div className="w-full h-32 sm:h-36 rounded-[16px] neu-well p-1.5 flex items-center justify-center overflow-hidden">
          <img
            src={activeScenario.imageSrc}
            alt={activeScenario.headline}
            className="w-full h-full object-contain rounded-[12px]"
            onError={(e) => {
              (e.target as HTMLImageElement).src = '/icon.png';
            }}
          />
        </div>
      </div>

      {/* 2. Chaotic Beige & Rare Blue Star-Filled Cat Wisdom Card with Elevated Text Box */}
      <div
        className="flex-1 min-w-0 rounded-[22px] neu-card p-3 sm:p-3.5 relative overflow-hidden flex flex-col gap-2.5"
        style={{ backgroundColor: 'var(--surface-well)' }}
      >
        <StarryBeigeBackdrop />

        {/* Top Bar (Crisp Capsules Over Background Stars) */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--surface-card)] border border-[var(--accent-primary)]/20">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" />
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-primary-text)]">
              Cat Wisdom
            </span>
          </div>

          <button
            type="button"
            onClick={nextScenario}
            aria-label={queue.length > 0 ? `Next (${queue.length} queued)` : 'Next message'}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--accent-primary-text)] bg-[var(--surface-card)] hover:opacity-90 border border-[var(--accent-primary)]/20 px-2.5 py-0.5 rounded-full transition-opacity shrink-0"
          >
            <span>{queue.length > 0 ? `+${queue.length} Next` : 'Next'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Properly Resized Elevated Light-Beige Message Text Box */}
        <div
          className="relative z-10 flex-1 rounded-[15px] bg-[var(--surface-card)] border border-[var(--accent-primary)]/20 px-3.5 py-2.5 flex items-center gap-2.5"
          style={{ boxShadow: 'var(--shadow-popover)' }}
        >
          <span
            aria-hidden="true"
            className="w-1 self-stretch rounded-full bg-[var(--accent-primary-text)] shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              <h3 className="text-sm font-extrabold text-[var(--accent-primary-text)] truncate">
                {activeScenario.headline}
              </h3>
            </div>

            <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-snug line-clamp-2">
              {typedText}
              {typedText.length < activeScenario.subtext.length && (
                <span className="text-[var(--accent-primary)] font-extrabold">|</span>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
