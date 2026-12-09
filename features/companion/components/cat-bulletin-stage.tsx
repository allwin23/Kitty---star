import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { ChevronRight, Sparkles } from 'lucide-react-native';

import { StarryBeigeBackdrop } from '@/components/ui/starry-beige-backdrop';
import { useCompanionQueueStore } from '../companion-queue-store';
import { radius, spacing } from '@/theme';

const FALLBACK_CAT_IMAGE = require('../../../assets/icon.png');

const IMAGE_ASSET_MAP: Record<string, any> = {
  cat_studying_pomodoro: require('../../../assets/images/companion/cat_studying_pomodoro.png'),
  'Screenshot 2026-08-01 174940': require('../../../assets/images/companion/Screenshot 2026-08-01 174940.png'),
  'Screenshot 2026-08-01 174946': require('../../../assets/images/companion/Screenshot 2026-08-01 174946.png'),
  'Screenshot 2026-08-01 174956': require('../../../assets/images/companion/Screenshot 2026-08-01 174956.png'),
  'Screenshot 2026-08-01 175001': require('../../../assets/images/companion/Screenshot 2026-08-01 175001.png'),
  'Screenshot 2026-08-01 175007': require('../../../assets/images/companion/Screenshot 2026-08-01 175007.png'),
  'Screenshot 2026-08-01 175012': require('../../../assets/images/companion/Screenshot 2026-08-01 175012.png'),
  'Screenshot 2026-08-01 175017': require('../../../assets/images/companion/Screenshot 2026-08-01 175017.png'),
  'Screenshot 2026-08-01 175024': require('../../../assets/images/companion/Screenshot 2026-08-01 175024.png'),
  'Screenshot 2026-08-01 175031': require('../../../assets/images/companion/Screenshot 2026-08-01 175031.png'),
  'Screenshot 2026-08-01 175038': require('../../../assets/images/companion/Screenshot 2026-08-01 175038.png'),
  'Screenshot 2026-08-01 175043': require('../../../assets/images/companion/Screenshot 2026-08-01 175043.png'),
  'Screenshot 2026-08-01 180441': require('../../../assets/images/companion/Screenshot 2026-08-01 180441.png'),
  'Screenshot 2026-08-01 180447': require('../../../assets/images/companion/Screenshot 2026-08-01 180447.png'),
  'Screenshot 2026-08-01 180453': require('../../../assets/images/companion/Screenshot 2026-08-01 180453.png'),
  'Screenshot 2026-08-01 180458': require('../../../assets/images/companion/Screenshot 2026-08-01 180458.png'),
  'Screenshot 2026-08-01 180504': require('../../../assets/images/companion/Screenshot 2026-08-01 180504.png'),
  'Screenshot 2026-08-01 180510': require('../../../assets/images/companion/Screenshot 2026-08-01 180510.png'),
  'Screenshot 2026-08-01 180514': require('../../../assets/images/companion/Screenshot 2026-08-01 180514.png'),
  'ChatGPT Image Aug 1, 2026, 06_05_38 PM': require('../../../assets/images/companion/ChatGPT Image Aug 1, 2026, 06_05_38 PM.png'),
};

