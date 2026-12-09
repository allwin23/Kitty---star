import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface StarSpec {
  left: `${number}%`;
  top: `${number}%`;
  size: number;
  rotate: number;
  blue?: boolean;
}

const STAR_LAYOUT: StarSpec[] = [
  { left: '4%', top: '8%', size: 13, rotate: -14 },
  { left: '16%', top: '26%', size: 9, rotate: 22 },
  { left: '28%', top: '10%', size: 15, rotate: 9, blue: true },
  { left: '41%', top: '22%', size: 10, rotate: -19 },
  { left: '55%', top: '7%', size: 14, rotate: 16 },
  { left: '69%', top: '18%', size: 11, rotate: -11 },
  { left: '84%', top: '9%', size: 16, rotate: 25 },
  { left: '93%', top: '31%', size: 9, rotate: -22 },
  { left: '8%', top: '54%', size: 12, rotate: 17 },
  { left: '22%', top: '69%', size: 14, rotate: -9 },
  { left: '36%', top: '51%', size: 10, rotate: 28 },
  { left: '50%', top: '66%', size: 13, rotate: -16, blue: true },
  { left: '64%', top: '53%', size: 11, rotate: 12 },
  { left: '78%', top: '68%', size: 15, rotate: -18 },
  { left: '90%', top: '57%', size: 10, rotate: 20 },
  { left: '13%', top: '86%', size: 12, rotate: 14 },
  { left: '45%', top: '85%', size: 14, rotate: -15 },
  { left: '74%', top: '84%', size: 12, rotate: 11, blue: true },
];

const OUTLINE_ACCENT_INDICES = new Set([1, 9, 13]);

/**
 * Shared scattered starfield over #FFEFC4 warm well beige for CatBulletinStage & HomeStatsBar.
 */
export function StarryBeigeBackdrop({ outlineBeigeStars = false }: { outlineBeigeStars?: boolean }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {STAR_LAYOUT.map((star, idx) => {
        const isBlue = Boolean(star.blue);
        const isOutlined = outlineBeigeStars && !isBlue && OUTLINE_ACCENT_INDICES.has(idx);
        const fillColor = isBlue ? '#086288' : '#F2DFAC';
        const strokeColor = isOutlined ? '#086288' : undefined;

        return (
          <View
            key={idx}
            style={{
              position: 'absolute',
              left: star.left,
              top: star.top,
              opacity: isBlue ? 0.42 : isOutlined ? 0.72 : 0.85,
              transform: [{ rotate: `${star.rotate}deg` }],
            }}
          >
            <Svg width={star.size} height={star.size} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={isOutlined ? 2.2 : 0}
              />
            </Svg>
          </View>
        );
      })}
    </View>
  );
}
