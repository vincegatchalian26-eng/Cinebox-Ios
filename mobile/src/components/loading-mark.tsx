import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../lib/theme';

const glyph = require('../../assets/images/logo-c.png');

const MARK_SIZE = 64;
const RULE_WIDTH = 128;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

type Tone = 'light' | 'dark';

interface LoadingMarkProps {
  tone?: Tone;
}

export function LoadingMark({ tone = 'light' }: LoadingMarkProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      setReduced(value);
    });
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (reduced) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.bezier(0.22, 0.61, 0.36, 1),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.bezier(0.22, 0.61, 0.36, 1),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );

    pulseLoop.start();
    return () => {
      pulseLoop.stop();
    };
  }, [reduced, pulse]);

  const glyphScale = reduced ? 1 : pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  const onLight = tone === 'light';
  const wordColor = onLight ? '#161616' : colors.white;

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <View style={styles.mark}>
        <Animated.View style={[styles.glyphWrap, { transform: [{ scale: glyphScale }] }]}>
          <Image source={glyph} style={styles.glyphImage} contentFit="contain" accessible={false} />
        </Animated.View>
      </View>
      <Text style={[styles.word, { color: wordColor }]}>CineBox</Text>
      <View style={[styles.rule, { backgroundColor: onLight ? '#E9E2DF' : 'rgba(255,255,255,0.24)' }]}>
        <View style={styles.ruleFill} />
      </View>
      <Text style={[styles.status, { color: onLight ? colors.muted : 'rgba(255,255,255,0.72)' }]}>Loading</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 22,
  },
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
    borderRadius: MARK_SIZE * 0.2875,
    overflow: 'hidden',
    backgroundColor: colors.redTile,
  },
  glyphWrap: {
    width: '100%',
    height: '100%',
  },
  glyphImage: {
    width: '100%',
    height: '100%',
  },
  word: {
    fontFamily: fonts.serif,
    fontSize: 31,
    lineHeight: 31,
    letterSpacing: -1.4,
  },
  rule: {
    width: RULE_WIDTH,
    height: 3,
    alignItems: 'center',
  },
  ruleFill: {
    width: RULE_WIDTH * 0.62,
    height: 3,
    backgroundColor: colors.redTile,
  },
  status: {
    marginTop: -8,
    fontFamily: fonts.medium,
    fontSize: 12.5,
    letterSpacing: 0.06,
    textAlign: 'center',
  },
});
