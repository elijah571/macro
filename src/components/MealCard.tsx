import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import type { Meal } from '../data/meals';
import { COLORS, RADIUS } from '../../constants/theme';

interface MealCardProps {
  meal: Meal;
}

export default function MealCard({ meal }: MealCardProps) {
  const router = useRouter();

  function openMealDetails() {
    router.push({
      pathname: '/meal/[id]',
      params: {
        id: String(meal.id),
      },
    });
  }

  return (
    <Pressable style={styles.card} onPress={openMealDetails}>
      <Image source={{ uri: meal.image }} style={styles.image} />

      <View style={styles.content}>
        <Text style={styles.name}>{meal.name}</Text>

        <Text style={styles.description}>{meal.description}</Text>

        <View style={styles.nutrition}>
          <View style={styles.calories}>
            <Ionicons name="flame-outline" size={17} color={COLORS.primary} />

            <Text style={styles.calorieText}>{meal.calories} kcal</Text>
          </View>

          <View style={styles.addButton}>
            <Ionicons name="arrow-forward" size={20} color={COLORS.onPrimary} />
          </View>
        </View>

        <View style={styles.macros}>
          <Text style={styles.macroText}>Protein: {meal.protein}g</Text>

          <Text style={styles.macroText}>Carbs: {meal.carbs}g</Text>

          <Text style={styles.macroText}>Fat: {meal.fat}g</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    marginBottom: 18,
  },

  image: {
    width: '100%',
    height: 180,
  },

  content: {
    padding: 16,
  },

  name: {
    fontSize: 17,
    fontWeight: 'bold',
    color: COLORS.textStrong,
  },

  description: {
    fontSize: 13,
    color: COLORS.textTertiary,
    marginTop: 5,
  },

  nutrition: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 15,
  },

  calories: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  calorieText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  addButton: {
    backgroundColor: COLORS.primary,
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },

  macros: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },

  macroText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
});
