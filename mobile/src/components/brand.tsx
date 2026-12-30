import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../lib/theme';

const logo = require('../../assets/images/splash-icon.png');

interface BrandProps {
  size?: number;
  tone?: 'paper' | 'night';
}

export function Brand({ size = 30, tone = 'paper' }: BrandProps) {
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="CineBox">
      <Image source={logo} style={{ width: size, height: size }} contentFit="contain" />
      <Text style={[styles.name, { fontSize: size * 0.82 }, tone === 'night' && styles.nameNight]}>
        CineBox
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontFamily: fonts.bold,
    color: colors.black,
    letterSpacing: -0.6,
    paddingBottom: 2,
  },
  nameNight: {
    color: colors.white,
  },
});
