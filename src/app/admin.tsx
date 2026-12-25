import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import {
  useAdminStatsQuery,
  useAdminUsersQuery,
  useAdminSuspendMutation,
  useAdminReactivateMutation,
} from '../services/api';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function AdminScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useAdminStatsQuery();
  const { data: users, isFetching: usersFetching } = useAdminUsersQuery(search ? { search } : undefined);
  const [suspend, { isLoading: suspending }] = useAdminSuspendMutation();
  const [reactivate, { isLoading: reactivating }] = useAdminReactivateMutation();
  const busy = suspending || reactivating;

  async function changeStatus(id: string, action: 'suspend' | 'reactivate') {
    if (busy) return; // ignore double taps while a status change is in flight
    try {
      if (action === 'suspend') await suspend(id).unwrap();
      else await reactivate(id).unwrap();
    } catch {
      Alert.alert('Could not update account', 'The user status was not changed. Please try again.');
    }
  }

  if (statsLoading && !stats) return <LoadingState label="Loading admin dashboard…" />;
  if (statsError && !stats) return <ErrorState label="Could not load the admin dashboard." onRetry={() => void refetchStats()} />;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Admin</Text>
      </View>

      {stats && (
        <View style={styles.statsGrid}>
          <Stat label="Users" value={stats.users.total} />
          <Stat label="Verified" value={stats.users.verified} />
          <Stat label="Suspended" value={stats.users.suspended} />
          <Stat label="Admins" value={stats.users.admins} />
          <Stat label="Custom meals" value={stats.meals.custom} />
          <Stat label="Diary entries" value={stats.diary.totalEntries} />
          <Stat label="Active today" value={stats.activity.activeUsersToday} />
          <Stat label="Active / week" value={stats.activity.activeUsersThisWeek} />
        </View>
      )}

      <Text style={styles.sectionTitle}>Users</Text>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={COLORS.iconMuted} />
        <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search by name or email" autoCapitalize="none" />
      </View>

      {usersFetching && !users ? (
        <Text style={styles.userEmail}>Loading users…</Text>
      ) : users && users.items.length === 0 ? (
        <Text style={styles.userEmail}>No users match “{search}”.</Text>
      ) : null}
      {users?.items.map((u) => (
        <View key={u.id} style={styles.userRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{u.name} {u.role === 'admin' ? '· admin' : ''}</Text>
            <Text style={styles.userEmail}>{u.email}</Text>
            <Text style={[styles.userStatus, u.status !== 'active' && { color: COLORS.danger }]}>{u.status}</Text>
          </View>
          {u.status === 'suspended' ? (
            <Pressable style={[styles.reactivateBtn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => void changeStatus(u.id, 'reactivate')}>
              <Text style={styles.reactivateText}>Reactivate</Text>
            </Pressable>
          ) : (
            <Pressable style={[styles.suspendBtn, busy && { opacity: 0.5 }]} disabled={busy} onPress={() => void changeStatus(u.id, 'suspend')}>
              <Text style={styles.suspendText}>Suspend</Text>
            </Pressable>
          )}
        </View>
      ))}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { backgroundColor: COLORS.surface, width: '47%', padding: 16, borderRadius: 14 },
  statValue: { fontSize: 22, fontWeight: 'bold', color: COLORS.textStrong },
  statLabel: { fontSize: 12, color: COLORS.textTertiary, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 12 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.searchBorder, marginBottom: 14 },
  searchInput: { flex: 1, paddingVertical: 12, color: COLORS.searchText },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, padding: 14, borderRadius: 12, marginBottom: 10 },
  userName: { fontSize: 15, fontWeight: '700', color: COLORS.textStrong },
  userEmail: { fontSize: 12, color: COLORS.textTertiary, marginTop: 2 },
  userStatus: { fontSize: 11, color: COLORS.success, marginTop: 4, textTransform: 'capitalize' },
  suspendBtn: { backgroundColor: COLORS.dangerLight, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  suspendText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  reactivateBtn: { backgroundColor: COLORS.surfaceSoft, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  reactivateText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
});
