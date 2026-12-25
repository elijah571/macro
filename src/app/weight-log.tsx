import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import {
  useGetWeightsQuery,
  useGetWeightStatsQuery,
  useAddWeightMutation,
  useDeleteWeightMutation,
} from '../services/api';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function WeightLogScreen() {
  const router = useRouter();
  const { data: weights, isLoading: weightsLoading, isError: weightsError, refetch: refetchWeights } = useGetWeightsQuery();
  const { data: stats } = useGetWeightStatsQuery();
  const [addWeight, { isLoading }] = useAddWeightMutation();
  const [deleteWeight] = useDeleteWeightMutation();
  const [value, setValue] = useState('');

  if (weightsLoading && !weights) return <LoadingState label="Loading your weight log…" />;
  if (weightsError && !weights) return <ErrorState label="Could not load your weight log." onRetry={() => void refetchWeights()} />;

  async function onAdd() {
    const kg = Number(value);
    if (!kg || kg < 1 || kg > 500) {
      Alert.alert('Invalid weight', 'Enter a weight between 1 and 500 kg.');
      return;
    }
    try {
      await addWeight({ weightKg: kg }).unwrap();
      setValue('');
    } catch {
      Alert.alert('Error', 'Could not save your weight.');
    }
  }

  const items = weights?.items ?? [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Weight Tracking</Text>
      </View>

      <View style={styles.statsCard}>
        <View style={styles.statCol}>
          <Text style={styles.statValue}>{stats?.latest != null ? `${stats.latest} kg` : '—'}</Text>
          <Text style={styles.statLabel}>Latest</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={[styles.statValue, stats?.change != null && stats.change < 0 && { color: COLORS.success }]}>
            {stats?.change != null ? `${stats.change > 0 ? '+' : ''}${stats.change} kg` : '—'}
          </Text>
          <Text style={styles.statLabel}>Change</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={styles.statValue}>{stats?.bmi != null ? stats.bmi : '—'}</Text>
          <Text style={styles.statLabel}>BMI{stats?.bmiCategory ? ` · ${stats.bmiCategory}` : ''}</Text>
        </View>
      </View>

      {stats && (stats.average7d != null || stats.average30d != null) && (
        <View style={styles.avgCard}>
          <Text style={styles.avgText}>7-day avg: {stats.average7d ?? '—'} kg</Text>
          <Text style={styles.avgText}>30-day avg: {stats.average30d ?? '—'} kg</Text>
        </View>
      )}

      <View style={styles.addRow}>
        <TextInput style={styles.input} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder="Weight in kg" />
        <Pressable style={[styles.addBtn, isLoading && { opacity: 0.6 }]} disabled={isLoading} onPress={() => void onAdd()}>
          <Ionicons name="add" size={22} color={COLORS.onPrimary} />
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>History</Text>
      {items.length === 0 && <Text style={styles.empty}>No entries yet. Add your first weight above.</Text>}
      {items.map((w) => (
        <View key={w.id} style={styles.entry}>
          <View>
            <Text style={styles.entryWeight}>{w.weightKg} kg</Text>
            <Text style={styles.entryDate}>{new Date(w.measuredAt).toLocaleDateString()}</Text>
          </View>
          <Pressable
            onPress={() =>
              Alert.alert('Delete entry', 'Remove this weight record?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => void deleteWeight(w.id) },
              ])
            }
          >
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
          </Pressable>
        </View>
      ))}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  statsCard: { flexDirection: 'row', backgroundColor: COLORS.textStrong, borderRadius: 18, padding: 20, justifyContent: 'space-between' },
  statCol: { alignItems: 'center', flex: 1 },
  statValue: { color: COLORS.onPrimary, fontSize: 20, fontWeight: 'bold' },
  statLabel: { color: COLORS.onPrimaryTrack, fontSize: 11, marginTop: 6 },
  avgCard: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: COLORS.surfaceSoft, padding: 14, borderRadius: 12, marginTop: 12 },
  avgText: { color: COLORS.noteText, fontSize: 13, fontWeight: '600' },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 20 },
  input: { flex: 1, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 12, padding: 14, color: COLORS.textStrong },
  addBtn: { backgroundColor: COLORS.primary, width: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 28, marginBottom: 12 },
  empty: { color: COLORS.textTertiary, fontSize: 14 },
  entry: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginBottom: 10 },
  entryWeight: { fontSize: 16, fontWeight: '700', color: COLORS.textStrong },
  entryDate: { fontSize: 12, color: COLORS.textTertiary, marginTop: 3 },
});
