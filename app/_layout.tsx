import { useEffect, useState } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { getApplianceId } from '../lib/auth';
import { colors } from '../constants/colors';

WebBrowser.maybeCompleteAuthSession();

function RootLayoutContent() {
  const { isAuthenticated, isLoading } = useAuth();
  const [haId, setHaId] = useState<string | null>(null);
  const [checkingHaId, setCheckingHaId] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setCheckingHaId(true);
      const stored = await getApplianceId();
      if (!cancelled) {
        setHaId(stored);
        setCheckingHaId(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Route based on auth + haId state
  useEffect(() => {
    if (isLoading || checkingHaId) return;

    const onAuthScreen = segments[0] === 'auth';
    const ready = isAuthenticated && haId;

    if (ready && onAuthScreen) {
      router.replace('/');
    } else if (!isAuthenticated && !onAuthScreen) {
      router.replace('/auth');
    } else if (isAuthenticated && !haId && !onAuthScreen) {
      router.replace('/auth');
    }
  }, [isAuthenticated, isLoading, haId, checkingHaId, segments]);

  if (isLoading || checkingHaId) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.midAccent} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutContent />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
