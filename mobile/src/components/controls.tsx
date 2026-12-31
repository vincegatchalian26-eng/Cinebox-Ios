import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, focusRing, fonts, radii, roles, type Tone } from '../lib/theme';
import { Icon, type IconName } from './icon';

function androidRipple(color: string) {
  return Platform.OS === 'android' ? { color, borderless: false, foreground: false } : undefined;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (alive) setReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => setReduced(value));
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

export function useFocusRing(tone: Tone = 'paper') {
  const [focused, setFocused] = useState(false);
  return {
    focusProps: {
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
    },
    focusStyle: focused ? ({ boxShadow: focusRing[tone] } as ViewStyle) : null,
    focused,
  };
}

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_HEIGHT: Record<ButtonSize, number> = { sm: 36, md: 44, lg: 54 };
const BUTTON_FONT: Record<ButtonSize, number> = { sm: 13, md: 15, lg: 17 };

function buttonPalette(variant: ButtonVariant, tone: Tone) {
  const role = roles[tone];
  switch (variant) {
    case 'default':
      return { bg: role.accent, bgPressed: role.accentPressed, fg: role.onAccent, border: role.accent };
    case 'outline':
      return { bg: 'transparent', bgPressed: role.surfaceInset, fg: role.fg, border: role.borderStrong };
    case 'ghost':
      return { bg: 'transparent', bgPressed: role.surfaceInset, fg: role.fg, border: 'transparent' };
    case 'link':
      return { bg: 'transparent', bgPressed: 'transparent', fg: role.link, border: 'transparent' };
  }
}

