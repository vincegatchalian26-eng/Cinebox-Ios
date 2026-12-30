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

import { Icon } from '../components/icon';
import { useAccount } from '../lib/account';
import { colors, fonts, radii, spacing } from '../lib/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const [name, setName] = useState(account.profile?.name ?? '');
  const [email, setEmail] = useState(account.profile?.email ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/more');
  };

  const submit = async () => {
    const nextName = name.trim();
    const nextEmail = email.trim();
    const nameProblem = nextName.length < 2 ? 'Enter the name you want shown in the app.' : null;
    const emailProblem = EMAIL_PATTERN.test(nextEmail) ? null : 'Enter a valid email address.';
    setNameError(nameProblem);
    setEmailError(emailProblem);
    if (nameProblem || emailProblem) return;
    await account.signIn(nextName, nextEmail);
    setSaved(true);
  };

  const signOut = async () => {
    await account.signOut();
    setName('');
    setEmail('');
    setSaved(false);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <Icon name="chevron-back" size={22} color={colors.ink} />
        </Pressable>

        <Text style={styles.eyebrow}>Account</Text>
        <Text style={styles.heading} accessibilityRole="header">
          Sign in
        </Text>
        <Text style={styles.lede}>
          Keep a profile for your list and preferences. It is stored only on this device.
        </Text>

        {account.profile ? (
          <View style={styles.profileCard}>
            <View style={styles.profileIcon}>
              <Icon name="person-circle-outline" size={24} color={colors.redDeep} />
            </View>
            <View style={styles.profileText}>
              <Text style={styles.profileLabel}>Signed in as</Text>
              <Text style={styles.profileName}>{account.profile.name}</Text>
              <Text style={styles.profileEmail}>{account.profile.email}</Text>
            </View>
          </View>
        ) : null}

        {saved && account.profile ? (
          <View style={styles.savedBanner} accessibilityLiveRegion="polite">
            <Icon name="checkmark-circle" size={18} color={colors.redDeep} />
            <Text style={styles.savedText}>Profile saved on this device.</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Display name</Text>
        <TextInput
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (nameError) setNameError(null);
            setSaved(false);
          }}
          placeholder="Alex Rivera"
          placeholderTextColor={colors.faint}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          accessibilityLabel="Display name"
          style={[styles.input, nameError && styles.inputError]}
        />
        {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (emailError) setEmailError(null);
            setSaved(false);
          }}
          placeholder="you@example.com"
          placeholderTextColor={colors.faint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="done"
          onSubmitEditing={submit}
          accessibilityLabel="Email"
          style={[styles.input, emailError && styles.inputError]}
        />
        {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}

        <Pressable
          onPress={submit}
          accessibilityRole="button"
          accessibilityLabel={account.profile ? 'Update profile' : 'Sign in'}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryPressed]}
        >
          <Text style={styles.primaryText}>{account.profile ? 'Update profile' : 'Sign in'}</Text>
        </Pressable>

        {account.profile ? (
          <Pressable
            onPress={signOut}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryText}>Sign out</Text>
          </Pressable>
        ) : null}

        <View style={styles.disclaimer}>
          <Icon name="shield-checkmark-outline" size={18} color={colors.inkSoft} />
          <View style={styles.disclaimerText}>
            <Text style={styles.disclaimerTitle}>No data collected</Text>
            <Text style={styles.disclaimerBody}>
              CineBox does not collect, track, sell or share any of your data. Your profile, My List and
              sign-in stay on this phone and are never sent to a server.
            </Text>
          </View>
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
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 22,
  },
  pressed: {
    opacity: 0.7,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.redDeep,
  },
  heading: {
    marginTop: 6,
    fontFamily: fonts.serif,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -0.9,
    color: colors.ink,
  },
  lede: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  profileCard: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  profileIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  profileText: {
    flex: 1,
  },
  profileLabel: {
    fontFamily: fonts.medium,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  profileName: {
    marginTop: 2,
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.ink,
  },
  profileEmail: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.muted,
  },
  savedBanner: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.ink,
  },
  label: {
    marginTop: 20,
    marginBottom: 8,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.4,
    color: colors.inkSoft,
  },
  input: {
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.paperRaised,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.ink,
  },
  inputError: {
    borderColor: colors.red,
  },
  errorText: {
    marginTop: 6,
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.redDeep,
  },
  primaryButton: {
    marginTop: 26,
    minHeight: 52,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.red,
  },
  primaryPressed: {
    backgroundColor: colors.redDeep,
  },
  primaryText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.white,
  },
  secondaryButton: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  secondaryText: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.ink,
  },
  disclaimer: {
    marginTop: 28,
    flexDirection: 'row',
    gap: 10,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.paperRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  disclaimerText: {
    flex: 1,
  },
  disclaimerTitle: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    color: colors.ink,
  },
  disclaimerBody: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
  },
});
