import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useAuth } from '../hooks/useAuth';
import { getAppliances, SESSION_EXPIRED_MESSAGE } from '../lib/homeconnect-api';
import { storeApplianceId } from '../lib/auth';
import { colors } from '../constants/colors';

export default function AuthScreen() {
  const { isAuthenticated, login, logout, authError } = useAuth();
  const [settingUp, setSettingUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated || settingUp) return;

    let cancelled = false;
    (async () => {
      setSettingUp(true);
      setError(null);
      try {
        const appliances = await getAppliances();
        const oven = appliances.find((a) => a.type === 'Oven') ?? appliances[0];
        if (!oven) {
          throw new Error('No appliances found on your Home Connect account');
        }
        if (!cancelled) {
          await storeApplianceId(oven.haId);
          router.replace('/');
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof Error && err.message === SESSION_EXPIRED_MESSAGE) {
            await logout();
            setError(SESSION_EXPIRED_MESSAGE);
          } else {
            setError(err instanceof Error ? err.message : 'Failed to find your oven');
          }
          setSettingUp(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, logout]);

  const showLoading = settingUp;
  const showButton = !isAuthenticated && !settingUp;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <Text style={styles.title}>Thermador Oven</Text>
      <Text style={styles.subtitle}>Connect your oven to get started</Text>

      {showButton && (
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          onPress={login}
        >
          <Text style={styles.buttonText}>Connect to Home Connect</Text>
        </Pressable>
      )}

      {showLoading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.midAccent} />
          <Text style={styles.loadingText}>Finding your oven…</Text>
        </View>
      )}

      {(error || authError) && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error || authError}</Text>
          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            onPress={login}
          >
            <Text style={styles.buttonText}>Try Again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 32,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.darkAccent,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: colors.lightAccent,
    marginBottom: 48,
    textAlign: 'center',
  },
  button: {
    backgroundColor: colors.darkAccent,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: colors.background,
    fontSize: 18,
    fontWeight: '600',
  },
  loadingContainer: {
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 18,
    color: colors.midAccent,
  },
  errorContainer: {
    alignItems: 'center',
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    color: '#C0392B',
    textAlign: 'center',
    marginBottom: 8,
  },
});
