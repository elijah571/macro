import { useMemo } from 'react';

import { Alert, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useDiary } from '../context/DiaryContext';
import { COLORS } from '../../constants/theme';

export default function HistoryScreen() {
  const router = useRouter();

  const { entries, removeMeal } = useDiary();

  const groupedEntries = useMemo(() => {
    return entries.reduce<Record<string, typeof entries>>((groups, entry) => {
      let dateLabel = 'Date not recorded';

      if (entry.addedAt) {
        const date = new Date(entry.addedAt);

        if (!Number.isNaN(date.getTime())) {
          dateLabel = date.toDateString();
        }
      }

      if (!groups[dateLabel]) {
        groups[dateLabel] = [];
      }

      groups[dateLabel].push(entry);

      return groups;
    }, {});
  }, [entries]);

  const historyDates = Object.keys(groupedEntries).sort((a, b) => {
    if (a === 'Date not recorded') return 1;
    if (b === 'Date not recorded') return -1;

    return new Date(b).getTime() - new Date(a).getTime();
  });

  function handleDelete(entryId: string, mealName: string) {
    Alert.alert('Delete Meal', `Are you sure you want to delete "${mealName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => removeMeal(entryId),
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={25} color={COLORS.text} />
        </Pressable>

        <Text style={styles.heading}>Meal History</Text>
      </View>

      <Text style={styles.subtitle}>Review all the meals you have recorded.</Text>

      {entries.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="calendar-outline" size={55} color={COLORS.textMuted} />

          <Text style={styles.emptyTitle}>No meal history yet</Text>

          <Text style={styles.emptyText}>Meals you add to your diary will appear here.</Text>
        </View>
      ) : (
        historyDates.map((dateLabel) => {
          const dailyMeals = groupedEntries[dateLabel];

          const dailyCalories = dailyMeals.reduce((total, entry) => total + entry.meal.calories, 0);

          return (
            <View key={dateLabel} style={styles.dateSection}>
              <View style={styles.dateHeader}>
                <Text style={styles.dateTitle}>
                  {dateLabel === 'Date not recorded'
                    ? dateLabel
                    : new Date(dateLabel).toLocaleDateString(undefined, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                </Text>

                <Text style={styles.dailyCalories}>{dailyCalories} kcal</Text>
              </View>

              {dailyMeals.map((entry) => (
                <View key={entry.entryId} style={styles.mealCard}>
                  <View style={styles.mealInformation}>
                    <Text style={styles.mealName}>{entry.meal.name}</Text>

                    <Text style={styles.category}>{entry.meal.category}</Text>

                    <Text style={styles.mealCalories}>{entry.meal.calories} kcal</Text>
                  </View>

                  <Pressable
                    style={styles.removeButton}
                    onPress={() => handleDelete(entry.entryId, entry.meal.name)}
                  >
                    <Ionicons name="trash-outline" size={21} color={COLORS.danger} />
                  </Pressable>
                </View>
              ))}
            </View>
          );
        })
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
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  heading: {
    fontSize: 27,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 10,
    marginBottom: 25,
  },
  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 35,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 15,
    color: COLORS.textBody,
  },
  emptyText: {
    color: COLORS.textTertiary,
    marginTop: 8,
    textAlign: 'center',
  },
  dateSection: {
    marginBottom: 25,
  },
  dateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.textBody,
    flex: 1,
  },
  dailyCalories: {
    color: COLORS.primary,
    fontWeight: 'bold',
    fontSize: 13,
  },
  mealCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealInformation: {
    flex: 1,
  },
  mealName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  category: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 5,
  },
  mealCalories: {
    fontSize: 14,
    fontWeight: 'bold',
    color: COLORS.textMedium,
    marginTop: 8,
  },
  removeButton: {
    padding: 10,
  },
});
