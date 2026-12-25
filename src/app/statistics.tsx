import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useGetDashboardQuery, useGetWeeklyQuery, useGetMonthlyQuery } from '../services/api';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function StatisticsScreen() {
  const router = useRouter();
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const { data: dash, isLoading, isError, refetch } = useGetDashboardQuery();
  const { data: weekly } = useGetWeeklyQuery();
  const { data: monthly } = useGetMonthlyQuery();
  const stats = range === 'weekly' ? weekly : monthly;

  if (isLoading && !dash) return <LoadingState label="Loading your statistics…" />;
  if (isError && !dash) return <ErrorState label="Could not load your statistics." onRetry={() => void refetch()} />;

  const maxCal = Math.max(1, ...(stats?.perDay.map((d) => d.calories) ?? [1]));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Statistics</Text>
      </View>

      {dash && (
        <View style={styles.dashCard}>
          <Text style={styles.dashLabel}>TODAY</Text>
          <View style={styles.dashRow}>
            <View>
              <Text style={styles.dashBig}>{dash.calories.consumed}</Text>
              <Text style={styles.dashSub}>of {dash.calories.goal} kcal · {dash.calories.remaining} left</Text>
            </View>
            <View style={styles.circle}><Text style={styles.circleText}>{dash.calories.percent}%</Text></View>
          </View>
          <View style={styles.macroRow}>
            <Text style={styles.macro}>P {dash.macros.protein}g</Text>
            <Text style={styles.macro}>C {dash.macros.carbs}g</Text>
            <Text style={styles.macro}>F {dash.macros.fat}g</Text>
            <Text style={styles.macro}>💧 {dash.water.amountMl}ml</Text>
          </View>
        </View>
      )}

      <View style={styles.toggle}>
        <Pressable style={[styles.toggleBtn, range === 'weekly' && styles.toggleActive]} onPress={() => setRange('weekly')}>
          <Text style={[styles.toggleText, range === 'weekly' && styles.toggleTextActive]}>Weekly</Text>
        </Pressable>
        <Pressable style={[styles.toggleBtn, range === 'monthly' && styles.toggleActive]} onPress={() => setRange('monthly')}>
          <Text style={[styles.toggleText, range === 'monthly' && styles.toggleTextActive]}>Monthly</Text>
        </Pressable>
      </View>

      {stats && (
        <>
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{stats.averageCalories}</Text>
              <Text style={styles.summaryLabel}>avg kcal/day</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{stats.goalAchievementPercent}%</Text>
              <Text style={styles.summaryLabel}>on target</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{stats.daysOnTarget}</Text>
              <Text style={styles.summaryLabel}>days on target</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Daily calories</Text>
          <View style={styles.chart}>
            {stats.perDay.map((d) => (
              <View key={d.date} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { height: `${Math.round((d.calories / maxCal) * 100)}%` }]} />
                </View>
                <Text style={styles.barLabel}>{d.date.slice(5)}</Text>
              </View>
            ))}
          </View>
        </>
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  dashCard: { backgroundColor: COLORS.textStrong, borderRadius: 18, padding: 20 },
  dashLabel: { color: COLORS.onPrimaryTrack, fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  dashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  dashBig: { color: COLORS.onPrimary, fontSize: 34, fontWeight: 'bold' },
  dashSub: { color: COLORS.onPrimaryTrack, fontSize: 12, marginTop: 4 },
  circle: { width: 66, height: 66, borderRadius: 33, borderWidth: 6, borderColor: COLORS.gold, alignItems: 'center', justifyContent: 'center' },
  circleText: { color: COLORS.onPrimary, fontWeight: 'bold', fontSize: 15 },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  macro: { color: COLORS.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  toggle: { flexDirection: 'row', backgroundColor: COLORS.surfaceMuted, borderRadius: 12, padding: 4, marginTop: 20 },
  toggleBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 9 },
  toggleActive: { backgroundColor: COLORS.surface },
  toggleText: { color: COLORS.textTertiary, fontWeight: '600' },
  toggleTextActive: { color: COLORS.primary },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 },
  summaryCard: { backgroundColor: COLORS.surface, width: '31%', paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  summaryValue: { fontSize: 18, fontWeight: 'bold', color: COLORS.textStrong },
  summaryLabel: { fontSize: 11, color: COLORS.textTertiary, marginTop: 5, textAlign: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 14 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 160, backgroundColor: COLORS.surface, borderRadius: 14, padding: 14 },
  barCol: { flex: 1, alignItems: 'center', height: '100%', justifyContent: 'flex-end' },
  barTrack: { flex: 1, width: 10, justifyContent: 'flex-end' },
  bar: { width: 10, backgroundColor: COLORS.primary, borderRadius: 5, minHeight: 3 },
  barLabel: { fontSize: 8, color: COLORS.textMuted, marginTop: 6 },
});
