import type { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'white' | 'teal';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = PropsWithChildren<{
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}>;

// Coastal Ocean Palette constants matching web UI
const OCEAN_BLUE = '#086288';
const BUTTERCREAM = '#FFF6DC';
const BUTTERCREAM_WELL = '#FFEFC4';
const OCEAN_INK = '#063B54';
const DANGER = '#B43228';
const WHITE = '#FFFFFF';

export function Button({
  children,
  disabled = false,
  loading = false,
  icon,
  onPress,
  variant = 'primary',
  size = 'md',
  style,
  textStyle,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  // Pick variant colors — all hardcoded, no dynamic palette lookups
  let bg: string;
  let borderClr: string;
  let borderW: number;
  let elev: number;
  let textClr: string;
  let textWt: TextStyle['fontWeight'];

  switch (variant) {
    case 'white':
      bg = BUTTERCREAM;
      borderClr = 'rgba(6, 59, 84, 0.18)';
      borderW = 1.5;
      elev = 3;
      textClr = OCEAN_INK;
      textWt = '800';
      break;
    case 'secondary':
      bg = BUTTERCREAM_WELL;
      borderClr = 'rgba(6, 59, 84, 0.16)';
      borderW = 1.5;
      elev = 1;
      textClr = OCEAN_INK;
      textWt = '700';
      break;
    case 'tertiary':
      bg = 'rgba(255, 246, 220, 0.22)';
      borderClr = 'rgba(255, 239, 196, 0.45)';
      borderW = 1;
      elev = 0;
      textClr = BUTTERCREAM_WELL;
      textWt = '700';
      break;
    case 'destructive':
      bg = DANGER;
      borderClr = 'transparent';
      borderW = 0;
      elev = 3;
      textClr = WHITE;
      textWt = '800';
      break;
    case 'teal':
      bg = '#4D8DBA';
      borderClr = 'rgba(255, 239, 196, 0.24)';
      borderW = 1;
      elev = 3;
      textClr = WHITE;
      textWt = '800';
      break;
    default:
      // primary
      bg = OCEAN_BLUE;
      borderClr = 'rgba(255, 239, 196, 0.24)';
      borderW = 1;
      elev = 3;
      textClr = BUTTERCREAM_WELL;
      textWt = '800';
      break;
  }

  // Pick size padding
  let pV: number;
  let pH: number;
  let fSize: number;
  let lHeight: number;

  switch (size) {
    case 'sm':
      pV = 8;
      pH = 16;
      fSize = 14;
      lHeight = 18;
      break;
    case 'lg':
      pV = 12;
      pH = 16;
      fSize = 16;
      lHeight = 22;
      break;
    default:
      // md
      pV = 12;
      pH = 24;
      fSize = 16;
      lHeight = 22;
      break;
  }

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          borderRadius: 20,
          backgroundColor: bg,
          borderColor: borderClr,
          borderWidth: borderW,
          elevation: elev,
          paddingVertical: pV,
          paddingHorizontal: pH,
        }}
      >
        {loading ? (
          <ActivityIndicator size="small" color={textClr} />
        ) : icon ? (
          icon
        ) : null}
        {typeof children === 'string' || typeof children === 'number' ? (
          <Text
            style={[
              {
                color: textClr,
                fontWeight: textWt,
                fontSize: fSize,
                lineHeight: lHeight,
                letterSpacing: 0.2,
                textAlign: 'center',
              },
              textStyle,
            ]}
          >
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </Pressable>
  );
}
