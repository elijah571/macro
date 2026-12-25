import { useRef } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { useDiary } from '../../context/DiaryContext';
import { useGetMealQuery } from '../../services/api';
import { COLORS } from '../../../constants/theme';

export default function MealDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const router = useRouter();

  // Find the selected meal using its ID
  const {data: meal, isLoading, isError, refetch}=useGetMealQuery(id ?? '',{skip:!id});
  const { addMeal } = useDiary();
  // Guard against a double tap adding the same meal to the diary twice.
  const addedRef = useRef(false);

  // Show a spinner while loading — never flash "not found" before data arrives.
  if (isLoading || (!meal && !isError)) {
    return (
      <View style={styles.notFound}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={[styles.backText, { marginTop: 12 }]}>Loading meal…</Text>
      </View>
    );
  }

  // Handle invalid meal IDs / load failures.
  if (!meal) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>Could not load this meal.</Text>
        <Pressable onPress={() => void refetch()}>
          <Text style={styles.backText}>Try again</Text>
        </Pressable>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <ScrollView style={styles.container}>
        {/* FOOD IMAGE */}
        <View>
          <Image source={{ uri: meal.image }} style={styles.image} />

          <Pressable
            style={styles.addButton}
            onPress={() => {
              // Ignore a rapid second tap so the meal is logged only once, and
              // only leave this screen once the save actually succeeds.
              if (addedRef.current) return;
              addedRef.current = true;
              void addMeal(meal).then((ok) => {
                if (ok) router.push('/diary');
                else addedRef.current = false; // allow a retry after a failure
              });
            }}
          >
            <Ionicons name="add-circle-outline" size={22} color={COLORS.onPrimary} />

            <Text style={styles.addButtonText}>Add to my diary</Text>
          </Pressable>
        </View>

        {/* MEAL INFORMATION */}
        <View style={styles.content}>
          <Text style={styles.title}>{meal.name}</Text>

          <Text style={styles.description}>{meal.description}</Text>

          {/* NUTRITION */}
          <Text style={styles.sectionTitle}>Nutrition information</Text>

          <View style={styles.nutritionContainer}>
            <View style={styles.nutritionCard}>
              <Ionicons name="flame-outline" size={22} color={COLORS.goldIcon} />

              <Text style={styles.nutritionNumber}>{meal.calories}</Text>

              <Text style={styles.nutritionLabel}>Calories</Text>
            </View>

            <View style={styles.nutritionCard}>
              <Ionicons name="fitness-outline" size={22} color={COLORS.primary} />

              <Text style={styles.nutritionNumber}>{meal.protein}g</Text>

              <Text style={styles.nutritionLabel}>Protein</Text>
            </View>

            <View style={styles.nutritionCard}>
              <Ionicons name="leaf-outline" size={22} color={COLORS.blue} />

              <Text style={styles.nutritionNumber}>{meal.carbs}g</Text>

              <Text style={styles.nutritionLabel}>Carbs</Text>
            </View>
          </View>

          {/* FAT */}
          <View style={styles.fatCard}>
            <Text style={styles.fatLabel}>Total fat</Text>

            <Text style={styles.fatValue}>{meal.fat}g</Text>
          </View>

          {/* INGREDIENTS */}
          <Text style={styles.sectionTitle}>Ingredients</Text>

          {meal.ingredients.map((ingredient, index) => (
            <View key={index} style={styles.listItem}>
              <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />

              <Text style={styles.listText}>{ingredient}</Text>
            </View>
          ))}

          {/* INSTRUCTIONS */}
          <Text style={styles.sectionTitle}>Preparation instructions</Text>

          {meal.instructions.map((instruction, index) => (
            <View key={index} style={styles.instructionItem}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{index + 1}</Text>
              </View>

              <Text style={styles.instructionText}>{instruction}</Text>
            </View>
          ))}

          {/* DIARY BUTTON */}
          <Pressable style={styles.diaryButton} onPress={() => router.push('/diary')}>
            <Ionicons name="book-outline" size={20} color={COLORS.onPrimary} />

            <Text style={styles.diaryButtonText}>View my food diary</Text>
          </Pressable>

          <View style={{ height: 30 }} />
        </View>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.pageBackground,
  },

  image: {
    width: '100%',
    height: 300,
  },

  backButton: {
    position: 'absolute',
    top: 50,
    left: 20,
    width: 45,
    height: 45,
    borderRadius: 25,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },

  content: {
    padding: 22,
  },

  title: {
    fontSize: 27,
    fontWeight: 'bold',
    color: COLORS.textStrong,
  },

  description: {
    fontSize: 14,
    color: COLORS.textTertiary,
    lineHeight: 22,
    marginTop: 8,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.textStrong,
    marginTop: 30,
    marginBottom: 18,
  },

  nutritionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  nutritionCard: {
    width: '31%',
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    paddingVertical: 18,
    alignItems: 'center',
  },

  nutritionNumber: {
    fontSize: 19,
    fontWeight: 'bold',
    color: COLORS.textStrong,
    marginTop: 10,
  },

  nutritionLabel: {
    fontSize: 11,
    color: COLORS.textTertiary,
    marginTop: 5,
  },

  fatCard: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: 15,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  fatLabel: {
    color: COLORS.textTertiary,
    fontSize: 14,
  },

  fatValue: {
    color: COLORS.textStrong,
    fontWeight: 'bold',
    fontSize: 15,
  },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    gap: 12,
  },

  listText: {
    fontSize: 14,
    color: COLORS.textDark,
  },

  instructionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 18,
    gap: 12,
  },

  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.avatar,
    justifyContent: 'center',
    alignItems: 'center',
  },

  stepNumberText: {
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  instructionText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textMedium,
    lineHeight: 22,
  },

  diaryButton: {
    backgroundColor: COLORS.primary,
    padding: 17,
    borderRadius: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 25,
  },

  diaryButtonText: {
    color: COLORS.onPrimary,
    fontSize: 15,
    fontWeight: 'bold',
  },

  notFound: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.pageBackground,
  },

  notFoundText: {
    fontSize: 20,
    color: COLORS.textStrong,
  },

  backText: {
    color: COLORS.primary,
    marginTop: 15,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    padding: 17,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 25,
    marginBottom: 30,
  },

  addButtonText: {
    color: COLORS.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
});
