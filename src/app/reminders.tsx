import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../../constants/theme';
import {
  useGetNotifPrefsQuery,
  useUpdateNotifPrefsMutation,
  useGetNotificationsQuery,
  useSendTestNotificationMutation,
  useMarkAllReadMutation,
  useRegisterNotificationDeviceMutation,
  useUnregisterNotificationDeviceMutation,
  type NotificationPreferences,
} from '../services/api';

export default function RemindersScreen() {
  const router = useRouter();
  const { data: prefs } = useGetNotifPrefsQuery();
  const [update] = useUpdateNotifPrefsMutation();
  const { data: history } = useGetNotificationsQuery();
  const [sendTest, { isLoading: sending }] = useSendTestNotificationMutation();
  const [markAllRead] = useMarkAllReadMutation();
  const [registerDevice] = useRegisterNotificationDeviceMutation();
  const [unregisterDevice] = useUnregisterNotificationDeviceMutation();

  const registerExpoToken = useCallback(async (pushToken: string) => {
    const oldDeviceId = await AsyncStorage.getItem('@macromate/push-device-id');
    if (oldDeviceId) {
      try { await unregisterDevice(oldDeviceId).unwrap(); } catch { /* The token may already have been removed remotely. */ }
    }
    const result = await registerDevice({
      pushToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceName: Device.deviceName ?? Device.modelName ?? undefined,
    }).unwrap();
    await AsyncStorage.setItem('@macromate/push-device-id', result.id);
  }, [registerDevice, unregisterDevice]);

  async function enablePush() {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      Alert.alert('Mobile device required', 'Push notifications are available in the Android and iOS apps.');
      return;
    }
    if (!Device.isDevice) {
      Alert.alert('Use a physical device', 'Push notifications require a physical device and an installed development or production build.');
      return;
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Reminders', importance: AndroidImportance.DEFAULT,
        vibrationPattern: [0, 250, 250, 250], lightColor: '#6B8E23',
      });
    }
    const current = await Notifications.getPermissionsAsync();
    const permission = current.status === 'granted' ? current : await Notifications.requestPermissionsAsync();
    if (permission.status !== 'granted') {
      Alert.alert('Notifications are disabled', 'Allow notifications in your device settings, then try again.');
      return;
    }
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      Alert.alert('Push setup unavailable', 'This build is missing its Expo project ID.');
      return;
    }
    try {
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      await registerExpoToken(token.data);
      Alert.alert('Notifications enabled', 'This device is registered for Macro reminders.');
    } catch {
      Alert.alert('Could not enable notifications', 'Check your connection and try again.');
    }
  }

  function set(patch: Partial<NotificationPreferences>) {
    void update(patch);
  }

  async function onTest() {
    try {
      await sendTest().unwrap();
      Alert.alert('Sent', 'A test notification was dispatched.');
    } catch {
      Alert.alert('Error', 'Could not send test notification.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Reminders</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Meal reminders</Text>
          <Switch value={prefs?.mealReminders ?? false} onValueChange={(v) => set({ mealReminders: v })} trackColor={{ true: COLORS.primary }} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Water reminders</Text>
          <Switch value={prefs?.waterReminders ?? false} onValueChange={(v) => set({ waterReminders: v })} trackColor={{ true: COLORS.primary }} />
        </View>
        <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.toggleLabel}>Weight reminders</Text>
          <Switch value={prefs?.weightReminders ?? false} onValueChange={(v) => set({ weightReminders: v })} trackColor={{ true: COLORS.primary }} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Meal reminder times</Text>
      <View style={styles.card}>
        <TimeRow label="Breakfast" value={prefs?.breakfastTime ?? '08:00'} onChange={(v) => set({ breakfastTime: v })} />
        <TimeRow label="Lunch" value={prefs?.lunchTime ?? '12:30'} onChange={(v) => set({ lunchTime: v })} />
        <TimeRow label="Dinner" value={prefs?.dinnerTime ?? '19:00'} onChange={(v) => set({ dinnerTime: v })} last />
      </View>

      <Text style={styles.sectionTitle}>Other reminder times</Text>
      <View style={styles.card}>
        <TimeRow label="Water" value={prefs?.waterTime ?? '10:00'} onChange={(v) => set({ waterTime: v })} />
        <TimeRow label="Weight" value={prefs?.weightTime ?? '08:00'} onChange={(v) => set({ weightTime: v })} last />
      </View>

      <Pressable style={styles.testBtn} onPress={() => void enablePush()}>
        <Ionicons name="notifications-outline" size={18} color={COLORS.onPrimary} />
        <Text style={styles.testText}>Enable notifications on this device</Text>
      </Pressable>

      <Pressable style={[styles.testBtn, sending && { opacity: 0.6 }]} disabled={sending} onPress={() => void onTest()}>
        <Ionicons name="paper-plane-outline" size={18} color={COLORS.onPrimary} />
        <Text style={styles.testText}>Send test notification</Text>
      </Pressable>

      <View style={styles.historyHeader}>
        <Text style={styles.sectionTitle}>Recent notifications{history?.unread ? ` (${history.unread} unread)` : ''}</Text>
        {!!history?.items.length && (
          <Pressable onPress={() => void markAllRead()}><Text style={styles.markRead}>Mark all read</Text></Pressable>
        )}
      </View>
      {(!history || history.items.length === 0) && <Text style={styles.empty}>No notifications yet.</Text>}
      {history?.items.map((n) => (
        <View key={n.id} style={[styles.notif, !n.readAt && styles.notifUnread]}>
          <Text style={styles.notifTitle}>{n.title}</Text>
          <Text style={styles.notifBody}>{n.body}</Text>
          <Text style={styles.notifDate}>{new Date(n.createdAt).toLocaleString()}</Text>
        </View>
      ))}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

function TimeRow({ label, value, onChange, last }: { label: string; value: string; onChange: (v: string) => void; last?: boolean }) {
  return (
    <View style={[styles.timeRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <TextInput style={styles.timeInput} defaultValue={value} onEndEditing={(e) => onChange(e.nativeEvent.text)} placeholder="HH:MM" keyboardType="numbers-and-punctuation" maxLength={5} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  card: { backgroundColor: COLORS.surface, borderRadius: 14, paddingHorizontal: 16 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  toggleLabel: { fontSize: 15, color: COLORS.textStrong, fontWeight: '600' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 12 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  timeInput: { backgroundColor: COLORS.pageBackground, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, color: COLORS.textStrong, width: 90, textAlign: 'center' },
  testBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, padding: 15, borderRadius: 12, marginTop: 24 },
  testText: { color: COLORS.onPrimary, fontWeight: '700' },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  markRead: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },
  empty: { color: COLORS.textTertiary, fontSize: 14 },
  notif: { backgroundColor: COLORS.surface, padding: 14, borderRadius: 12, marginBottom: 10 },
  notifUnread: { borderLeftWidth: 3, borderLeftColor: COLORS.primary },
  notifTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textStrong },
  notifBody: { fontSize: 13, color: COLORS.textBody, marginTop: 4 },
  notifDate: { fontSize: 11, color: COLORS.textMuted, marginTop: 6 },
});
