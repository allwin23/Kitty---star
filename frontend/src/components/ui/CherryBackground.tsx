'use client';
import React from 'react';
import { usePathname } from 'next/navigation';

export const GRID_SIZE = 56;

// Static light-beige 4-point star tile anchored cleanly to every 56px grid corner intersection
const INTERSECTION_STAR_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
    <path d="M0 -4.5 L1.1 -1.1 L4.5 0 L1.1 1.1 L0 4.5 L-1.1 1.1 L-4.5 0 L-1.1 -1.1 Z" fill="rgba(255,239,196,0.48)"/>
    <path d="M56 -4.5 L57.1 -1.1 L60.5 0 L57.1 1.1 L56 4.5 L54.9 1.1 L51.5 0 L54.9 -1.1 Z" fill="rgba(255,239,196,0.48)"/>
    <path d="M0 51.5 L1.1 54.9 L4.5 56 L1.1 57.1 L0 60.5 L-1.1 57.1 L-4.5 56 L-1.1 54.9 Z" fill="rgba(255,239,196,0.48)"/>
    <path d="M56 51.5 L57.1 54.9 L60.5 56 L57.1 57.1 L56 60.5 L54.9 57.1 L51.5 56 L54.9 54.9 Z" fill="rgba(255,239,196,0.48)"/>
  </svg>`
);

export function CherryBackground() {
  const pathname = usePathname();
  const showIntersectionStars = pathname !== '/home';

  const layers = [
    ...(showIntersectionStars ? [`url("data:image/svg+xml,${INTERSECTION_STAR_SVG}")`] : []),
    'linear-gradient(to right, rgba(255, 239, 196, 0.22) 1px, transparent 1px)',
    'linear-gradient(to bottom, rgba(255, 239, 196, 0.22) 1px, transparent 1px)',
    'linear-gradient(160deg, #086288 0%, #075576 100%)',
  ];

  const sizes = [
    ...(showIntersectionStars ? [`${GRID_SIZE}px ${GRID_SIZE}px`] : []),
    `${GRID_SIZE}px ${GRID_SIZE}px`,
    `${GRID_SIZE}px ${GRID_SIZE}px`,
    '100% 100%',
  ];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      style={{
        backgroundColor: '#086288',
        backgroundImage: layers.join(', '),
        backgroundSize: sizes.join(', '),
      }}
    />
  );
}
