import { ActivityIndicator, Text, View } from 'react-native';

import { palette } from '@/theme';

export function Loading({ message }: { message?: string }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: 16, gap: 8 }}>
      <ActivityIndicator color={palette.cherryBloom} size="small" />
      {message ? (
        <Text style={{ fontSize: 12, fontWeight: '600', color: palette.textSecondary }}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}
