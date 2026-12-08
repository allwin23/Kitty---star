'use client';

import React from 'react';
import { Sparkles, Star } from 'lucide-react';

export const CHAOTIC_BEIGE_BLUE_STARS = [
  // Dense, playfully clustered theme dark-beige stars across top, middle, and bottom
  { kind: 'star', shade: 'recessed', size: 24, pos: '-top-2 -left-1 -rotate-12' },
  { kind: 'star', shade: 'recessed', size: 15, pos: 'top-2 left-[5%] rotate-[28deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 18, pos: 'top-0.5 left-[12%] rotate-[18deg]' },
  { kind: 'star', shade: 'recessed', size: 28, pos: '-top-1.5 left-[20%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 17, pos: 'top-3 left-[27%] -rotate-[20deg]' },
  { kind: 'star', shade: 'recessed', size: 16, pos: 'top-2.5 left-[34%] -rotate-[16deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 22, pos: '-top-1 left-[41%] rotate-6' },
  { kind: 'star', shade: 'recessed', size: 18, pos: 'top-3 left-[49%] -rotate-[22deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 20, pos: 'top-0.5 left-[56%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 26, pos: '-top-1 left-[64%] -rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 16, pos: 'top-3 left-[72%] rotate-[15deg]' },
  { kind: 'star', shade: 'recessed', size: 20, pos: 'top-1.5 right-[18%] rotate-[24deg]' },
  { kind: 'star', shade: 'recessed', size: 14, pos: 'top-3.5 right-[9%] -rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 24, pos: '-top-1 right-2 -rotate-12' },

  { kind: 'star', shade: 'recessed', size: 20, pos: 'top-[22%] -left-1.5 rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 17, pos: 'top-[33%] left-2.5 -rotate-[18deg]' },
  { kind: 'star', shade: 'recessed', size: 22, pos: 'top-[19%] left-[17%] rotate-[15deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 18, pos: 'top-[31%] left-[25%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 16, pos: 'top-[26%] left-[37%] -rotate-12' },
  { kind: 'star', shade: 'recessed', size: 21, pos: 'top-[36%] left-[44%] rotate-[22deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 19, pos: 'top-[21%] right-[30%] rotate-[20deg]' },
  { kind: 'star', shade: 'recessed', size: 18, pos: 'top-[28%] right-[20%] -rotate-12' },
  { kind: 'star', shade: 'recessed', size: 22, pos: 'top-[36%] right-[11%] rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 20, pos: 'top-[22%] right-1.5 rotate-[16deg]' },
  { kind: 'star', shade: 'recessed', size: 24, pos: 'top-[46%] -right-1.5 -rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 16, pos: 'top-[54%] left-1 rotate-12' },
  { kind: 'star', shade: 'recessed', size: 20, pos: 'top-[48%] left-[15%] -rotate-12' },
  { kind: 'star', shade: 'recessed', size: 23, pos: 'top-[50%] left-[33%] rotate-[18deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 18, pos: 'top-[47%] left-[53%] -rotate-[14deg]' },
  { kind: 'star', shade: 'recessed', size: 19, pos: 'top-[53%] right-[26%] rotate-[24deg]' },

  { kind: 'star', shade: 'recessed', size: 22, pos: 'bottom-[24%] left-0.5 rotate-[20deg]' },
  { kind: 'star', shade: 'recessed', size: 16, pos: 'bottom-[18%] left-[11%] -rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 20, pos: 'bottom-[26%] left-[24%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 18, pos: 'bottom-[21%] left-[40%] -rotate-[18deg]' },
  { kind: 'star', shade: 'recessed', size: 21, pos: 'bottom-[25%] right-[35%] rotate-[14deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 18, pos: 'bottom-[20%] right-3 -rotate-[15deg]' },
  { kind: 'star', shade: 'recessed', size: 17, pos: 'bottom-[15%] right-[12%] rotate-[25deg]' },

  { kind: 'star', shade: 'recessed', size: 28, pos: '-bottom-2.5 left-1.5 -rotate-12' },
  { kind: 'sparkles', shade: 'recessed', size: 16, pos: 'bottom-0.5 left-[8%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 18, pos: 'bottom-1 left-[16%] rotate-[22deg]' },
  { kind: 'star', shade: 'recessed', size: 15, pos: 'bottom-2 left-[23%] -rotate-[25deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 22, pos: '-bottom-1 left-[29%] -rotate-12' },
  { kind: 'star', shade: 'recessed', size: 24, pos: '-bottom-1 left-[39%] rotate-[14deg]' },
  { kind: 'star', shade: 'recessed', size: 16, pos: 'bottom-1 left-[50%] -rotate-[24deg]' },
  { kind: 'star', shade: 'recessed', size: 20, pos: '-bottom-1 left-[59%] -rotate-[18deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 17, pos: 'bottom-1.5 left-[67%] rotate-[16deg]' },
  { kind: 'sparkles', shade: 'recessed', size: 22, pos: '-bottom-1 right-[20%] rotate-12' },
  { kind: 'star', shade: 'recessed', size: 26, pos: '-bottom-2 right-4 -rotate-[14deg]' },
  { kind: 'star', shade: 'recessed', size: 18, pos: 'bottom-1 -right-1 rotate-[19deg]' },

  // Rare ocean-blue accent stars sprinkled lightly across the cards
  { kind: 'star', shade: 'canvas', size: 17, pos: 'top-2 left-[46%] rotate-[19deg]' },
  { kind: 'sparkles', shade: 'secondary', size: 16, pos: 'top-[42%] left-1.5 -rotate-12' },
  { kind: 'star', shade: 'secondary', size: 15, pos: 'top-[19%] right-[11%] rotate-[26deg]' },
  { kind: 'star', shade: 'canvas', size: 16, pos: 'top-[56%] right-[17%] -rotate-12' },
  { kind: 'star', shade: 'canvas', size: 16, pos: 'bottom-1 left-[74%] -rotate-[16deg]' },
  { kind: 'sparkles', shade: 'canvas', size: 15, pos: 'bottom-[30%] right-1.5 rotate-12' },
] as const;

const OUTLINE_ACCENT_INDICES = new Set([11, 26, 44]); // 3 stars outlined in blue here and there

export function StarryBeigeBackdrop({
  outlineBeigeStars = false,
}: {
  outlineBeigeStars?: boolean;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
      {CHAOTIC_BEIGE_BLUE_STARS.map((item, idx) => {
        const useBlueOutline = outlineBeigeStars && item.shade === 'recessed' && OUTLINE_ACCENT_INDICES.has(idx);
        const fillClass =
          item.shade === 'recessed'
            ? useBlueOutline
              ? 'text-[var(--accent-primary)] fill-[var(--surface-recessed)]'
              : 'text-[var(--surface-recessed)] fill-[var(--surface-recessed)]'
            : item.shade === 'canvas'
              ? 'text-[var(--surface-canvas)] fill-[var(--surface-canvas)]'
              : 'text-[var(--accent-secondary)] fill-[var(--accent-secondary)]';

        const strokeClass =
          item.shade === 'recessed'
            ? useBlueOutline
              ? 'text-[var(--accent-primary)]'
              : 'text-[var(--surface-recessed)]'
            : item.shade === 'canvas'
              ? 'text-[var(--surface-canvas)]'
              : 'text-[var(--accent-secondary)]';

        return item.kind === 'star' ? (
          <Star
            key={idx}
            size={item.size}
            strokeWidth={useBlueOutline ? 1.5 : 1.6}
            className={`absolute ${item.pos} ${fillClass}`}
          />
        ) : (
          <Sparkles
            key={idx}
            size={item.size}
            strokeWidth={1.7}
            className={`absolute ${item.pos} ${strokeClass}`}
          />
        );
      })}
    </div>
  );
}
