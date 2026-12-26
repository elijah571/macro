import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { COLORS, RADIUS, SHADOWS, SPACING, TYPOGRAPHY } from '../../constants/theme';
import { useDiary } from '../context/DiaryContext';
import { ErrorState, LoadingState } from '../components/ScreenStates';

export default function DiaryScreen() {
  const { todayEntries, totalCalories, removeMeal, dailyGoal, diaryLoading, diaryError, refetchDiary } = useDiary();
  const router = useRouter();

  if (diaryLoading) return <LoadingState label="Loading your diary…" />;
  if (diaryError) return <ErrorState label="Could not load your diary." onRetry={refetchDiary} />;

  const remainingCalories = Math.max(dailyGoal - totalCalories, 0);

  function formatDate(date?: string) {
    if (!date) return 'Previously added';
    return new Date(date).toLocaleString();
  }

  function handleDelete(entryId: string, mealName: string) {
    Alert.alert('Delete Meal', `Are you sure you want to delete "${mealName}" from your diary?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => { void removeMeal(entryId); },
      },
    ]);
  }

  function handleEdit(entryId: string) {
    router.push({
      pathname: '/edit-meal',
      params: { entryId: String(entryId) },
    });
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.heading}>My Food Diary</Text>
      <Text style={styles.subtitle}>Keep track of the meals you eat.</Text>

      <Pressable style={styles.historyButton} onPress={() => router.push('/history')}>
        <Ionicons name="time-outline" size={20} color={COLORS.primary} />
        <Text style={styles.historyButtonText}>View Meal History</Text>
        <Ionicons name="chevron-forward" size={20} color={COLORS.primary} />
      </Pressable>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Today&apos;s Calories</Text>
        <Text style={styles.calories}>{totalCalories.toLocaleString()} kcal</Text>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Daily goal</Text>
          <Text style={styles.summaryValue}>{dailyGoal} kcal</Text>
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Remaining</Text>
          <Text style={styles.summaryValue}>{remainingCalories} kcal</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Recorded Meals</Text>

      {todayEntries.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="restaurant-outline" size={55} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>Your diary is empty</Text>
          <Text style={styles.emptyText}>Explore meals and add your first meal.</Text>
        </View>
      ) : (
        todayEntries.map((entry) => (
          <View key={entry.entryId} style={styles.mealCard}>
            <Text style={styles.mealName}>{entry.meal.name}</Text>
            <Text style={styles.category}>{entry.meal.category}</Text>
            <Text style={styles.date}>{formatDate(entry.addedAt)}</Text>

            <Text style={styles.mealCalories}>{entry.meal.calories.toLocaleString()} kcal</Text>

            <View style={styles.macrosContainer}>
              <View style={styles.macroItem}>
                <Text style={styles.macroValue}>{Math.round(entry.meal.protein)}g</Text>
                <Text style={styles.macroLabel}>Protein</Text>
              </View>

              <View style={styles.macroItem}>
                <Text style={styles.macroValue}>{Math.round(entry.meal.carbs)}g</Text>
                <Text style={styles.macroLabel}>Carbs</Text>
              </View>

              <View style={styles.macroItem}>
                <Text style={styles.macroValue}>{Math.round(entry.meal.fat)}g</Text>
                <Text style={styles.macroLabel}>Fat</Text>
              </View>
            </View>

            <View style={styles.actionButtons}>
              <Pressable style={styles.editButton} onPress={() => handleEdit(entry.entryId)}>
                <Ionicons name="create-outline" size={17} color={COLORS.primary} />
                <Text style={styles.editButtonText}>Edit</Text>
              </Pressable>

              <Pressable
                style={styles.removeButton}
                onPress={() => handleDelete(entry.entryId, entry.meal.name)}
              >
                <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.xl,
    paddingBottom: SPACING.xxxl,
  },
  heading: {
    fontSize: TYPOGRAPHY.title,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: TYPOGRAPHY.body,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xl,
  },
  historyButton: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.xl,
    ...SHADOWS.card,
  },
  historyButtonText: {
    flex: 1,
    fontSize: TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.primary,
  },
  summaryCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  summaryTitle: {
    color: COLORS.white,
    fontSize: TYPOGRAPHY.subtitle,
  },
  calories: {
    color: COLORS.white,
    fontSize: TYPOGRAPHY.display,
    fontWeight: 'bold',
    marginVertical: SPACING.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
  },
  summaryLabel: {
    color: COLORS.primaryLight,
    fontSize: TYPOGRAPHY.body,
  },
  summaryValue: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.heading,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.xxxl,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.subtitle,
    fontWeight: 'bold',
    marginTop: SPACING.md,
    color: COLORS.text,
  },
  emptyText: {
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  mealCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  mealName: {
    fontSize: TYPOGRAPHY.subtitle,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  category: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.caption,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  date: {
    color: COLORS.textMuted,
    fontSize: TYPOGRAPHY.small,
    marginTop: SPACING.xs,
  },
  mealCalories: {
    fontSize: TYPOGRAPHY.subtitle,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: SPACING.md,
  },
  macrosContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  macroItem: {
    alignItems: 'center',
    flex: 1,
  },
  macroValue: {
    fontSize: TYPOGRAPHY.body,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  macroLabel: {
    fontSize: TYPOGRAPHY.small,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.lg,
  },
  editButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryLight,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    gap: SPACING.xs,
  },
  editButtonText: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.caption,
    fontWeight: '600',
  },
  removeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.dangerLight,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    gap: SPACING.xs,
  },
  deleteButtonText: {
    color: COLORS.danger,
    fontSize: TYPOGRAPHY.caption,
    fontWeight: '600',
  },
});
