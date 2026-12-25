import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import {
  useGetNotifPrefsQuery,
  useUpdateNotifPrefsMutation,
  useGetNotificationsQuery,
  useSendTestNotificationMutation,
  useMarkAllReadMutation,
  type NotificationPreferences,
} from '../services/api';
import { PushRegistrationError, usePushDeviceRegistration } from '../hooks/usePushDeviceRegistration';

export default function RemindersScreen() {
  const router = useRouter();
  const { data: prefs, isError: prefsError, isLoading: prefsLoading, refetch: refetchPrefs } = useGetNotifPrefsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  });
  const [update] = useUpdateNotifPrefsMutation();
  const [updateMeal] = useUpdateNotifPrefsMutation();
  const [updateWater] = useUpdateNotifPrefsMutation();
  const [updateWeight] = useUpdateNotifPrefsMutation();
  const pendingSwitches = useRef(new Set<'mealReminders' | 'waterReminders' | 'weightReminders'>());
  const { data: history } = useGetNotificationsQuery();
  const [sendTest, { isLoading: sending }] = useSendTestNotificationMutation();
  const [markAllRead] = useMarkAllReadMutation();
  const registerPushDevice = usePushDeviceRegistration();
  const [registering, setRegistering] = useState(false);

  async function enablePush() {
    if (registering) return;
    setRegistering(true);
    try {
      await registerPushDevice({ requestPermission: true });
      Alert.alert('Notifications enabled', 'This device is registered for Macro reminders.');
    } catch (error) {
      const message = error instanceof PushRegistrationError
        ? error.message
        : 'An unexpected error occurred. Check your connection and try again.';
      console.error('[push-registration] manual device registration failed', error);
      Alert.alert('Could not enable notifications', message);
    } finally {
      setRegistering(false);
    }
  }

  async function saveSwitch(
    key: 'mealReminders' | 'waterReminders' | 'weightReminders',
    label: string,
    save: () => Promise<NotificationPreferences>,
  ) {
    if (pendingSwitches.current.has(key)) return;
    pendingSwitches.current.add(key);
    try {
      await save();
    } catch (error) {
      console.error('[reminders] Failed to save ' + label, error);
      Alert.alert('Reminder setting not saved', 'Could not update ' + label.toLowerCase() + '. Your previous setting has been restored. Please try again.');
    } finally {
      pendingSwitches.current.delete(key);
    }
  }

  function set(patch: Partial<NotificationPreferences>) {
    void update(patch).unwrap().catch((error) => {
      console.error('[reminders] Failed to save reminder times', error);
      Alert.alert('Reminder time not saved', 'Could not save that reminder time. Please try again.');
    });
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
          <Switch
            value={prefs?.mealReminders ?? false}
            disabled={!prefs || prefsLoading}
            onValueChange={(value) => void saveSwitch('mealReminders', 'Meal reminders', () => updateMeal({ mealReminders: value }).unwrap())}
            trackColor={{ false: COLORS.textMuted, true: COLORS.primary }}
            thumbColor={COLORS.surface}
            ios_backgroundColor={COLORS.textMuted}
            accessibilityLabel="Meal reminders"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Water reminders</Text>
          <Switch
            value={prefs?.waterReminders ?? false}
            disabled={!prefs || prefsLoading}
            onValueChange={(value) => void saveSwitch('waterReminders', 'Water reminders', () => updateWater({ waterReminders: value }).unwrap())}
            trackColor={{ false: COLORS.textMuted, true: COLORS.primary }}
            thumbColor={COLORS.surface}
            ios_backgroundColor={COLORS.textMuted}
            accessibilityLabel="Water reminders"
          />
        </View>
        <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
          <Text style={styles.toggleLabel}>Weight reminders</Text>
          <Switch
            value={prefs?.weightReminders ?? false}
            disabled={!prefs || prefsLoading}
            onValueChange={(value) => void saveSwitch('weightReminders', 'Weight reminders', () => updateWeight({ weightReminders: value }).unwrap())}
            trackColor={{ false: COLORS.textMuted, true: COLORS.primary }}
            thumbColor={COLORS.surface}
            ios_backgroundColor={COLORS.textMuted}
            accessibilityLabel="Weight reminders"
          />
        </View>
        {prefsLoading && <Text style={styles.preferenceStatus}>Loading saved reminder settings…</Text>}
        {prefsError && (
          <View style={styles.preferenceError}>
            <Text style={styles.preferenceStatus}>Could not load your saved reminder settings.</Text>
            <Pressable onPress={() => void refetchPrefs()}><Text style={styles.retry}>Try again</Text></Pressable>
          </View>
        )}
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

      <Pressable style={[styles.testBtn, registering && { opacity: 0.6 }]} disabled={registering} onPress={() => void enablePush()}>
        <Ionicons name="notifications-outline" size={18} color={COLORS.onPrimary} />
        <Text style={styles.testText}>{registering ? 'Enabling notifications…' : 'Enable notifications on this device'}</Text>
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
  // Controlled input seeded from the saved value. A ref tracks the last value we
  // received from the server so that when preferences finish loading (or change
  // elsewhere) the field updates, instead of being stuck on the initial default.
  const [text, setText] = useState(value);
  const lastServerValue = useRef(value);
  useEffect(() => {
    if (value !== lastServerValue.current) {
      lastServerValue.current = value;
      setText(value);
    }
  }, [value]);
  return (
    <View style={[styles.timeRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <TextInput
        style={styles.timeInput}
        value={text}
        onChangeText={setText}
        onEndEditing={(e) => onChange(e.nativeEvent.text)}
        placeholder="HH:MM"
        keyboardType="numbers-and-punctuation"
        maxLength={5}
      />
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
  preferenceError: { paddingVertical: 10 },
  preferenceStatus: { color: COLORS.textSecondary, fontSize: 13 },
  retry: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginTop: 5 },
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
