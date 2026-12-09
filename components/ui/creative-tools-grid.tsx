import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import {
  CheckCircle2,
  Compass,
  Trophy,
  BookOpen,
  Zap,
  Droplets,
  MessageSquare,
  ChevronRight,
  Flag,
  type LucideIcon,
} from 'lucide-react-native';
import { spacing } from '@/theme';

interface ToolItem {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  icon: LucideIcon;
  delayOffset: number;
}

const TOOLS: ToolItem[] = [
  {
    id: 'accountability',
    title: 'Accountability',
    subtitle: 'Plan daily study blocks & share proof.',
    route: '/(app)/accountability',
    icon: CheckCircle2,
    delayOffset: 250,
  },
  {
    id: 'campaign',
    title: 'Campaign',
    subtitle: 'Set target dates & pin goals to Home.',
    route: '/(app)/campaign',
    icon: Flag,
    delayOffset: 450,
  },
  {
    id: 'journey',
    title: 'Journey',
    subtitle: 'Earn XP checkpoints & unlock surprises.',
    route: '/(app)/journey',
    icon: Compass,
    delayOffset: 650,
  },
  {
    id: 'achievements',
    title: 'Achievements',
    subtitle: 'View earned badges & milestones.',
    route: '/(app)/achievements',
    icon: Trophy,
    delayOffset: 850,
  },
  {
    id: 'pyq',
    title: 'Practice',
    subtitle: 'Attempt PYQs & track exam accuracy.',
    route: '/(app)/pyq',
    icon: BookOpen,
    delayOffset: 300,
  },
  {
    id: 'flashcards',
    title: 'Flashcards',
    subtitle: 'Revise daily using spaced repetition.',
    route: '/(app)/flashcards',
    icon: Zap,
    delayOffset: 500,
  },
  {
    id: 'water',
    title: 'Hydration',
    subtitle: 'Log daily water intake targets.',
    route: '/(app)/water',
    icon: Droplets,
    delayOffset: 700,
  },
  {
    id: 'english',
    title: 'English',
    subtitle: 'Vocabulary, grammar & AI writing.',
    route: '/(app)/english',
    icon: MessageSquare,
    delayOffset: 900,
  },
];

function AnimatedToolIcon({ icon: Icon, delayOffset }: { icon: LucideIcon; delayOffset: number }) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      rotation.value = withRepeat(
        withSequence(
          withTiming(-10, { duration: 400, easing: Easing.inOut(Easing.quad) }),
          withTiming(10, { duration: 400, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 450, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 2400 }),
        ),
        -1,
        false,
      );
    }, delayOffset);
    return () => clearTimeout(timer);
  }, [rotation, delayOffset]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Icon size={18} color="#086288" strokeWidth={2.3} />
    </Animated.View>
  );
}

function ToolCard({ item }: { item: ToolItem }) {
  const router = useRouter();
  const cardScale = useSharedValue(1);
  const Icon = item.icon;

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  return (
    <Pressable
      onPress={() => router.push(item.route as any)}
      onPressIn={() => {
        cardScale.value = withSpring(0.97, { damping: 12, stiffness: 320 });
      }}
      onPressOut={() => {
        cardScale.value = withSpring(1, { damping: 10, stiffness: 220 });
      }}
      style={styles.cardPressable}
    >
      <Animated.View style={[styles.toolCard, cardAnimatedStyle]}>
        {/* Faded Background Corner Watermark */}
        <View style={styles.watermarkContainer} pointerEvents="none">
          <Icon size={72} color="rgba(8, 98, 136, 0.13)" strokeWidth={1.8} />
        </View>

        {/* Top Row: Dark-beige 3D icon box + Inverted Coastal-Blue title pill + chevron */}
        <View style={styles.cardHeader}>
          <View style={styles.titleCluster}>
            <View style={styles.iconContainer}>
              <AnimatedToolIcon icon={Icon} delayOffset={item.delayOffset} />
            </View>
            <View style={styles.blueTitleBox}>
              <Text style={styles.titleText} numberOfLines={1}>
                {item.title}
              </Text>
            </View>
          </View>
          <ChevronRight size={15} color="#5D8296" style={{ zIndex: 2 }} />
        </View>

        {/* Bottom 2-line plain coastal-blue subtitle */}
        <Text style={styles.subtitleText} numberOfLines={2}>
          {item.subtitle}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function CreativeToolsGrid() {
  return (
    <View style={styles.gridContainer}>
      {TOOLS.map((tool) => (
        <ToolCard key={tool.id} item={tool} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[12],
    marginTop: spacing[4],
  },
  cardPressable: {
    width: '48%',
    flexGrow: 1,
    flexShrink: 0,
    minWidth: 150,
  },
  toolCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(6, 59, 84, 0.12)',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    minHeight: 106,
    justifyContent: 'space-between',
    gap: 10,
    elevation: 3,
  },
  watermarkContainer: {
    position: 'absolute',
    bottom: -12,
    right: -10,
    zIndex: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    zIndex: 2,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#F2DFAC',
    borderColor: 'rgba(6, 59, 84, 0.10)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    elevation: 2,
  },
  blueTitleBox: {
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: '#086288',
    borderColor: 'rgba(4, 34, 50, 0.18)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
    elevation: 2,
  },
  titleText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFF6DC',
  },
  subtitleText: {
    fontSize: 11,
    lineHeight: 15,
    color: '#086288',
    fontWeight: '600',
    zIndex: 2,
  },
});
