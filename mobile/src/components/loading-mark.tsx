import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../lib/theme';

const logo = require('../../assets/images/logo.png');

const MARK_SIZE = 88;
const RULE_WIDTH = 128;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

type Tone = 'light' | 'dark';

interface LoadingMarkProps {
  tone?: Tone;
}

export function LoadingMark({ tone = 'light' }: LoadingMarkProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const sheen = useRef(new Animated.Value(0)).current;
  const fill = useRef(new Animated.Value(0)).current;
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
      sheen.stopAnimation();
      fill.stopAnimation();
      pulse.setValue(0);
      sheen.setValue(0);
      fill.setValue(0);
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
    const sheenLoop = Animated.loop(
      Animated.timing(sheen, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    );
    const fillLoop = Animated.loop(
      Animated.timing(fill, {
        toValue: 1,
        duration: 1800,
        easing: Easing.bezier(0.65, 0, 0.35, 1),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    );

    pulseLoop.start();
    sheenLoop.start();
    fillLoop.start();
    return () => {
      pulseLoop.stop();
      sheenLoop.stop();
      fillLoop.stop();
    };
  }, [reduced, pulse, sheen, fill]);

  const tileScale = reduced ? 1 : pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const sheenX = sheen.interpolate({
    inputRange: [0, 0.28, 0.58, 1],
    outputRange: [-112, -112, 112, 112],
  });
  const ruleScale = reduced ? 0.62 : fill.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0.12, 0.82, 0.96] });
  const ruleShift = reduced
    ? -(RULE_WIDTH * (1 - 0.62)) / 2
    : fill.interpolate({
        inputRange: [0, 0.65, 1],
        outputRange: [
          -(RULE_WIDTH * (1 - 0.12)) / 2,
          -(RULE_WIDTH * (1 - 0.82)) / 2,
          -(RULE_WIDTH * (1 - 0.96)) / 2,
        ],
      });

  const onLight = tone === 'light';
  const wordColor = onLight ? '#161616' : colors.white;

  return (
    <View
      style={styles.wrap}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <Animated.View style={[styles.mark, { transform: [{ scale: tileScale }] }]}>
        <Image source={logo} style={styles.markImage} contentFit="cover" accessible={false} />
        {reduced ? null : (
          <View style={styles.sheenClip} pointerEvents="none">
            <Animated.View style={[styles.sheenStrip, { transform: [{ translateX: sheenX }, { skewX: '-18deg' }] }]}>
              <LinearGradient
                colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.38)', 'rgba(255,255,255,0)']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </View>
        )}
      </Animated.View>
      <Text style={[styles.word, { color: wordColor }]}>CineBox</Text>
      <View style={[styles.rule, { backgroundColor: onLight ? '#E9E2DF' : 'rgba(255,255,255,0.24)' }]}>
        <Animated.View
          style={[
            styles.ruleFill,
            { transform: [{ translateX: ruleShift }, { scaleX: ruleScale }] },
          ]}
        />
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
  markImage: {
    width: '100%',
    height: '100%',
  },
  sheenClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  sheenStrip: {
    position: 'absolute',
    top: -12,
    bottom: -12,
    left: 22,
    width: 44,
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
    overflow: 'hidden',
  },
  ruleFill: {
    width: RULE_WIDTH,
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
