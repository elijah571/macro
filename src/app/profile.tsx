import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useMeQuery, useLogoutMutation, useUnregisterNotificationDeviceMutation } from '../services/api';
import { getRefreshToken, clearTokens } from '../services/authTokens';
import { LoadingState } from '../components/ScreenStates';

type MenuItem = { label: string; icon: keyof typeof Ionicons.glyphMap; route: string; hint: string };

const MENU: MenuItem[] = [
  { label: 'Edit Profile', icon: 'person-outline', route: '/edit-profile', hint: 'Body metrics, goals & preferences' },
  { label: 'Nutrition Targets', icon: 'flame-outline', route: '/nutrition', hint: 'BMR, TDEE, calorie & macro goals' },
  { label: 'Weight Tracking', icon: 'barbell-outline', route: '/weight-log', hint: 'Log weight, trends & BMI' },
  { label: 'Statistics', icon: 'stats-chart-outline', route: '/statistics', hint: 'Daily, weekly & monthly insights' },
  { label: 'Recipes', icon: 'restaurant-outline', route: '/recipes', hint: 'Create & browse recipes' },
  { label: 'Meal Plans', icon: 'calendar-outline', route: '/meal-plans', hint: 'Plan meals & shopping lists' },
  { label: 'Reminders', icon: 'notifications-outline', route: '/reminders', hint: 'Meal & hydration reminders' },
  { label: 'Hydration', icon: 'water-outline', route: '/water', hint: "Track today's water intake" },
  { label: 'Account', icon: 'settings-outline', route: '/account', hint: 'Security & account actions' },
];

export default function ProfileScreen() {
  const { data: account, isLoading } = useMeQuery();
  const [logout] = useLogoutMutation();
  const [loggingOut, setLoggingOut] = useState(false);
  const [unregisterDevice] = useUnregisterNotificationDeviceMutation();
  const router = useRouter();

  // Never flash the signed-out header while the account is still loading.
  if (isLoading && !account) return <LoadingState label="Loading your profile…" />;

  async function handleLogout() {
    if (loggingOut) return; // ignore a double tap
    setLoggingOut(true);
    const refreshToken = await getRefreshToken();
    const deviceId = await AsyncStorage.getItem('@macromate/push-device-id');
    try {
      if (deviceId) {
        try { await unregisterDevice(deviceId).unwrap(); } catch { /* Continue server logout if device cleanup is unavailable. */ }
      }
      await logout({ refreshToken: refreshToken ?? undefined }).unwrap();
    } catch {
      await clearTokens();
    } finally {
      await AsyncStorage.removeItem('@macromate/push-device-id');
      setLoggingOut(false);
    }
  }

  const menu = [...MENU];
  if (account?.user.role === 'admin') {
    menu.push({ label: 'Admin', icon: 'shield-checkmark-outline', route: '/admin', hint: 'Users, moderation & stats' });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person-outline" size={42} color={COLORS.primary} />
        </View>
        <Text style={styles.name}>{account?.user.name ?? 'MacroMate User'}</Text>
        <Text style={styles.subtitle}>{account?.user.email ?? 'Not signed in'}</Text>
        {account ? (
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{account.user.role === 'admin' ? 'Administrator' : 'Member'}</Text>
          </View>
        ) : (
          <Pressable style={styles.signInBtn} onPress={() => router.push('/auth')}>
            <Text style={styles.signInText}>Log in or create account</Text>
          </Pressable>
        )}
      </View>

      {account && (
        <View style={styles.menu}>
          {menu.map((item) => (
            <Pressable key={item.route} style={styles.menuItem} onPress={() => router.push(item.route as never)}>
              <View style={styles.menuIcon}>
                <Ionicons name={item.icon} size={21} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuHint}>{item.hint}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.iconMuted} />
            </Pressable>
          ))}
        </View>
      )}

      {account && (
        <Pressable style={[styles.logout, loggingOut && { opacity: 0.6 }]} disabled={loggingOut} onPress={() => void handleLogout()}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <Text style={styles.logoutText}>{loggingOut ? 'Logging out…' : 'Log out'}</Text>
        </Pressable>
      )}

      <Text style={styles.version}>MacroMate v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.pageBackground, paddingHorizontal: 20 },
  header: { alignItems: 'center', marginTop: 55, marginBottom: 24 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.avatar, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 22, fontWeight: 'bold', color: COLORS.textStrong, marginTop: 14 },
  subtitle: { fontSize: 14, color: COLORS.textTertiary, marginTop: 4 },
  roleBadge: { marginTop: 12, backgroundColor: COLORS.surfaceSoft, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  roleText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  signInBtn: { marginTop: 14, backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  signInText: { color: COLORS.onPrimary, fontWeight: '700' },
  menu: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  menuIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { fontSize: 15, fontWeight: '700', color: COLORS.textStrong },
  menuHint: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginTop: 18 },
  logoutText: { color: COLORS.danger, fontWeight: '700' },
  version: { textAlign: 'center', color: COLORS.textMuted, fontSize: 12, marginTop: 24 },
});
