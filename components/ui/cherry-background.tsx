import React, { useId } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { usePathname } from 'expo-router';
import Svg, { Defs, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const GRID_SIZE = 56;

const INTERSECTION_STAR_SVG =
  Platform.OS === 'web'
    ? encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
          <path d="M0 -4.5 L1.1 -1.1 L4.5 0 L1.1 1.1 L0 4.5 L-1.1 1.1 L-4.5 0 L-1.1 -1.1 Z" fill="rgba(255,239,196,0.48)"/>
          <path d="M56 -4.5 L57.1 -1.1 L60.5 0 L57.1 1.1 L56 4.5 L54.9 1.1 L51.5 0 L54.9 -1.1 Z" fill="rgba(255,239,196,0.48)"/>
          <path d="M0 51.5 L1.1 54.9 L4.5 56 L1.1 57.1 L0 60.5 L-1.1 57.1 L-4.5 56 L-1.1 54.9 Z" fill="rgba(255,239,196,0.48)"/>
          <path d="M56 51.5 L57.1 54.9 L60.5 56 L57.1 57.1 L56 60.5 L54.9 57.1 L51.5 56 L54.9 54.9 Z" fill="rgba(255,239,196,0.48)"/>
        </svg>`,
      )
    : '';

export function CherryBackground() {
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();
  const rawId = useId();
  const gradId = `coastalGrad_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const showIntersectionStars = pathname !== '/home' && pathname !== '/(app)/home';

  if (Platform.OS === 'web') {
    const layers = [
      ...(showIntersectionStars ? [`url("data:image/svg+xml,${INTERSECTION_STAR_SVG}")`] : []),
      'linear-gradient(to right, rgba(255, 239, 196, 0.26) 2px, transparent 2px)',
      'linear-gradient(to bottom, rgba(255, 239, 196, 0.26) 2px, transparent 2px)',
      'linear-gradient(160deg, #086288 0%, #075576 100%)',
    ];
    const sizes = [
      ...(showIntersectionStars ? [`${GRID_SIZE}px ${GRID_SIZE}px`] : []),
      `${GRID_SIZE}px ${GRID_SIZE}px`,
      `${GRID_SIZE}px ${GRID_SIZE}px`,
      '100% 100%',
    ];

    return (
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: '#086288',
            backgroundImage: layers.join(', '),
            backgroundSize: sizes.join(', '),
          } as any,
        ]}
      />
    );
  }

  // Native (Android / iOS): explicit lines & intersection stars (avoids SVG Pattern glitches & ID collisions)
  const w = Math.max(width, 420);
  const h = Math.max(height, 920);
  const cols = Math.ceil(w / GRID_SIZE) + 1;
  const rows = Math.ceil(h / GRID_SIZE) + 1;

  const xs = Array.from({ length: cols }, (_, i) => i * GRID_SIZE);
  const ys = Array.from({ length: rows }, (_, j) => j * GRID_SIZE);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0%" stopColor="#086288" />
            <Stop offset="100%" stopColor="#075576" />
          </LinearGradient>
        </Defs>

        <Rect width="100%" height="100%" fill={`url(#${gradId})`} />

        {xs.map((x) => (
          <Line
            key={`v-${x}`}
            x1={x}
            y1={0}
            x2={x}
            y2={h}
            stroke="#FFEFC4"
            strokeWidth={2}
            strokeOpacity={0.26}
          />
        ))}

        {ys.map((y) => (
          <Line
            key={`h-${y}`}
            x1={0}
            y1={y}
            x2={w}
            y2={y}
            stroke="#FFEFC4"
            strokeWidth={2}
            strokeOpacity={0.26}
          />
        ))}

        {showIntersectionStars
          ? xs.slice(1).flatMap((x) =>
              ys.slice(1).map((y) => (
                <Path
                  key={`coastalIntersectionStars-${x}-${y}`}
                  d={`M ${x} ${y - 5.5} L ${x + 1.4} ${y - 1.4} L ${x + 5.5} ${y} L ${x + 1.4} ${y + 1.4} L ${x} ${y + 5.5} L ${x - 1.4} ${y + 1.4} L ${x - 5.5} ${y} L ${x - 1.4} ${y - 1.4} Z`}
                  fill="#FFEFC4"
                  fillOpacity={0.48}
                />
              )),
            )
          : null}
      </Svg>
    </View>
  );
}
