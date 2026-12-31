import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../lib/theme';

const logo = require('../../assets/images/logo.png');

interface LoadingMarkProps {
  label?: string;
  detail?: string;
}

export function LoadingMark({ label = 'Loading your movie…', detail = 'Picking the best source' }: LoadingMarkProps) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [spin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.04] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.55] });

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.ring}>
        <View style={styles.track} />
        <Animated.View style={[styles.arcWrap, { transform: [{ rotate }] }]}>
          <View style={styles.arc} />
        </Animated.View>
        <Animated.View style={[styles.pulse, { opacity: glow, transform: [{ scale }] }]} />
        <Image source={logo} style={styles.logo} contentFit="contain" />
      </View>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.detail}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
  },
  ring: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  track: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  arcWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  arc: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: colors.red,
    borderRightColor: colors.red,
  },
  pulse: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(225,29,46,0.45)',
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 15,
    letterSpacing: 0.2,
    color: 'rgba(255,255,255,0.92)',
  },
  detail: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.62)',
  },
});
