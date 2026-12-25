import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../../constants/theme';
import {
  useGetMealPlanQuery,
  useGetMealsQuery,
  useGetRecipesQuery,
  useAddPlanEntryMutation,
  useRemovePlanEntryMutation,
  useGetShoppingListQuery,
} from '../../services/api';

const CATEGORIES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

export default function MealPlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: plan, isLoading, isError: planError } = useGetMealPlanQuery(id!);
  const { data: meals = [] } = useGetMealsQuery();
  const { data: recipes = [], isLoading: recipesLoading, isError: recipesError } = useGetRecipesQuery();
  const [addEntry, { isLoading: adding }] = useAddPlanEntryMutation();
  const [removeEntry] = useRemovePlanEntryMutation();
  const { data: shopping = [], isLoading: shoppingLoading, isError: shoppingError } = useGetShoppingListQuery(id!);

  const [showAdd, setShowAdd] = useState(false);
  const [date, setDate] = useState('');
  const [category, setCategory] = useState('Breakfast');
  const [mealId, setMealId] = useState<string | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [source, setSource] = useState<'meal' | 'recipe'>('meal');
  const [servings, setServings] = useState('1');

  if (isLoading || !plan) {
    return <View style={styles.center}><Text style={styles.muted}>{isLoading ? 'Loading…' : planError ? 'Could not load this plan.' : 'Plan not found.'}</Text></View>;
  }

  async function onAdd() {
    if (!isValidDate(date)) {
      Alert.alert('Invalid date', 'Enter a real date in YYYY-MM-DD format.');
      return;
    }
    const quantity = Number(servings);
    if (source === 'meal' ? !mealId : !recipeId) {
      Alert.alert(source === 'meal' ? 'Pick a meal' : 'Pick a recipe', 'Select an item to add.');
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100) {
      Alert.alert('Invalid servings', 'Enter a servings amount from 0.01 to 100.');
      return;
    }
    try {
      await addEntry({ planId: id!, date, category, ...(source === 'meal' ? { mealId: mealId! } : { recipeId: recipeId! }), servings: quantity }).unwrap();
      setShowAdd(false);
      setMealId(null);
      setRecipeId(null);
      setDate('');
    } catch {
      Alert.alert('Error', 'Could not add to plan.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading} numberOfLines={1}>{plan.name}</Text>
        <Pressable onPress={() => setShowAdd((s) => !s)} style={styles.addIcon}>
          <Ionicons name={showAdd ? 'close' : 'add'} size={22} color={COLORS.onPrimary} />
        </Pressable>
      </View>

      {showAdd && (
        <View style={styles.form}>
          <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="Date YYYY-MM-DD" autoCapitalize="none" />
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Pressable key={c} onPress={() => setCategory(c)} style={[styles.chip, category === c && styles.chipActive]}>
                <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.chips}>
            {(['meal', 'recipe'] as const).map((kind) => <Pressable key={kind} onPress={() => setSource(kind)} style={[styles.chip, source === kind && styles.chipActive]}><Text style={[styles.chipText, source === kind && styles.chipTextActive]}>{kind === 'meal' ? 'Meals' : 'Recipes'}</Text></Pressable>)}
          </View>
          <TextInput style={styles.input} value={servings} onChangeText={setServings} keyboardType="decimal-pad" placeholder="Servings" />
          <Text style={styles.label}>{source === 'meal' ? 'Choose a meal' : 'Choose a recipe'}</Text>
          <ScrollView style={styles.mealPicker} nestedScrollEnabled>
            {source === 'meal' ? meals.map((m) => (
              <Pressable key={m.id} onPress={() => setMealId(m.id)} style={[styles.mealOpt, mealId === m.id && styles.mealOptActive]}>
                <Text style={[styles.mealOptText, mealId === m.id && { color: COLORS.primary, fontWeight: '700' }]}>{m.name}</Text><Text style={styles.mealOptCal}>{m.calories} kcal</Text>
              </Pressable>
            )) : recipes.map((recipe) => (
              <View key={recipe.id} style={[styles.mealOpt, recipeId === recipe.id && styles.mealOptActive]}>
                <Pressable style={{ flex: 1 }} onPress={() => setRecipeId(recipe.id)}><Text style={[styles.mealOptText, recipeId === recipe.id && { color: COLORS.primary, fontWeight: '700' }]}>{recipe.name}</Text><Text style={styles.mealOptCal}>{Math.round(recipe.nutrition.perServing.calories)} kcal / serving</Text></Pressable>
                <Pressable onPress={() => router.push(`/recipe/${recipe.id}`)}><Ionicons name="information-circle-outline" size={23} color={COLORS.primary} /></Pressable>
              </View>
            ))}
          </ScrollView>
          {source === 'recipe' && recipesLoading && <Text style={styles.muted}>Loading recipes…</Text>}
          {source === 'recipe' && recipesError && <Text style={styles.muted}>Could not load recipes. Try closing and reopening this form.</Text>}
          {source === 'recipe' && !recipesLoading && recipes.length === 0 && <Text style={styles.muted}>No recipes available yet. Create one from your profile first.</Text>}
          <Pressable style={[styles.save, adding && { opacity: 0.6 }]} disabled={adding} onPress={() => void onAdd()}>
            <Text style={styles.saveText}>{adding ? 'Adding…' : 'Add to plan'}</Text>
          </Pressable>
        </View>
      )}

      {plan.plannedCaloriesPerDay.length > 0 && (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>PLANNED CALORIES</Text>
          {plan.plannedCaloriesPerDay.map((d) => (
            <View key={d.date} style={styles.summaryRow}>
              <Text style={styles.summaryDate}>{d.date}</Text>
              <Text style={styles.summaryCal}>{d.calories} kcal</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={styles.sectionTitle}>Entries</Text>
      {plan.entries.length === 0 && <Text style={styles.muted}>No entries yet. Tap + to plan a meal.</Text>}
      {plan.entries.map((e) => (
          <View key={e.id} style={styles.entry}>
          <View style={{ flex: 1 }}>
            <Text style={styles.entryName}>{e.name}</Text>
            <Text style={styles.entryMeta}>{e.date} · {e.category} · {Math.round(e.nutrition.calories)} kcal</Text>
          </View>
          <Pressable style={styles.removeEntry} onPress={() => void removeEntry({ planId: id!, entryId: e.id }).unwrap().catch(() => Alert.alert('Error', 'Could not remove this plan entry.'))}><Ionicons name="trash-outline" size={18} color={COLORS.danger} /><Text style={{ color: COLORS.danger, fontSize: 12 }}>Remove</Text></Pressable>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Shopping list</Text>
      {shoppingLoading ? <Text style={styles.muted}>Loading shopping list…</Text> : shoppingError ? <Text style={styles.muted}>Could not load the shopping list. Try again.</Text> : shopping.length === 0 ? <Text style={styles.muted}>Add a meal or recipe to build a shopping list.</Text> : (
        <>
          {shopping.map((item) => (
            <View key={item.name} style={styles.shopRow}>
              <Ionicons name="cart-outline" size={18} color={COLORS.primary} />
              <Text style={styles.shopName}>{item.name}</Text>
              <Text style={styles.shopAmount}>{item.amount} {item.unit}</Text>
            </View>
          ))}
        </>
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  muted: { color: COLORS.textTertiary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 18 },
  heading: { flex: 1, fontSize: 22, fontWeight: 'bold', color: COLORS.text },
  addIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  form: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16 },
  input: { backgroundColor: COLORS.pageBackground, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 10, padding: 12, color: COLORS.textStrong, marginBottom: 10 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 10 },
  chip: { borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textMedium, fontSize: 13 },
  chipTextActive: { color: COLORS.onPrimary, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textMedium, marginBottom: 8 },
  mealPicker: { maxHeight: 180, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 10 },
  mealOpt: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  mealOptActive: { backgroundColor: COLORS.surfaceSoft },
  mealOptText: { color: COLORS.textStrong },
  mealOptCal: { color: COLORS.textTertiary, fontSize: 12 },
  save: { backgroundColor: COLORS.primary, padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 12 },
  saveText: { color: COLORS.onPrimary, fontWeight: '700' },
  summaryCard: { backgroundColor: COLORS.surfaceSoft, borderRadius: 14, padding: 16 },
  summaryLabel: { color: COLORS.primary, fontSize: 11, fontWeight: 'bold', letterSpacing: 1, marginBottom: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryDate: { color: COLORS.textBody },
  summaryCal: { color: COLORS.textStrong, fontWeight: '700' },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 12 },
  entry: { backgroundColor: COLORS.surface, padding: 14, borderRadius: 12, marginBottom: 8 },
  removeEntry: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4 },
  entryName: { fontSize: 15, fontWeight: '700', color: COLORS.textStrong },
  entryMeta: { fontSize: 12, color: COLORS.textTertiary, marginTop: 3 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.surface, padding: 13, borderRadius: 10, marginBottom: 8 },
  shopName: { flex: 1, color: COLORS.textStrong },
  shopAmount: { color: COLORS.textTertiary, fontSize: 13 },
});
