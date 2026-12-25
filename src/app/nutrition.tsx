import { ScrollView, StyleSheet, Text, View, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import NutritionCard from '../components/NutritionCard';
import { useDiary } from '../context/DiaryContext';
import { COLORS } from '../../constants/theme';
import { useGetTargetsQuery, useRecalcTargetsMutation, useGetBmiQuery } from '../services/api';
import { LoadingState } from '../components/ScreenStates';

export default function NutritionScreen() {
  const router = useRouter();
  const { todayEntries, totalCalories, dailyGoal, diaryLoading } = useDiary();
  const { data: targetData, error: targetError, isLoading: targetsLoading } = useGetTargetsQuery();
  const { data: bmiData } = useGetBmiQuery();
  const [recalc, { isLoading: recalculating }] = useRecalcTargetsMutation();

  // On first load, wait for the diary + targets rather than showing placeholders.
  if (diaryLoading || (targetsLoading && !targetData && !targetError)) {
    return <LoadingState label="Loading your nutrition…" />;
  }

  const nutrition = todayEntries.reduce(
    (total, entry) => ({
      protein: total.protein + entry.meal.protein,
      carbs: total.carbs + entry.meal.carbs,
      fat: total.fat + entry.meal.fat,
    }),
    { protein: 0, carbs: 0, fat: 0 },
  );

  const t = targetData?.targets;
  // Fall back to sensible defaults until the profile is complete enough to compute.
  const targets = {
    protein: t?.macros.proteinG ?? 150,
    carbs: t?.macros.carbsG ?? 250,
    fat: t?.macros.fatG ?? 70,
  };
  const incompleteProfile = Boolean(targetError);
  const caloriePercentage = dailyGoal > 0 ? Math.min((totalCalories / dailyGoal) * 100, 100) : 0;

  async function onRecalc() {
    try {
      await recalc().unwrap();
      Alert.alert('Updated', 'Your calorie and macro goals were recalculated from your profile.');
    } catch {
      Alert.alert('Complete your profile', 'Add height, weight, age, gender, activity and goal first.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={25} color={COLORS.text} />
        </Pressable>
        <Text style={styles.heading}>Nutrition Details</Text>
      </View>

      <Text style={styles.subtitle}>Understand your daily nutrition intake.</Text>

      <View style={styles.calorieCard}>
        <Text style={styles.calorieLabel}>Calories consumed</Text>
        <Text style={styles.calorieAmount}>{totalCalories} kcal</Text>
        <Text style={styles.calorieGoal}>Daily goal: {dailyGoal} kcal</Text>
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${caloriePercentage}%` }]} />
        </View>
        <Text style={styles.progressText}>{Math.round(caloriePercentage)}% of daily goal</Text>
      </View>

      {t && (
        <View style={styles.energyRow}>
          <View style={styles.energyCard}><Text style={styles.energyValue}>{t.bmr}</Text><Text style={styles.energyLabel}>BMR</Text></View>
          <View style={styles.energyCard}><Text style={styles.energyValue}>{t.tdee}</Text><Text style={styles.energyLabel}>TDEE</Text></View>
          <View style={styles.energyCard}><Text style={styles.energyValue}>{t.calories}</Text><Text style={styles.energyLabel}>Target</Text></View>
          {bmiData && <View style={styles.energyCard}><Text style={styles.energyValue}>{bmiData.bmi}</Text><Text style={styles.energyLabel}>BMI</Text></View>}
        </View>
      )}

      <Text style={styles.sectionTitle}>Macronutrients</Text>
      <NutritionCard title="Protein" amount={Math.round(nutrition.protein)} unit="g" color={COLORS.primary} percentage={(nutrition.protein / targets.protein) * 100} />
      <NutritionCard title="Carbohydrates" amount={Math.round(nutrition.carbs)} unit="g" color={COLORS.warning} percentage={(nutrition.carbs / targets.carbs) * 100} />
      <NutritionCard title="Fat" amount={Math.round(nutrition.fat)} unit="g" color={COLORS.blueAlt} percentage={(nutrition.fat / targets.fat) * 100} />

      <Pressable style={[styles.recalcBtn, recalculating && { opacity: 0.6 }]} disabled={recalculating} onPress={() => void onRecalc()}>
        <Ionicons name="calculator-outline" size={18} color={COLORS.onPrimary} />
        <Text style={styles.recalcText}>{recalculating ? 'Calculating…' : 'Recalculate from profile'}</Text>
      </Pressable>

      {incompleteProfile ? (
        <Pressable style={styles.linkCard} onPress={() => router.push('/edit-profile')}>
          <Ionicons name="information-circle-outline" size={22} color={COLORS.primary} />
          <Text style={styles.noteText}>Complete your profile (height, weight, age, gender, activity, goal) to get personalized targets.</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.primary} />
        </Pressable>
      ) : (
        <View style={styles.noteCard}>
          <Ionicons name="information-circle-outline" size={22} color={COLORS.primary} />
          <Text style={styles.noteText}>Targets are estimates based on recognized formulas (Mifflin-St Jeor), not personalized medical advice.</Text>
        </View>
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  subtitle: { color: COLORS.textSecondary, fontSize: 14, marginTop: 10, marginBottom: 25 },
  calorieCard: { backgroundColor: COLORS.primary, padding: 22, borderRadius: 18, marginBottom: 18 },
  calorieLabel: { color: COLORS.onPrimaryMuted, fontSize: 14 },
  calorieAmount: { color: COLORS.onPrimary, fontSize: 34, fontWeight: 'bold', marginVertical: 10 },
  calorieGoal: { color: COLORS.onPrimaryMuted, fontSize: 13, marginBottom: 18 },
  progressBackground: { height: 9, backgroundColor: COLORS.primaryOverlayStrong, borderRadius: 10, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.onPrimary, borderRadius: 10 },
  progressText: { color: COLORS.onPrimary, fontSize: 12, marginTop: 9 },
  energyRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  energyCard: { flex: 1, backgroundColor: COLORS.surface, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  energyValue: { fontSize: 17, fontWeight: 'bold', color: COLORS.textStrong },
  energyLabel: { fontSize: 11, color: COLORS.textTertiary, marginTop: 4 },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.text, marginBottom: 15 },
  recalcBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.primary, padding: 15, borderRadius: 12, marginTop: 18 },
  recalcText: { color: COLORS.onPrimary, fontWeight: '700' },
  noteCard: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: COLORS.surfaceSoft, padding: 15, borderRadius: 12, gap: 10, marginTop: 16 },
  linkCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surfaceSoft, padding: 15, borderRadius: 12, gap: 10, marginTop: 16 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 19, color: COLORS.noteText },
});
