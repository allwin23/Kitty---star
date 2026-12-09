import type { PropsWithChildren } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { glassCardStyle, radius, spacing } from '@/theme';

type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  variant?: 'glass' | 'solid' | 'flat';
}>;

export function Card({ children, style, variant = 'glass' }: CardProps) {
  const isGlass = variant === 'glass';

  return (
    <View
      {...(Platform.OS === 'web' ? ({ dataSet: { glassCard: 'true' } } as any) : {})}
      style={[
        isGlass
          ? glassCardStyle
          : {
              backgroundColor: '#FFF6DC',
              borderColor: 'rgba(6, 59, 84, 0.12)',
              borderWidth: 1,
              borderRadius: radius.card,
              overflow: 'hidden',
            },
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
