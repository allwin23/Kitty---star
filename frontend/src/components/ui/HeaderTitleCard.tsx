'use client';
import React from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { ArrowLeft, Star } from 'lucide-react';

interface HeaderTitleCardProps {
  title: string;
  subtitle?: string;
  backUrl?: string;
  rightContent?: React.ReactNode;
  className?: string;
}

const MEDALLION_POP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--accent-primary)',
  boxShadow:
    '4px 5px 12px rgba(4, 34, 50, 0.34), -2px -2px 6px rgba(255, 253, 244, 0.24), inset 2px 2px 4px rgba(125, 186, 224, 0.48), inset -2px -2px 4px rgba(4, 34, 50, 0.35)',
};

const PILL_POP_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--surface-card)',
  boxShadow:
    '5px 6px 14px rgba(4, 34, 50, 0.28), -2px -2px 8px rgba(255, 253, 244, 0.16), inset 2px 2px 4px rgba(255, 253, 244, 0.88), inset -2px -2px 4px rgba(210, 188, 130, 0.45)',
};

export function HeaderTitleCard({
  title,
  subtitle,
  backUrl,
  rightContent,
  className,
}: HeaderTitleCardProps) {
  const medallionClasses =
    'w-11 h-11 rounded-full shrink-0 -mr-4 relative z-10 flex items-center justify-center border-2 border-[var(--surface-card)] text-[var(--surface-card)] transition-all duration-150';

  return (
    <div className={clsx('inline-flex items-center max-w-full', className)}>
      {/* Pop-Out 3D Neumorphic Circular Medallion Seal (Beige Star or Back Arrow) */}
      {backUrl ? (
        <Link
          href={backUrl}
          aria-label="Go back"
          style={MEDALLION_POP_STYLE}
          className={`${medallionClasses} hover:-translate-y-0.5 hover:scale-105 active:translate-y-0 active:scale-95`}
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
        </Link>
      ) : (
        <div aria-hidden="true" style={MEDALLION_POP_STYLE} className={medallionClasses}>
          <Star className="w-4 h-4 text-[var(--surface-card)] fill-[var(--surface-card)]" />
        </div>
      )}

      {/* Pop-Out 3D Neumorphic Light-Beige Capsule Body */}
      <div
        style={PILL_POP_STYLE}
        className="flex-1 flex items-center justify-between gap-2.5 rounded-full border border-[rgba(255,239,196,0.35)] pl-7 pr-3.5 sm:pr-5 py-2.5 min-w-0"
      >
        <div className="flex flex-col justify-center min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tracking-tight leading-snug truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11px] text-[var(--accent-primary)] font-semibold leading-tight mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>

        {rightContent && <div className="shrink-0">{rightContent}</div>}
      </div>
    </div>
  );
}
