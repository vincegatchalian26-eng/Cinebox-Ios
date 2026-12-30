import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ScreenMessage } from '../components/ui';
import { colors } from '../lib/theme';

export default function NotFoundScreen() {
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Not found' }} />
      <ScreenMessage
        icon="film-outline"
        title="This page isn't in the gallery."
        body="The link may be old or mistyped."
        actionLabel="Back to Home"
        onAction={() => router.replace('/')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
});
