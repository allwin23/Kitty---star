import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

interface StarSpec {
  kind: 'star' | 'sparkles';
  shade: 'recessed' | 'canvas' | 'secondary';
  size: number;
  left?: `${number}%`;
  right?: `${number}%`;
  top?: `${number}%`;
  bottom?: `${number}%`;
  rotate: number;
}

/**
 * Dense, playfully clustered chaotic dark-beige and rare ocean-blue stars/sparkles
 * matching `frontend/src/components/ui/StarryBeigeBackdrop.tsx` across top, middle, and bottom.
 */
export const CHAOTIC_BEIGE_BLUE_STARS: StarSpec[] = [
  { kind: 'star', shade: 'recessed', size: 22, left: '-1%', top: '-4%', rotate: -12 },
  { kind: 'star', shade: 'recessed', size: 15, left: '6%', top: '6%', rotate: 28 },
  { kind: 'sparkles', shade: 'recessed', size: 17, left: '13%', top: '2%', rotate: 18 },
  { kind: 'star', shade: 'recessed', size: 25, left: '21%', top: '-3%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 16, left: '29%', top: '10%', rotate: -20 },
  { kind: 'star', shade: 'recessed', size: 15, left: '36%', top: '7%', rotate: -16 },
  { kind: 'sparkles', shade: 'recessed', size: 21, left: '43%', top: '-2%', rotate: 6 },
  { kind: 'star', shade: 'recessed', size: 17, left: '51%', top: '10%', rotate: -22 },
  { kind: 'sparkles', shade: 'recessed', size: 19, left: '58%', top: '2%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 24, left: '66%', top: '-3%', rotate: -12 },
  { kind: 'sparkles', shade: 'recessed', size: 15, left: '74%', top: '10%', rotate: 15 },
  { kind: 'star', shade: 'recessed', size: 19, right: '14%', top: '4%', rotate: 24 },
  { kind: 'star', shade: 'recessed', size: 14, right: '6%', top: '11%', rotate: -12 },
  { kind: 'sparkles', shade: 'recessed', size: 22, right: '-1%', top: '-2%', rotate: -12 },

  { kind: 'star', shade: 'recessed', size: 19, left: '-2%', top: '24%', rotate: 12 },
  { kind: 'sparkles', shade: 'recessed', size: 16, left: '4%', top: '34%', rotate: -18 },
  { kind: 'star', shade: 'recessed', size: 20, left: '17%', top: '20%', rotate: 15 },
  { kind: 'sparkles', shade: 'recessed', size: 17, left: '25%', top: '32%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 15, left: '37%', top: '27%', rotate: -12 },
  { kind: 'star', shade: 'recessed', size: 20, left: '45%', top: '36%', rotate: 22 },
  { kind: 'sparkles', shade: 'recessed', size: 18, right: '29%', top: '22%', rotate: 20 },
  { kind: 'star', shade: 'recessed', size: 17, right: '19%', top: '29%', rotate: -12 },
  { kind: 'star', shade: 'recessed', size: 20, right: '10%', top: '37%', rotate: 12 },
  { kind: 'sparkles', shade: 'recessed', size: 19, right: '2%', top: '23%', rotate: 16 },
  { kind: 'star', shade: 'recessed', size: 22, right: '-2%', top: '47%', rotate: -12 },
  { kind: 'sparkles', shade: 'recessed', size: 16, left: '2%', top: '54%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 19, left: '15%', top: '48%', rotate: -12 },
  { kind: 'star', shade: 'recessed', size: 22, left: '33%', top: '50%', rotate: 18 },
  { kind: 'sparkles', shade: 'recessed', size: 17, left: '53%', top: '47%', rotate: -14 },
  { kind: 'star', shade: 'recessed', size: 18, right: '25%', top: '54%', rotate: 24 },

  { kind: 'star', shade: 'recessed', size: 20, left: '1%', bottom: '24%', rotate: 20 },
  { kind: 'star', shade: 'recessed', size: 16, left: '11%', bottom: '18%', rotate: -12 },
  { kind: 'sparkles', shade: 'recessed', size: 19, left: '24%', bottom: '26%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 17, left: '40%', bottom: '21%', rotate: -18 },
  { kind: 'star', shade: 'recessed', size: 20, right: '34%', bottom: '25%', rotate: 14 },
  { kind: 'sparkles', shade: 'recessed', size: 17, right: '4%', bottom: '20%', rotate: -15 },
  { kind: 'star', shade: 'recessed', size: 16, right: '12%', bottom: '15%', rotate: 25 },

  { kind: 'star', shade: 'recessed', size: 24, left: '2%', bottom: '-4%', rotate: -12 },
  { kind: 'sparkles', shade: 'recessed', size: 16, left: '9%', bottom: '2%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 17, left: '17%', bottom: '4%', rotate: 22 },
  { kind: 'star', shade: 'recessed', size: 14, left: '24%', bottom: '7%', rotate: -25 },
  { kind: 'sparkles', shade: 'recessed', size: 20, left: '31%', bottom: '-2%', rotate: -12 },
  { kind: 'star', shade: 'recessed', size: 22, left: '40%', bottom: '-3%', rotate: 14 },
  { kind: 'star', shade: 'recessed', size: 15, left: '51%', bottom: '3%', rotate: -24 },
  { kind: 'star', shade: 'recessed', size: 19, left: '59%', bottom: '-2%', rotate: -18 },
  { kind: 'sparkles', shade: 'recessed', size: 16, left: '67%', bottom: '5%', rotate: 16 },
  { kind: 'sparkles', shade: 'recessed', size: 20, right: '19%', bottom: '-2%', rotate: 12 },
  { kind: 'star', shade: 'recessed', size: 23, right: '5%', bottom: '-4%', rotate: -14 },
  { kind: 'star', shade: 'recessed', size: 17, right: '-1%', bottom: '3%', rotate: 19 },

  // Rare ocean-blue accent stars sprinkled lightly across the cards
  { kind: 'star', shade: 'canvas', size: 16, left: '46%', top: '7%', rotate: 19 },
  { kind: 'sparkles', shade: 'secondary', size: 16, left: '3%', top: '42%', rotate: -12 },
  { kind: 'star', shade: 'secondary', size: 15, right: '11%', top: '19%', rotate: 26 },
  { kind: 'star', shade: 'canvas', size: 15, right: '17%', top: '56%', rotate: -12 },
  { kind: 'star', shade: 'canvas', size: 15, left: '74%', bottom: '3%', rotate: -16 },
  { kind: 'sparkles', shade: 'canvas', size: 15, right: '2%', bottom: '30%', rotate: 12 },
];

const OUTLINE_ACCENT_INDICES = new Set([11, 26, 44]);

/**
 * Animated starry backdrop over #FFEFC4 warm well beige for CatBulletinStage & HomeStatsBar.
 * Recreates the dense chaotic dark-beige & rare ocean-blue starfield with staggered gentle twinkle.
 */
export function StarryBeigeBackdrop({ outlineBeigeStars = false }: { outlineBeigeStars?: boolean }) {
  const pulseA = useSharedValue(1);
  const pulseB = useSharedValue(0.68);
  const pulseC = useSharedValue(0.85);

  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    pulseA.value = withRepeat(
      withSequence(
        withTiming(0.64, { duration: 1900, easing: ease }),
        withTiming(1.0, { duration: 1900, easing: ease }),
      ),
      -1,
      true,
    );
    pulseB.value = withDelay(
      600,
      withRepeat(
        withSequence(
          withTiming(1.0, { duration: 2200, easing: ease }),
          withTiming(0.58, { duration: 2200, easing: ease }),
        ),
        -1,
        true,
      ),
    );
    pulseC.value = withDelay(
      1100,
      withRepeat(
        withSequence(
          withTiming(0.55, { duration: 2500, easing: ease }),
          withTiming(1.0, { duration: 2500, easing: ease }),
        ),
        -1,
        true,
      ),
    );
  }, [pulseA, pulseB, pulseC]);

  const phaseStyleA = useAnimatedStyle(() => ({
    opacity: pulseA.value,
    transform: [{ scale: 0.94 + pulseA.value * 0.08 }],
  }));

  const phaseStyleB = useAnimatedStyle(() => ({
    opacity: pulseB.value,
    transform: [{ scale: 0.92 + pulseB.value * 0.10 }],
  }));

  const phaseStyleC = useAnimatedStyle(() => ({
    opacity: pulseC.value,
    transform: [{ scale: 0.93 + pulseC.value * 0.09 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {CHAOTIC_BEIGE_BLUE_STARS.map((item, idx) => {
        const useBlueOutline =
          outlineBeigeStars && item.shade === 'recessed' && OUTLINE_ACCENT_INDICES.has(idx);
        const fillColor =
          item.shade === 'recessed'
            ? '#F2DFAC'
            : item.shade === 'canvas'
              ? '#086288'
              : '#4D8DBA';
        const strokeColor =
          item.shade === 'recessed'
            ? useBlueOutline
              ? '#086288'
              : '#E6CE90'
            : item.shade === 'canvas'
              ? '#086288'
              : '#4D8DBA';

        const phaseAnim =
          idx % 3 === 0 ? phaseStyleA : idx % 3 === 1 ? phaseStyleB : phaseStyleC;

        return (
          <Animated.View
            key={idx}
            style={[
              {
                position: 'absolute',
                ...(item.left !== undefined ? { left: item.left } : {}),
                ...(item.right !== undefined ? { right: item.right } : {}),
                ...(item.top !== undefined ? { top: item.top } : {}),
                ...(item.bottom !== undefined ? { bottom: item.bottom } : {}),
              },
              phaseAnim,
            ]}
          >
            <View style={{ transform: [{ rotate: `${item.rotate}deg` }] }}>
              <Svg width={item.size} height={item.size} viewBox="0 0 24 24" fill="none">
                {item.kind === 'star' ? (
                  <Path
                    d="M12 2L14.9 8.6L22 9.3L16.6 14L18.2 21L12 17.3L5.8 21L7.4 14L2 9.3L9.1 8.6L12 2Z"
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth={useBlueOutline ? 1.6 : 1.3}
                    strokeLinejoin="round"
                  />
                ) : (
                  <Path
                    d="M12 2L13.8 8.2L20 10L13.8 11.8L12 18L10.2 11.8L4 10L10.2 8.2L12 2ZM19 15L19.8 17.2L22 18L19.8 18.8L19 21L18.2 18.8L16 18L18.2 17.2L19 15Z"
                    fill={item.shade === 'recessed' ? 'none' : fillColor}
                    stroke={strokeColor}
                    strokeWidth={1.7}
                    strokeLinejoin="round"
                  />
                )}
              </Svg>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}
