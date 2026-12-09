import React from 'react';
import { StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import Svg, { Defs, LinearGradient, Pattern, Path, Rect, Stop } from 'react-native-svg';

const GRID_SIZE = 56;

export function CherryBackground() {
  const pathname = usePathname();
  const showIntersectionStars = pathname !== '/home' && pathname !== '/(app)/home';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg height="100%" width="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="coastalCanvasGrad" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0%" stopColor="#086288" />
            <Stop offset="100%" stopColor="#075576" />
          </LinearGradient>

          <Pattern
            id="coastalGrid"
            width={GRID_SIZE}
            height={GRID_SIZE}
            patternUnits="userSpaceOnUse"
          >
            <Path
              d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`}
              fill="none"
              stroke="#FFEFC4"
              strokeWidth="1"
              strokeOpacity="0.22"
            />
          </Pattern>

          {showIntersectionStars ? (
            <Pattern
              id="coastalIntersectionStars"
              width={GRID_SIZE}
              height={GRID_SIZE}
              patternUnits="userSpaceOnUse"
              x={-GRID_SIZE / 2}
              y={-GRID_SIZE / 2}
            >
              <Path
                d="M28 21.5L29.65 26.35L34.5 28L29.65 29.65L28 34.5L26.35 29.65L21.5 28L26.35 26.35Z"
                fill="#FFEFC4"
                fillOpacity="0.48"
              />
            </Pattern>
          ) : null}
        </Defs>

        <Rect width="100%" height="100%" fill="url(#coastalCanvasGrad)" />
        <Rect width="100%" height="100%" fill="url(#coastalGrid)" />
        {showIntersectionStars ? (
          <Rect width="100%" height="100%" fill="url(#coastalIntersectionStars)" />
        ) : null}
      </Svg>
    </View>
  );
}
