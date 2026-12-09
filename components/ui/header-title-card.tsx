import type { ReactNode } from 'react';
import { Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Star } from 'lucide-react-native';

type HeaderTitleCardProps = {
  title: string;
  subtitle?: string;
  /** @deprecated kept for backwards caller compatibility; Star medallion is rendered instead */
  showWavingHand?: boolean;
  backUrl?: string;
  rightAction?: ReactNode;
  rightContent?: ReactNode;
  badgeText?: string;
  style?: StyleProp<ViewStyle>;
};

export function HeaderTitleCard({
  title,
  subtitle,
  backUrl,
  rightAction,
  rightContent,
  badgeText,
  style,
}: HeaderTitleCardProps) {
  const router = useRouter();
  const slotContent = rightContent ?? rightAction;

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          flexShrink: 1,
        },
        style,
      ]}
    >
      {/* Overlapping 3D Coastal-Blue Medallion (Star or Back Arrow) */}
      {backUrl ? (
        <Pressable
          accessibilityLabel="Go Back"
          onPress={() => router.push(backUrl as any)}
          style={({ pressed }) => [
            {
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: '#086288',
              borderWidth: 1,
              borderColor: 'rgba(255, 239, 196, 0.25)',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: -16,
              zIndex: 2,
              elevation: pressed ? 2 : 6,
            },
            Platform.OS === 'web' &&
              ({
                boxShadow: '4px 4px 10px rgba(4, 34, 50, 0.36)',
              } as any),
          ]}
        >
          <ArrowLeft size={17} color="#FFEFC4" strokeWidth={2.5} />
        </Pressable>
      ) : (
        <View
          style={[
            {
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: '#086288',
              borderWidth: 1,
              borderColor: 'rgba(255, 239, 196, 0.25)',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: -16,
              zIndex: 2,
              elevation: 6,
            },
            Platform.OS === 'web' &&
              ({
                boxShadow: '4px 4px 10px rgba(4, 34, 50, 0.36)',
              } as any),
          ]}
        >
          <Star size={17} color="#FFEFC4" fill="#FFEFC4" strokeWidth={2} />
        </View>
      )}

      {/* Buttercream Capsule Pill */}
      <View
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 1,
            backgroundColor: '#FFF6DC',
            borderColor: 'rgba(255, 239, 196, 0.90)',
            borderWidth: 1,
            borderRadius: 999,
            paddingLeft: 26,
            paddingRight: 16,
            paddingVertical: 8,
            minHeight: 46,
            gap: 10,
            elevation: 4,
          },
          Platform.OS === 'web' &&
            ({
              boxShadow: '5px 5px 12px rgba(4, 34, 50, 0.28)',
            } as any),
        ]}
      >
        <View style={{ flexShrink: 1, justifyContent: 'center' }}>
          {badgeText ? (
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: '#FFE4CE',
                paddingHorizontal: 8,
                paddingVertical: 1,
                borderRadius: 8,
                marginBottom: 2,
              }}
            >
              <Text
                style={{
                  color: '#B84208',
                  fontSize: 9,
                  fontWeight: '800',
                  letterSpacing: 0.7,
                  textTransform: 'uppercase',
                }}
              >
                {badgeText}
              </Text>
            </View>
          ) : null}

          <Text
            numberOfLines={1}
            style={{
              fontSize: 16,
              fontWeight: '800',
              color: '#063B54',
              letterSpacing: -0.2,
            }}
          >
            {title}
          </Text>

          {subtitle ? (
            <Text
              numberOfLines={1}
              style={{
                color: '#2E5E76',
                fontSize: 11,
                fontWeight: '600',
                marginTop: 1,
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>

        {slotContent ? <View style={{ flexShrink: 0 }}>{slotContent}</View> : null}
      </View>
    </View>
  );
}
