import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';

import { colors } from '../lib/theme';
import { LoadingMark } from './loading-mark';

const MIN_VISIBLE_MS = 900;
const REDUCED_VISIBLE_MS = 200;
const LEAVE_MS = 240;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

interface BootLoadingProps {
  ready: boolean;
  onDone: () => void;
}

export function BootLoading({ ready, onDone }: BootLoadingProps) {
  const opacity = useRef(new Animated.Value(1)).current;
  const started = useRef(Date.now());
  const [reduced, setReduced] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const minVisible = reduced ? REDUCED_VISIBLE_MS : MIN_VISIBLE_MS;
    const remaining = Math.max(0, minVisible - (Date.now() - started.current));
    const timer = setTimeout(() => setMinElapsed(true), remaining);
    return () => clearTimeout(timer);
  }, [reduced]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    if (reduced) {
      onDone();
      return;
    }
    Animated.timing(opacity, {
      toValue: 0,
      duration: LEAVE_MS,
      easing: Easing.in(Easing.ease),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start(({ finished }) => {
      if (finished) onDone();
    });
  }, [ready, minElapsed, reduced, opacity, onDone]);

  return (
    <Animated.View style={[styles.overlay, { opacity }]} accessibilityViewIsModal>
      <LoadingMark tone="light" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    elevation: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
});