export function CatBulletinStage() {
  const activeScenario = useCompanionQueueStore((s) => s.activeScenario);
  const queue = useCompanionQueueStore((s) => s.queue);
  const nextScenario = useCompanionQueueStore((s) => s.nextScenario);

  const [displayedSubtext, setDisplayedSubtext] = useState('');
  const [showCursor, setShowCursor] = useState(true);
  const ledOpacity = useSharedValue(1);

  useEffect(() => {
    ledOpacity.value = withRepeat(
      withSequence(withTiming(0.25, { duration: 600 }), withTiming(1.0, { duration: 600 })),
      -1,
      true,
    );
    const interval = setInterval(() => {
      useCompanionQueueStore.getState().nextScenario();
    }, 45000);
    return () => clearInterval(interval);
  }, [ledOpacity]);

  useEffect(() => {
    setDisplayedSubtext('');
    let charIdx = 0;
    const fullText = activeScenario.subtext;
    const timer = setInterval(() => {
      if (charIdx <= fullText.length) {
        setDisplayedSubtext(fullText.slice(0, charIdx));
        charIdx++;
      } else if (charIdx > fullText.length + 1100) {
        charIdx = 0;
        setDisplayedSubtext('');
      } else {
        charIdx++;
      }
    }, 38);
    return () => clearInterval(timer);
  }, [activeScenario]);

  useEffect(() => {
    const cursorInterval = setInterval(() => setShowCursor((prev) => !prev), 500);
    return () => clearInterval(cursorInterval);
  }, []);

  const animatedLedStyle = useAnimatedStyle(() => ({
    opacity: ledOpacity.value,
  }));

  const imageSource =
    IMAGE_ASSET_MAP[activeScenario.imageKey] ||
    IMAGE_ASSET_MAP.cat_studying_pomodoro ||
    FALLBACK_CAT_IMAGE;

  return (
    <View style={styles.stageParentRow}>
      {/* Separate Cat Photo Card */}
      <View
        style={[
          styles.catImageCardContainer,
          Platform.OS === 'web' && ({ elevation: 4 } as any),
        ]}
      >
        <View style={styles.catImageFixedFrame}>
          <Image source={imageSource} style={styles.catImageFixed} resizeMode="contain" />
        </View>
      </View>

      {/* Elevated Light-Beige Bulletin Stage over Starry Warm-Beige Backdrop */}
      <View style={[styles.bulletinBackdropCard, Platform.OS === 'web' && ({ elevation: 4 } as any)]}>
        <StarryBeigeBackdrop />

        <View style={styles.foregroundBox}>
          <View style={styles.billboardHeaderRow}>
            <View style={styles.liveLedWrapper}>
              <Animated.View style={[styles.liveLedDot, animatedLedStyle]} />
              <Text style={styles.liveText}>CAT WISDOM</Text>
            </View>
            {queue.length > 0 ? (
              <Pressable onPress={nextScenario} style={styles.nextQueueBtn}>
                <Text style={styles.nextQueueText}>+{queue.length}</Text>
                <ChevronRight size={11} color="#086288" strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.textContainer}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Sparkles size={13} color="#086288" strokeWidth={2.4} />
              <Text style={styles.headlineText} numberOfLines={1}>
                {activeScenario.headline}
              </Text>
            </View>

            <Text style={styles.subtextText} numberOfLines={2}>
              {displayedSubtext}
              <Text style={{ color: '#086288', fontWeight: '800' }}>{showCursor ? '|' : ' '}</Text>
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stageParentRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.md,
  },
  catImageCardContainer: {
    width: 116,
    height: 142,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(6, 59, 84, 0.14)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  catImageFixedFrame: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
    backgroundColor: '#FFEFC4',
    borderColor: 'rgba(6, 59, 84, 0.10)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  catImageFixed: {
    width: '92%',
    height: '92%',
  },
  bulletinBackdropCard: {
    flex: 1,
    height: 142,
    backgroundColor: '#FFEFC4',
    borderColor: 'rgba(6, 59, 84, 0.14)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 10,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  foregroundBox: {
    flex: 1,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(6, 59, 84, 0.12)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'space-between',
    zIndex: 10,
    elevation: 2,
  },
  billboardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveLedWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveLedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#086288',
  },
  liveText: {
    color: '#2E5E76',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
    gap: 4,
  },
  headlineText: {
    color: '#086288',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  subtextText: {
    color: '#063B54',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  nextQueueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEFC4',
    borderColor: 'rgba(6, 59, 84, 0.14)',
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
    gap: 2,
  },
  nextQueueText: {
    color: '#086288',
    fontSize: 9,
    fontWeight: '800',
  },
});
