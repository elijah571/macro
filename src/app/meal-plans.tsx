import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useGetMealPlansQuery, useCreateMealPlanMutation, useDeleteMealPlanMutation } from '../services/api';
import { ErrorState, LoadingState } from '../components/ScreenStates';

function todayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

export default function MealPlansScreen() {
  const router = useRouter();
  const { data: plans = [], isLoading: plansLoading, isError: plansError, refetch: refetchPlans } = useGetMealPlansQuery();
  const [createPlan, { isLoading }] = useCreateMealPlanMutation();
  const [deletePlan] = useDeleteMealPlanMutation();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(todayISO());

  if (plansLoading && plans.length === 0) return <LoadingState label="Loading your meal plans…" />;
  if (plansError && plans.length === 0) return <ErrorState label="Could not load your meal plans." onRetry={() => void refetchPlans()} />;

  async function onCreate() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Give your plan a name.');
      return;
    }
    if (!isValidDate(startDate)) {
      Alert.alert('Invalid date', 'Enter a real date in YYYY-MM-DD format.');
      return;
    }
    try {
      await createPlan({ name: name.trim(), startDate }).unwrap();
      setCreating(false);
      setName('');
    } catch {
      Alert.alert('Error', 'Could not create plan.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Meal Plans</Text>
        <Pressable onPress={() => setCreating((c) => !c)} style={styles.addIcon}>
          <Ionicons name={creating ? 'close' : 'add'} size={22} color={COLORS.onPrimary} />
        </Pressable>
      </View>

      {creating && (
        <View style={styles.form}>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Plan name (e.g. This Week)" />
          <TextInput style={styles.input} value={startDate} onChangeText={setStartDate} placeholder="Start date YYYY-MM-DD" autoCapitalize="none" />
          <Pressable style={[styles.save, isLoading && { opacity: 0.6 }]} disabled={isLoading} onPress={() => void onCreate()}>
            <Text style={styles.saveText}>{isLoading ? 'Creating…' : 'Create plan'}</Text>
          </Pressable>
        </View>
      )}

      {plans.length === 0 && !creating && <Text style={styles.empty}>No meal plans yet. Tap + to create one.</Text>}
      {plans.map((plan) => {
        const totalCals = plan.plannedCaloriesPerDay.reduce((s, d) => s + d.calories, 0);
        return (
          <Pressable key={plan.id} style={styles.card} onPress={() => router.push(`/meal-plan/${plan.id}` as never)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{plan.name}</Text>
              <Text style={styles.cardSub}>From {plan.startDate} · {plan.entries.length} items · {totalCals} kcal planned</Text>
            </View>
            <Pressable
              onPress={() =>
                Alert.alert('Delete plan', `Delete "${plan.name}"?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => void deletePlan(plan.id) },
                ])
              }
            >
              <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
            </Pressable>
          </Pressable>
        );
      })}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { flex: 1, fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  addIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  form: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16 },
  input: { backgroundColor: COLORS.pageBackground, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 10, padding: 12, color: COLORS.textStrong, marginBottom: 10 },
  save: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 12, alignItems: 'center' },
  saveText: { color: COLORS.onPrimary, fontWeight: '700' },
  empty: { color: COLORS.textTertiary, fontSize: 14, marginTop: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textStrong },
  cardSub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 4 },
});
