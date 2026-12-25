import { Ionicons } from '@expo/vector-icons';
import { getAccessToken } from '../services/authTokens';
import { Redirect, router, Tabs, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { DiaryProvider } from '../context/DiaryContext';
import { PushRegistration } from '../components/PushRegistration';
import { COLORS } from '../../constants/theme';
import { Provider } from 'react-redux';
import { store } from '../services/store';
import { useMeQuery } from '../services/api';
import WelcomeScreen from './welcome';

const PUBLIC_ROUTES = new Set(['welcome', 'auth', 'forgot-password', 'reset-password', 'verify-email']);
const NOTIFICATION_ROUTES = new Set(['/diary', '/water', '/weight-log']);
const AUTH_ROUTES = new Set(['auth', 'forgot-password', 'reset-password', 'verify-email']);

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

export default function RootLayout() {
  return (
    <Provider store={store}>
      <AuthGate />
    </Provider>
  );
}

function AuthGate() {
  const segments = useSegments();
  const currentRoute = segments.at(-1) ?? '';
  const { data: account, isError: isAccountError, error: accountError, isLoading: isAccountLoading, refetch: refetchAccount } = useMeQuery();
  const [tokenStatus, setTokenStatus] = useState<'checking' | 'present' | 'missing' | 'error'>('checking');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const navigate = (notification: Notifications.Notification) => {
      const url = notification.request.content.data?.url;
      if (typeof url === 'string' && NOTIFICATION_ROUTES.has(url)) {
        router.push(url as never);
      }
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) navigate(last.notification);
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => navigate(response.notification));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;
    void getAccessToken()
      .then((token) => {
        if (active) setTokenStatus(token ? 'present' : 'missing');
      })
      .catch(() => {
        if (active) setTokenStatus('error');
      });
    return () => {
      active = false;
    };
  }, [retry]);

  if (tokenStatus === 'checking' || (tokenStatus === 'present' && isAccountLoading)) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={styles.loadingText}>Checking your sign-in…</Text>
      </View>
    );
  }

  if (tokenStatus === 'error') {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Unable to check your saved sign-in.</Text>
        <Text onPress={() => {
          setTokenStatus('checking');
          setRetry((value) => value + 1);
        }} style={styles.retry}>
          Try again
        </Text>
      </View>
    );
  }

  if (account && !isAccountError) {
    if (currentRoute === 'welcome' || currentRoute === 'auth') {
      return <Redirect href="/" />;
    }
    return (
      <DiaryProvider>
        <PushRegistration />
        <AppTabs />
      </DiaryProvider>
    );
  }

  // We have a token but /me failed. Only a genuine auth failure (401/403, after
  // the baseQuery's refresh attempt) means the session is invalid; a network or
  // server error is transient — keep the user signed in and let them retry
  // rather than kicking them out to the welcome screen.
  const meStatus = (accountError as { status?: number | string } | undefined)?.status;
  const sessionInvalid = meStatus === 401 || meStatus === 403;
  if (tokenStatus === 'present' && isAccountError && !sessionInvalid) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>We couldn&apos;t reach Macro. You&apos;re still signed in.</Text>
        <Text
          onPress={() => { setRetry((value) => value + 1); void refetchAccount(); }}
          style={styles.retry}
        >
          Try again
        </Text>
      </View>
    );
  }

  if (currentRoute === 'welcome') return <WelcomeScreen />;
  if (PUBLIC_ROUTES.has(currentRoute)) return <AppTabs hideTabBar={AUTH_ROUTES.has(currentRoute)} />;
  return <Redirect href="/welcome" />;
}

function AppTabs({ hideTabBar = false }: { hideTabBar?: boolean }) {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: hideTabBar ? { display: 'none' } : undefined,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.placeholder,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="home-outline"
              size={size}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="compass-outline"
              size={size}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="diary"
        options={{
          title: 'Diary',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="book-outline"
              size={size}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="person-outline"
              size={size}
              color={typeof color === 'string' ? color : COLORS.primary}
            />
          ),
        }}
      />
      <Tabs.Screen name="history" options={{ href: null }} />
      <Tabs.Screen name="nutrition" options={{ href: null }} />
      <Tabs.Screen name="water" options={{ href: null }} />
      <Tabs.Screen name="edit-meal" options={{ href: null }} />
      <Tabs.Screen name="meal/[id]" options={{ href: null }} />
      <Tabs.Screen name="welcome" options={{ href: null }} />
      <Tabs.Screen name="auth" options={{ href: null }} />
      <Tabs.Screen name="create-meal" options={{ href: null }} />
      <Tabs.Screen name="verify-email" options={{ href: null }} />
      <Tabs.Screen name="forgot-password" options={{ href: null }} />
      <Tabs.Screen name="reset-password" options={{ href: null }} />
      <Tabs.Screen name="edit-profile" options={{ href: null }} />
      <Tabs.Screen name="weight-log" options={{ href: null }} />
      <Tabs.Screen name="statistics" options={{ href: null }} />
      <Tabs.Screen name="recipes" options={{ href: null }} />
      <Tabs.Screen name="recipe/[id]" options={{ href: null }} />
      <Tabs.Screen name="meal-plans" options={{ href: null }} />
      <Tabs.Screen name="meal-plan/[id]" options={{ href: null }} />
      <Tabs.Screen name="reminders" options={{ href: null }} />
      <Tabs.Screen name="account" options={{ href: null }} />
      <Tabs.Screen name="admin" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: COLORS.pageBackground,
  },
  loadingText: {
    color: COLORS.textTertiary,
  },
  retry: {
    color: COLORS.primary,
    fontWeight: '700',
    padding: 12,
  },
});
