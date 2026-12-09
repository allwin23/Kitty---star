import { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Home, CheckSquare, Timer, Compass, BarChart2, Settings, type LucideIcon } from 'lucide-react-native';

type TabType = 'home' | 'accountability' | 'pomodoro' | 'journey' | 'statistics' | 'profile' | string;

const iconMap: Record<string, LucideIcon> = {
  home: Home,
  accountability: CheckSquare,
  pomodoro: Timer,
  journey: Compass,
  statistics: BarChart2,
  profile: Settings,
};

const labelMap: Record<string, string> = {
  home: 'Home',
  accountability: 'Plan',
  pomodoro: 'Timer',
  statistics: 'Stats',
  profile: 'Settings',
  journey: 'Journey',
};

export function AnimatedTabIcon({ name, focused }: { name: TabType; focused: boolean }) {
  const IconComponent = iconMap[name] || Home;
  const label = labelMap[name] || 'Tab';

  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    if (focused) {
      scale.value = withTiming(1.06, { duration: 160 });
      glowOpacity.value = withTiming(1, { duration: 160 });
    } else {
      scale.value = withTiming(1, { duration: 150 });
      glowOpacity.value = withTiming(0, { duration: 150 });
    }
  }, [focused, scale, glowOpacity]);

  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.activePill, animatedGlowStyle]} />

      <Animated.View style={[styles.iconWrapper, animatedIconStyle]}>
        <IconComponent
          size={16}
          color={focused ? '#FFEFC4' : '#2E5E76'}
          strokeWidth={focused ? 2.4 : 2.0}
        />
        <Text
          style={[
            styles.labelText,
            { color: focused ? '#FFEFC4' : '#2E5E76' },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 44,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    width: 58,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#086288',
    borderWidth: 1.5,
    borderTopColor: 'rgba(125, 186, 224, 0.62)',
    borderLeftColor: 'rgba(125, 186, 224, 0.50)',
    borderRightColor: 'rgba(4, 34, 50, 0.42)',
    borderBottomColor: 'rgba(4, 34, 50, 0.50)',
    elevation: 5,
    shadowColor: '#042232',
    shadowOffset: { width: 2, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    ...(Platform.OS === 'web'
      ? ({
          boxShadow:
            '3px 4px 8px rgba(4, 34, 50, 0.36), -1.5px -1.5px 4px rgba(255, 253, 244, 0.65), inset 1.5px 1.5px 3px rgba(125, 186, 224, 0.45), inset -1.5px -1.5px 3px rgba(4, 34, 50, 0.38)',
        } as any)
      : {}),
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 2,
  },
  labelText: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 11,
  },
});
