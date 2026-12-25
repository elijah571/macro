import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MealCard from '../components/MealCard';
import { useDiary } from '../context/DiaryContext';

import { useGetMealsQuery, useMeQuery } from '../services/api';
import { COLORS } from '../../constants/theme';
import { ErrorState, LoadingState } from '../components/ScreenStates';

function greetingForNow(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning,';
  if (hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

export default function HomeScreen() {
  const { todayEntries, totalCalories, dailyGoal, diaryLoading, diaryError, refetchDiary } = useDiary();
  const router = useRouter();
  const { data: meals = [] } = useGetMealsQuery();
  const { data: account } = useMeQuery();

  if (diaryLoading) return <LoadingState label="Loading your day…" />;
  if (diaryError) return <ErrorState label="Could not load your dashboard." onRetry={refetchDiary} />;

  // Calculate remaining calories.
  const remainingCalories = Math.max(dailyGoal - totalCalories, 0);

  // Calculate daily calorie progress.
  const progress = dailyGoal > 0 ? Math.min((totalCalories / dailyGoal) * 100, 100) : 0;

  // Calculate nutrition totals from diary entries (rounded for display).
  const totalProtein = Math.round(todayEntries.reduce((total, entry) => total + entry.meal.protein, 0));

  const totalCarbs = Math.round(todayEntries.reduce((total, entry) => total + entry.meal.carbs, 0));

  const totalFat = Math.round(todayEntries.reduce((total, entry) => total + entry.meal.fat, 0));

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* HEADER */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{greetingForNow()}</Text>

          <Text style={styles.username}>{account?.user.name ? `${account.user.name} 👋` : 'Welcome back 👋'}</Text>
        </View>

        <Pressable style={styles.profile} onPress={() => router.push('/profile')}>
          <Ionicons name="person-outline" size={24} color={COLORS.textStrong} />
        </Pressable>
      </View>

      {/* CALORIE CARD */}
      <View style={styles.calorieCard}>
        <Text style={styles.sectionLabel}>DAILY CALORIES</Text>

        <View style={styles.calorieContent}>
          <View>
            <Text style={styles.calorieNumber}>{totalCalories.toLocaleString()}</Text>

            <Text style={styles.calorieSubtitle}>of {dailyGoal.toLocaleString()} kcal</Text>

            <Text style={styles.remaining}>
              {remainingCalories.toLocaleString()} kcal remaining
            </Text>
          </View>

          {/* CALORIE PROGRESS CIRCLE */}
          <View style={styles.calorieCircle}>
            <Text style={styles.circleNumber}>{Math.round(progress)}%</Text>

            <Text style={styles.circleLabel}>completed</Text>
          </View>
        </View>

        {/* DYNAMIC PROGRESS BAR */}
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
      </View>

      {/* NUTRITION OVERVIEW */}

      <Text style={styles.sectionTitle}>Nutrition overview</Text>
      <Pressable style={styles.nutritionButton} onPress={() => router.push('/nutrition')}>
        <Text style={styles.nutritionButtonText}>View Nutrition Details</Text>

        <Ionicons name="arrow-forward" size={18} color={COLORS.primary} />
      </Pressable>

      <Pressable style={styles.waterButton} onPress={() => router.push('/water')}>
        <Ionicons name="water-outline" size={23} color={COLORS.primary} />

        <Text style={styles.waterButtonText}>Track Water Intake</Text>

        <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
      </Pressable>

      <View style={styles.statsContainer}>
        {/* PROTEIN */}
        <View style={styles.statCard}>
          <Ionicons name="fitness-outline" size={23} color={COLORS.goldIcon} />

          <Text style={styles.statNumber}>{totalProtein}g</Text>

          <Text style={styles.statLabel}>Protein</Text>
        </View>

        {/* CARBS */}
        <View style={styles.statCard}>
          <Ionicons name="leaf-outline" size={23} color={COLORS.primary} />

          <Text style={styles.statNumber}>{totalCarbs}g</Text>

          <Text style={styles.statLabel}>Carbs</Text>
        </View>

        {/* FAT */}
        <View style={styles.statCard}>
          <Ionicons name="water-outline" size={23} color={COLORS.blue} />

          <Text style={styles.statNumber}>{totalFat}g</Text>

          <Text style={styles.statLabel}>Fat</Text>
        </View>
      </View>

      {/* RECOMMENDED MEALS */}
      <View style={styles.mealHeader}>
        <Text style={styles.sectionTitle}>Recommended meals</Text>

        <Text style={styles.seeAll}>{meals.length} meals</Text>
      </View>

      {/* DYNAMIC MEAL LIST */}
      {meals.map((meal) => (
        <MealCard key={meal.id} meal={meal} />
      ))}

      <View style={styles.bottomSpacing} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.pageBackground,
    paddingHorizontal: 20,
  },

  header: {
    marginTop: 55,
    marginBottom: 25,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  greeting: {
    fontSize: 14,
    color: COLORS.textTertiary,
  },

  username: {
    fontSize: 23,
    fontWeight: 'bold',
    color: COLORS.textStrong,
    marginTop: 5,
  },

  profile: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.avatar,
    justifyContent: 'center',
    alignItems: 'center',
  },

  calorieCard: {
    backgroundColor: COLORS.textStrong,
    padding: 23,
    borderRadius: 22,
  },

  sectionLabel: {
    color: COLORS.onPrimaryTrack,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  calorieContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 25,
  },

  calorieNumber: {
    fontSize: 38,
    fontWeight: 'bold',
    color: COLORS.onPrimary,
  },

  calorieSubtitle: {
    fontSize: 14,
    color: COLORS.onPrimaryTrack,
    marginTop: 3,
  },

  remaining: {
    color: COLORS.gold,
    fontSize: 13,
    marginTop: 14,
  },

  calorieCircle: {
    width: 85,
    height: 85,
    borderRadius: 43,
    borderWidth: 7,
    borderColor: COLORS.gold,
    justifyContent: 'center',
    alignItems: 'center',
  },

  circleNumber: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.onPrimary,
  },

  circleLabel: {
    fontSize: 10,
    color: COLORS.onPrimaryTrack,
  },

  progressBackground: {
    height: 8,
    backgroundColor: COLORS.primaryTrack,
    borderRadius: 10,
    overflow: 'hidden',
  },

  progressFill: {
    height: 8,
    backgroundColor: COLORS.gold,
    borderRadius: 10,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.textStrong,
    marginTop: 28,
    marginBottom: 16,
  },

  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  statCard: {
    backgroundColor: COLORS.surface,
    width: '31%',
    paddingVertical: 18,
    borderRadius: 15,
    alignItems: 'center',
  },

  statNumber: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.textStrong,
    marginTop: 10,
  },

  statLabel: {
    fontSize: 12,
    color: COLORS.textTertiary,
    marginTop: 4,
  },

  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  seeAll: {
    color: COLORS.primary,
    fontWeight: 'bold',
    marginTop: 10,
  },

  bottomSpacing: {
    height: 30,
  },
  nutritionButton: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
  },

  nutritionButtonText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: 'bold',
  },
  waterButton: {
    backgroundColor: COLORS.surface,
    padding: 17,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 15,
  },

  waterButtonText: {
    flex: 1,
    color: COLORS.primary,
    fontWeight: 'bold',
    fontSize: 14,
  },
});
