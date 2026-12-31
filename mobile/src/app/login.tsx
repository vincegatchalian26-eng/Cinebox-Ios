import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand } from '../components/brand';
import { useAccount } from '../lib/account';
import { colors, fonts, radii, spacing } from '../lib/theme';

type Mode = 'signin' | 'create';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result =
      mode === 'create'
        ? await account.createAccount(name, email, password)
        : await account.signIn(email, password);
    setBusy(false);
    if (result.ok) {
      router.replace('/');
    } else {
      setError(result.error);
    }
  };

  const guest = async () => {
    if (busy) return;
    setBusy(true);
    await account.continueAsGuest();
    setBusy(false);
    router.replace('/');
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28 }}
      >
        <View style={styles.inner}>
          <Brand size={34} />
          <Text style={styles.heading} accessibilityRole="header">
            {mode === 'create' ? 'Create your account.' : 'Welcome back.'}
          </Text>
          <Text style={styles.sub}>
            {mode === 'create'
              ? 'Create an account, then pick your shelves. Your account and picks stay on this device.'
              : 'Sign in once, pick your shelves, and CineBox opens on poster shelves built from what you watch.'}
          </Text>

          {mode === 'create' ? (
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.faint}
              autoCapitalize="words"
              autoComplete="name"
              accessibilityLabel="Your name"
              style={styles.field}
            />
          ) : null}
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email address"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            accessibilityLabel="Email address"
            style={styles.field}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={colors.faint}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
            accessibilityLabel="Password"
            style={[styles.field, styles.fieldGap]}
            onSubmitEditing={submit}
          />

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Pressable
            onPress={submit}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={mode === 'create' ? 'Create account' : 'Sign in'}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed, busy && styles.disabled]}
          >
            <Text style={styles.primaryText}>
              {busy ? 'One moment…' : mode === 'create' ? 'Create account' : 'Sign in'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => switchMode(mode === 'create' ? 'signin' : 'create')}
            accessibilityRole="button"
            style={styles.switch}
          >
            <Text style={styles.switchText}>
              {mode === 'create' ? 'Already have an account? ' : 'New to CineBox? '}
              <Text style={styles.switchLink}>{mode === 'create' ? 'Sign in' : 'Create account'}</Text>
            </Text>
          </Pressable>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          <Pressable
            onPress={guest}
            disabled={busy}
            accessibilityRole="link"
            accessibilityLabel="Skip for now and browse as guest"
            hitSlop={10}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
          >
            <Text style={styles.skipText}>Skip for now</Text>
          </Pressable>

          <Text style={styles.foot}>
            Skip keeps your shelves and list on this device only. CineBox does not collect, track, sell or share your data.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  inner: {
    paddingHorizontal: 22,
  },
  heading: {
    marginTop: 46,
    fontFamily: fonts.serif,
    fontSize: 34,
    lineHeight: 36,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  sub: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
  },
  field: {
    marginTop: 14,
    height: 54,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paperRaised,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
  fieldGap: {
    marginTop: 12,
  },
  error: {
    marginTop: 12,
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.redDeep,
  },
  primary: {
    marginTop: 16,
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
  primaryText: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.white,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.6,
  },
  switch: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 6,
  },
  switchText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.inkSoft,
  },
  switchLink: {
    fontFamily: fonts.bold,
    color: colors.redDeep,
  },
  divider: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
  },
  dividerText: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.muted,
  },
  skip: {
    marginTop: 6,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  skipText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.inkSoft,
    textDecorationLine: 'underline',
  },
  foot: {
    marginTop: 18,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    color: colors.muted,
  },
});