interface ButtonProps {
  label?: string;
  children?: ReactNode;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  tone?: Tone;
  icon?: IconName;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: 'button' | 'link';
  accessibilityState?: { disabled?: boolean; selected?: boolean };
  underline?: boolean;
  stopPropagation?: boolean;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  label,
  children,
  onPress,
  variant = 'default',
  size = 'md',
  tone = 'paper',
  icon,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
  accessibilityState,
  underline = false,
  stopPropagation = false,
  textStyle,
  style,
  testID,
}: ButtonProps) {
  const palette = buttonPalette(variant, tone);
  const { focusProps, focusStyle } = useFocusRing(tone);
  const height = BUTTON_HEIGHT[size];
  const hasShape = variant === 'default' || variant === 'outline';

  return (
    <Pressable
      {...focusProps}
      onPress={(event) => {
        if (stopPropagation) event.stopPropagation();
        onPress();
      }}
      disabled={disabled}
      android_ripple={disabled ? undefined : androidRipple(variant === 'default' ? 'rgba(255,255,255,0.32)' : 'rgba(0,0,0,0.10)')}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ ...accessibilityState, disabled: disabled || accessibilityState?.disabled }}
      testID={testID}
      hitSlop={height < 44 ? 4 : undefined}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: height,
          paddingHorizontal: hasShape ? (size === 'lg' ? 24 : 20) : size === 'sm' ? 8 : 12,
          borderRadius: radii.pill,
          backgroundColor: pressed ? palette.bgPressed : palette.bg,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: palette.border,
        },
        focusStyle,
        pressed && variant === 'default' && styles.defaultPressed,
        pressed && variant === 'link' && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {children ?? (
        <>
          {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} color={palette.fg} /> : null}
          <Text
            style={[
              styles.buttonLabel,
              { fontSize: BUTTON_FONT[size], color: palette.fg },
              underline && styles.underline,
              textStyle,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

type IconButtonVariant = 'solid' | 'outline' | 'glass' | 'ghost';

function iconButtonPalette(variant: IconButtonVariant, tone: Tone) {
  const role = roles[tone];
  switch (variant) {
    case 'solid':
      return { bg: colors.scrim, border: 'transparent', pressed: colors.scrim, fg: colors.white };
    case 'outline':
      return { bg: 'transparent', border: role.borderStrong, pressed: role.surfaceInset, fg: role.fg };
    case 'glass':
      return {
        bg: 'rgba(255,255,255,0.16)',
        border: 'rgba(255,255,255,0.26)',
        pressed: 'rgba(255,255,255,0.26)',
        fg: colors.white,
      };
    case 'ghost':
      return { bg: 'transparent', border: 'transparent', pressed: role.surfaceInset, fg: role.fg };
  }
}

interface IconButtonProps {
  icon?: IconName;
  children?: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  tone?: Tone;
  iconSize?: number;
  iconColor?: string;
  disabled?: boolean;
  stopPropagation?: boolean;
  accessibilityState?: { selected?: boolean; disabled?: boolean };
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon,
  children,
  onPress,
  accessibilityLabel,
  variant = 'ghost',
  tone = 'paper',
  iconSize = 20,
  iconColor,
  disabled = false,
  stopPropagation = false,
  accessibilityState,
  hitSlop,
  style,
  testID,
}: IconButtonProps) {
  const palette = iconButtonPalette(variant, tone);
  const { focusProps, focusStyle } = useFocusRing(tone);

  return (
    <Pressable
      {...focusProps}
      onPress={(event) => {
        if (stopPropagation) event.stopPropagation();
        onPress();
      }}
      disabled={disabled}
      android_ripple={
        disabled
          ? undefined
          : androidRipple(variant === 'solid' || variant === 'glass' ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.10)')
      }
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      testID={testID}
      hitSlop={hitSlop ?? 4}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: pressed ? palette.pressed : palette.bg,
          borderWidth: variant === 'outline' || variant === 'glass' ? 1 : 0,
          borderColor: palette.border,
        },
        focusStyle,
        disabled && styles.disabled,
        style,
      ]}
    >
      {children ?? <Icon name={icon ?? 'search-outline'} size={iconSize} color={iconColor ?? palette.fg} />}
    </Pressable>
  );
}

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: Tone;
  icon?: IconName;
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Chip({
  label,
  selected = false,
  onPress,
  tone = 'paper',
  icon,
  accessibilityLabel,
  disabled = false,
  style,
}: ChipProps) {
  const role = roles[tone];
  const { focusProps, focusStyle } = useFocusRing(tone);
  const chrome = [
    styles.chip,
    {
      backgroundColor: selected ? role.accent : role.surfaceRaised,
      borderColor: selected ? role.accent : role.borderStrong,
    },
    focusStyle,
    disabled && styles.disabled,
    style,
  ];
  const content = (
    <>
      {icon ? <Icon name={icon} size={13} color={selected ? role.onAccent : role.fg} /> : null}
      <Text style={[styles.chipLabel, { color: selected ? role.onAccent : role.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </>
  );

  if (!onPress) {
    return <View style={chrome}>{content}</View>;
  }

  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      disabled={disabled}
      android_ripple={disabled ? undefined : androidRipple(selected ? 'rgba(255,255,255,0.30)' : 'rgba(0,0,0,0.10)')}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={4}
      style={({ pressed }) => [chrome, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  tone?: Tone;
  invalid?: boolean;
};

export function Field({ tone = 'paper', invalid = false, style, onFocus, onBlur, ...props }: FieldProps) {
  const role = roles[tone];
  const [focused, setFocused] = useState(false);

  return (
    <TextInput
      {...props}
      placeholderTextColor={props.placeholderTextColor ?? role.fgSubtle}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        styles.field,
        {
          backgroundColor: role.surfaceRaised,
          color: role.fg,
          borderColor: invalid ? role.danger : focused ? role.accent : role.borderStrong,
        },
        focused ? ({ boxShadow: focusRing[tone] } as ViewStyle) : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonLabel: {
    fontFamily: fonts.bold,
    letterSpacing: 0.07,
  },
  defaultPressed: {
    opacity: 0.92,
  },
  underline: {
    textDecorationLine: 'underline',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
  },
  field: {
    height: 54,
    borderRadius: radii.md,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 16,
  },
});
