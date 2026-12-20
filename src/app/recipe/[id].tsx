import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../../constants/theme';
import { useGetRecipeQuery, useDeleteRecipeMutation } from '../../services/api';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: recipe, isLoading } = useGetRecipeQuery(id!);
  const [deleteRecipe] = useDeleteRecipeMutation();

  if (isLoading || !recipe) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>{isLoading ? 'Loading…' : 'Recipe not found.'}</Text>
      </View>
    );
  }

  function confirmDelete() {
    Alert.alert('Delete recipe', `Delete "${recipe!.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteRecipe(recipe!.id);
          router.back();
        },
      },
    ]);
  }

  const per = recipe.nutrition.perServing;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading} numberOfLines={1}>{recipe.name}</Text>
        {recipe.isOwner && (
          <Pressable onPress={confirmDelete}><Ionicons name="trash-outline" size={22} color={COLORS.danger} /></Pressable>
        )}
      </View>

      {!!recipe.description && <Text style={styles.description}>{recipe.description}</Text>}

      <View style={styles.nutriCard}>
        <Text style={styles.nutriLabel}>PER SERVING ({recipe.servings} total)</Text>
        <Text style={styles.calories}>{Math.round(per.calories)} kcal</Text>
        <View style={styles.macroRow}>
          <View style={styles.macro}><Text style={styles.macroVal}>{per.protein}g</Text><Text style={styles.macroLabel}>Protein</Text></View>
          <View style={styles.macro}><Text style={styles.macroVal}>{per.carbs}g</Text><Text style={styles.macroLabel}>Carbs</Text></View>
          <View style={styles.macro}><Text style={styles.macroVal}>{per.fat}g</Text><Text style={styles.macroLabel}>Fat</Text></View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Ingredients</Text>
      {recipe.ingredients.map((ing) => (
        <View key={ing.id ?? ing.name} style={styles.ingRow}>
          <Text style={styles.ingName}>{ing.name}</Text>
          <Text style={styles.ingMeta}>{ing.amount} {ing.unit} · {Math.round(ing.calories)} kcal</Text>
        </View>
      ))}
      {recipe.ingredients.length === 0 && <Text style={styles.muted}>No ingredients listed.</Text>}

      {recipe.instructions.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Instructions</Text>
          {recipe.instructions.map((step, i) => (
            <View key={i} style={styles.step}>
              <Text style={styles.stepNum}>{i + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 14 },
  heading: { flex: 1, fontSize: 22, fontWeight: 'bold', color: COLORS.text },
  description: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20, marginBottom: 18 },
  nutriCard: { backgroundColor: COLORS.primary, borderRadius: 18, padding: 20 },
  nutriLabel: { color: COLORS.onPrimaryMuted, fontSize: 11, fontWeight: 'bold', letterSpacing: 1 },
  calories: { color: COLORS.onPrimary, fontSize: 32, fontWeight: 'bold', marginVertical: 10 },
  macroRow: { flexDirection: 'row', justifyContent: 'space-between' },
  macro: { alignItems: 'center', flex: 1 },
  macroVal: { color: COLORS.onPrimary, fontSize: 17, fontWeight: 'bold' },
  macroLabel: { color: COLORS.onPrimaryMuted, fontSize: 12, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text, marginTop: 26, marginBottom: 12 },
  ingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.surface, padding: 14, borderRadius: 10, marginBottom: 8 },
  ingName: { fontSize: 15, color: COLORS.textStrong, fontWeight: '600' },
  ingMeta: { fontSize: 12, color: COLORS.textTertiary },
  step: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.surfaceSoft, color: COLORS.primary, textAlign: 'center', lineHeight: 26, fontWeight: 'bold' },
  stepText: { flex: 1, color: COLORS.textBody, lineHeight: 21 },
});
