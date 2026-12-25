import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { DiaryEntry } from '../context/DiaryContext';
import type { MealCategory } from '../data/meals';
import { useCreateMealMutation, useGetDiaryQuery, useGetMealQuery, useUpdateDiaryMutation, useUpdateMealMutation } from '../services/api';
import { COLORS, SPACING } from '../../constants/theme';

const categories: MealCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

export default function EditMealScreen() {
  const router = useRouter();
  const { entryId } = useLocalSearchParams<{ entryId: string }>();
  const { data: entries = [], isLoading } = useGetDiaryQuery();
  const entry = entries.find((item) => item.entryId === entryId);

  // Don't flash "Meal Not Found" while the diary is still loading.
  if (isLoading && !entry) {
    return (
      <View style={styles.notFoundContainer}>
        <ActivityIndicator color={COLORS.primary} />
        <Text style={[styles.notFoundText, { marginTop: 12 }]}>Loading meal…</Text>
      </View>
    );
  }

  if (!entry) {
    return (
      <View style={styles.notFoundContainer}>
        <Ionicons name="alert-circle-outline" size={55} color={COLORS.textMuted} />
        <Text style={styles.notFoundTitle}>Meal Not Found</Text>
        <Text style={styles.notFoundText}>This diary entry may have been deleted.</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return <EditMealForm key={entry.entryId} entry={entry} />;
}

function EditMealForm({ entry }: { entry: DiaryEntry }) {
  const router = useRouter();
  const [createMeal] = useCreateMealMutation();
  const [updateMeal] = useUpdateMealMutation();
  const [updateDiary] = useUpdateDiaryMutation();
  // The live meal tells us whether the current user owns it (isCustom). Saving
  // must wait until this first load settles, otherwise we might copy a meal the
  // user actually owns (or vice versa). A 404 here just means the catalog meal
  // is gone, which the copy path handles.
  const { data: liveMeal, isLoading: ownershipLoading } = useGetMealQuery(entry.meal.id);
  // Once we have made a personal copy in this session, reuse it so repeated
  // saves update that copy instead of creating more meals.
  const personalCopyId = useRef<string | null>(null);
  const meal = entry.meal;

  const [name, setName] = useState(() => meal.name);
  const [description, setDescription] = useState(() => meal.description);
  const [calories, setCalories] = useState(() => String(meal.calories));
  const [protein, setProtein] = useState(() => String(meal.protein));
  const [carbs, setCarbs] = useState(() => String(meal.carbs));
  const [fat, setFat] = useState(() => String(meal.fat));
  const [category, setCategory] = useState<MealCategory>(() => meal.category);
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    // Don't decide update-vs-copy until we know who owns the meal.
    if (ownershipLoading) {
      Alert.alert('One moment', 'Still checking this meal. Please try again in a second.');
      return;
    }

    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    if (!trimmedName || !trimmedDescription) {
      Alert.alert('Missing Information', 'Please enter the meal name and description.');
      return;
    }

    if ([calories, protein, carbs, fat].some((value) => value.trim() === '')) {
      Alert.alert('Missing Nutrition Information', 'Please fill in all nutrition fields.');
      return;
    }

    const parsedCalories = Number(calories);
    const parsedProtein = Number(protein);
    const parsedCarbs = Number(carbs);
    const parsedFat = Number(fat);
    const values = [parsedCalories, parsedProtein, parsedCarbs, parsedFat];

    if (values.some((value) => !Number.isFinite(value) || value < 0)) {
      Alert.alert(
        'Invalid Nutrition Values',
        'Nutrition values must be valid non-negative numbers.'
      );
      return;
    }

    if (parsedCalories <= 0) {
      Alert.alert('Invalid Calories', 'Calories must be greater than zero.');
      return;
    }

    setIsSaving(true);

    const fields = {
      name: trimmedName,
      description: trimmedDescription,
      calories: parsedCalories,
      protein: parsedProtein,
      carbs: parsedCarbs,
      fat: parsedFat,
      category,
    };

    try {
      let mealId: string;
      if (personalCopyId.current) {
        // Already made a personal copy this session — keep updating it.
        mealId = (await updateMeal({ id: personalCopyId.current, body: fields }).unwrap()).id;
      } else if (liveMeal?.isCustom) {
        // The user owns this meal: update it in place, no new meal created.
        mealId = (await updateMeal({ id: entry.meal.id, body: fields }).unwrap()).id;
      } else {
        // Global meal: make exactly one personal copy and remember it.
        const copy = await createMeal({
          ...fields,
          image: entry.meal.image,
          ingredients: entry.meal.ingredients,
          instructions: entry.meal.instructions,
        }).unwrap();
        personalCopyId.current = copy.id;
        mealId = copy.id;
      }
      // Re-point / re-snapshot the diary entry to the saved meal.
      await updateDiary({ id: entry.entryId, mealId, eatenAt: entry.addedAt }).unwrap();
      Alert.alert('Meal Updated', 'Your meal has been successfully updated.', [
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error('Error updating meal:', error);
      setIsSaving(false);
      Alert.alert('Update Failed', 'Something went wrong while updating your meal.');
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backIcon}>
            <Ionicons name="arrow-back" size={23} color={COLORS.text} />
          </Pressable>
          <View>
            <Text style={styles.heading}>Edit Meal</Text>
            <Text style={styles.subtitle}>Update your meal information.</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Meal Information</Text>
          <Text style={styles.label}>Meal Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Enter meal name"
            placeholderTextColor={COLORS.placeholder}
          />
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe your meal"
            placeholderTextColor={COLORS.placeholder}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Meal Category</Text>
          <View style={styles.categoryContainer}>
            {categories.map((item) => (
              <Pressable
                key={item}
                style={[styles.categoryButton, category === item && styles.selectedCategory]}
                onPress={() => setCategory(item)}
              >
                <Text
                  style={[styles.categoryText, category === item && styles.selectedCategoryText]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Nutrition Information</Text>
          <Text style={styles.sectionDescription}>Enter the nutritional values for this meal.</Text>
          <Text style={styles.label}>Calories (kcal)</Text>
          <TextInput
            style={styles.input}
            value={calories}
            onChangeText={setCalories}
            keyboardType="decimal-pad"
            placeholder="e.g. 450"
            placeholderTextColor={COLORS.placeholder}
          />
          <Text style={styles.label}>Protein (g)</Text>
          <TextInput
            style={styles.input}
            value={protein}
            onChangeText={setProtein}
            keyboardType="decimal-pad"
            placeholder="e.g. 40"
            placeholderTextColor={COLORS.placeholder}
          />
          <Text style={styles.label}>Carbohydrates (g)</Text>
          <TextInput
            style={styles.input}
            value={carbs}
            onChangeText={setCarbs}
            keyboardType="decimal-pad"
            placeholder="e.g. 35"
            placeholderTextColor={COLORS.placeholder}
          />
          <Text style={styles.label}>Fat (g)</Text>
          <TextInput
            style={styles.input}
            value={fat}
            onChangeText={setFat}
            keyboardType="decimal-pad"
            placeholder="e.g. 15"
            placeholderTextColor={COLORS.placeholder}
          />
        </View>

        <Pressable
          style={[styles.saveButton, (isSaving || ownershipLoading) && styles.disabledButton]}
          onPress={handleSave}
          disabled={isSaving || ownershipLoading}
        >
          <Ionicons name="checkmark-circle-outline" size={21} color={COLORS.onPrimary} />
          <Text style={styles.saveButtonText}>{isSaving ? 'Saving...' : ownershipLoading ? 'Checking meal…' : 'Save Changes'}</Text>
        </Pressable>
        <Pressable style={styles.cancelButton} onPress={() => router.back()}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 50 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 25, gap: 14 },
  backIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { fontSize: 25, fontWeight: 'bold', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: SPACING.xs },
  section: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: 15,
    marginBottom: 18,
  },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginBottom: 15 },
  sectionDescription: { fontSize: 13, color: COLORS.textTertiary, marginBottom: 15 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.textDark, marginBottom: SPACING.sm, marginTop: SPACING.md },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    color: COLORS.text,
  },
  descriptionInput: { height: 90 },
  categoryContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  categoryButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceMuted,
  },
  selectedCategory: { backgroundColor: COLORS.primary },
  categoryText: { fontSize: 13, fontWeight: '600', color: COLORS.textMedium },
  selectedCategoryText: { color: COLORS.onPrimary },
  saveButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 5,
  },
  disabledButton: { opacity: 0.6 },
  saveButtonText: { color: COLORS.onPrimary, fontSize: 16, fontWeight: 'bold' },
  cancelButton: { padding: 15, alignItems: 'center', marginTop: 8 },
  cancelButtonText: { color: COLORS.textSecondary, fontSize: 15, fontWeight: '600' },
  notFoundContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  notFoundTitle: { fontSize: 21, fontWeight: 'bold', color: COLORS.textBody, marginTop: 15 },
  notFoundText: { color: COLORS.textTertiary, marginTop: SPACING.sm, textAlign: 'center' },
  backButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 30,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 20,
  },
  backButtonText: { color: COLORS.onPrimary, fontWeight: 'bold' },
});
