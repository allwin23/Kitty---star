import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { palette, spacing } from '@/theme';

type EmptyStateProps = {
  description?: string;
  title: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export function EmptyState({ description, title, icon, action }: EmptyStateProps) {
  return (
    <View
      style={{
        alignItems: 'center',
        gap: spacing[8],
        paddingVertical: spacing[24],
        paddingHorizontal: spacing[16],
      }}
    >
      {icon ? <View style={{ marginBottom: 4 }}>{icon}</View> : null}
      <Text
        style={{ color: palette.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' }}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={{
            color: palette.textSecondary,
            fontSize: 13,
            textAlign: 'center',
            lineHeight: 18,
          }}
        >
          {description}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: 6 }}>{action}</View> : null}
    </View>
  );
}
