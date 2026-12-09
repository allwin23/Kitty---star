import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { neuCardStyle, neuWellStyle, radius, spacing } from '@/theme';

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
      {/* 1. Separate Expanded Cat Photo Card */}
      <View style={styles.catImageCardContainer}>
        <View style={styles.catImageFixedFrame}>
          <Image source={imageSource} style={styles.catImageFixed} resizeMode="contain" />
        </View>
      </View>

      {/* 2. Chaotic Animated Beige & Rare Blue Star-Filled Cat Wisdom Card with Elevated Text Box */}
      <View style={styles.bulletinBackdropCard}>
        <StarryBeigeBackdrop />

        {/* Top Bar (Crisp Capsules Over Background Stars) */}
        <View style={styles.billboardHeaderRow}>
          <View style={styles.wisdomCapsule}>
            <Animated.View style={[styles.liveLedDot, animatedLedStyle]} />
            <Text style={styles.liveText}>CAT WISDOM</Text>
          </View>

          <Pressable onPress={nextScenario} style={styles.nextQueueBtn}>
            <Text style={styles.nextQueueText}>
              {queue.length > 0 ? `+${queue.length} Next` : 'Next'}
            </Text>
            <ChevronRight size={12} color="#064B68" strokeWidth={2.5} />
          </Pressable>
        </View>

        {/* Elevated Light-Beige Message Text Box with Left Ocean Accent Bar */}
        <View style={styles.foregroundBox}>
          <View style={styles.leftAccentBar} />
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
    ...neuCardStyle,
    width: 128,
    height: 148,
    borderRadius: 22,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catImageFixedFrame: {
    ...neuWellStyle,
    width: '100%',
    height: '100%',
    borderRadius: 16,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  catImageFixed: {
    width: '94%',
    height: '94%',
  },
  bulletinBackdropCard: {
    ...neuCardStyle,
    flex: 1,
    height: 148,
    backgroundColor: '#FFEFC4',
    borderRadius: 22,
    padding: 11,
    position: 'relative',
    justifyContent: 'space-between',
    gap: 8,
  },
  billboardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  wisdomCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF6DC',
    borderWidth: 1,
    borderColor: 'rgba(8, 98, 136, 0.20)',
    borderRadius: radius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  liveLedDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#086288',
  },
  liveText: {
    color: '#064B68',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  foregroundBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(8, 98, 136, 0.20)',
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 11,
    paddingVertical: 8,
    zIndex: 10,
    elevation: 4,
    shadowColor: '#042232',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
  },
  leftAccentBar: {
    width: 3.5,
    alignSelf: 'stretch',
    borderRadius: 99,
    backgroundColor: '#064B68',
  },
  textContainer: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  headlineText: {
    color: '#064B68',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  subtextText: {
    color: '#063B54',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  nextQueueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFF6DC',
    borderColor: 'rgba(8, 98, 136, 0.20)',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  nextQueueText: {
    color: '#064B68',
    fontSize: 10,
    fontWeight: '800',
  },
});
