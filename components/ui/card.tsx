import type { PropsWithChildren } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { neuCardStyle, neuWellStyle, radius, spacing } from '@/theme';

type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  variant?: 'glass' | 'solid' | 'flat' | 'well';
}>;

export function Card({ children, style, variant = 'glass' }: CardProps) {
  const surfaceStyle =
    variant === 'well'
      ? neuWellStyle
      : variant === 'glass'
        ? neuCardStyle
        : {
            backgroundColor: '#FFF6DC',
            borderColor: 'rgba(6, 59, 84, 0.12)',
            borderWidth: 1,
            borderRadius: radius.card,
            overflow: 'hidden' as const,
          };

  return (
    <View
      {...(Platform.OS === 'web' ? ({ dataSet: { glassCard: 'true' } } as any) : {})}
      style={[
        surfaceStyle,
        {
          padding: spacing.lg,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <View style={{ zIndex: 10 }}>{children}</View>
    </View>
  );
}
