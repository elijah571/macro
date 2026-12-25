import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useGetRecipesQuery, useCreateRecipeMutation, type RecipeIngredient } from '../services/api';
import { chooseAndUploadImage } from '../services/cloudinary';

type Draft = Omit<RecipeIngredient, 'id' | 'amount' | 'calories' | 'protein' | 'carbs' | 'fat'> & {
  amount: string; calories: string; protein: string; carbs: string; fat: string;
};
const emptyIng = (): Draft => ({ name: '', amount: '', unit: 'g', calories: '', protein: '', carbs: '', fat: '' });

export default function RecipesScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const { data: recipes = [], isLoading: recipesLoading, isError: recipesError, isFetching: recipesFetching, refetch: refetchRecipes } = useGetRecipesQuery(search ? { search } : undefined);
  const [createRecipe, { isLoading }] = useCreateRecipeMutation();

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [servings, setServings] = useState('1');
  const [ingredients, setIngredients] = useState<Draft[]>([emptyIng()]);
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);

  function setIng(i: number, patch: Partial<Draft>) {
    setIngredients((prev) => prev.map((ing, idx) => (idx === i ? { ...ing, ...patch } : ing)));
  }

  async function onCreate() {
    if (!name.trim()) {
      Alert.alert('Name required', 'Give your recipe a name.');
      return;
    }
    const servingCount = Number(servings);
    if (!Number.isFinite(servingCount) || servingCount <= 0) {
      Alert.alert('Invalid servings', 'Enter a servings amount greater than zero.');
      return;
    }
    const cleaned = ingredients.filter((i) => i.name.trim());
    if (cleaned.length === 0) {
      Alert.alert('Add an ingredient', 'Add at least one ingredient to your recipe.');
      return;
    }
    const numericIngredients = cleaned.map((i) => ({
      ...i,
      amount: Number(i.amount),
      calories: Number(i.calories || 0),
      protein: Number(i.protein || 0),
      carbs: Number(i.carbs || 0),
      fat: Number(i.fat || 0),
    }));
    if (numericIngredients.some((i) => !Number.isFinite(i.amount) || i.amount <= 0 || !i.unit.trim() || [i.calories, i.protein, i.carbs, i.fat].some((v) => !Number.isFinite(v) || v < 0))) {
      Alert.alert('Check ingredient values', 'Each ingredient needs an amount greater than zero and valid non-negative nutrition values.');
      return;
    }
    try {
      await createRecipe({
        name: name.trim(),
        servings: servingCount,
        image,
        ingredients: numericIngredients,
      }).unwrap();
      setCreating(false);
      setName('');
      setServings('1');
      setIngredients([emptyIng()]);
    } catch {
      Alert.alert('Error', 'Could not create recipe.');
    }
  }

  async function pickImage() {
    setUploading(true);
    try { const url = await chooseAndUploadImage('recipe'); if (url) setImage(url); }
    catch (error) { Alert.alert('Image upload failed', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setUploading(false); }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Recipes</Text>
        <Pressable onPress={() => setCreating((c) => !c)} style={styles.addIcon}>
          <Ionicons name={creating ? 'close' : 'add'} size={22} color={COLORS.onPrimary} />
        </Pressable>
      </View>

      {creating ? (
        <View style={styles.form}>
          <Text style={styles.formTitle}>New recipe</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Recipe name" />
          <TextInput style={styles.input} value={servings} onChangeText={setServings} keyboardType="number-pad" placeholder="Servings" />
          {image ? <Image source={{ uri: image }} style={styles.imagePreview} /> : null}
          <Pressable style={styles.addIngBtn} onPress={() => void pickImage()} disabled={uploading}><Text style={styles.addIngText}>{uploading ? 'Uploading…' : image ? 'Change recipe photo' : 'Add recipe photo'}</Text></Pressable>
          <Text style={styles.label}>Ingredients</Text>
          {ingredients.map((ing, i) => (
            <View key={i} style={styles.ingBlock}>
              <TextInput style={styles.input} value={ing.name} onChangeText={(v) => setIng(i, { name: v })} placeholder={`Ingredient ${i + 1} name`} />
              <View style={styles.ingRow}>
                <TextInput style={styles.ingInput} value={ing.amount} onChangeText={(v) => setIng(i, { amount: v })} keyboardType="decimal-pad" placeholder="Amount" accessibilityLabel={`Ingredient ${i + 1} amount`} />
                <TextInput style={styles.ingInput} value={ing.unit} onChangeText={(v) => setIng(i, { unit: v })} placeholder="Unit (g)" accessibilityLabel={`Ingredient ${i + 1} unit`} />
              </View>
              <View style={styles.ingRow}>
                <TextInput style={styles.ingInput} value={ing.calories} onChangeText={(v) => setIng(i, { calories: v })} keyboardType="decimal-pad" placeholder="kcal" />
                <TextInput style={styles.ingInput} value={ing.protein} onChangeText={(v) => setIng(i, { protein: v })} keyboardType="decimal-pad" placeholder="P" />
                <TextInput style={styles.ingInput} value={ing.carbs} onChangeText={(v) => setIng(i, { carbs: v })} keyboardType="decimal-pad" placeholder="C" />
                <TextInput style={styles.ingInput} value={ing.fat} onChangeText={(v) => setIng(i, { fat: v })} keyboardType="decimal-pad" placeholder="F" />
              </View>
            </View>
          ))}
          <Pressable onPress={() => setIngredients((p) => [...p, emptyIng()])} style={styles.addIngBtn}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.primary} />
            <Text style={styles.addIngText}>Add ingredient</Text>
          </Pressable>
          <Pressable style={[styles.save, isLoading && { opacity: 0.6 }]} disabled={isLoading} onPress={() => void onCreate()}>
            <Text style={styles.saveText}>{isLoading ? 'Saving…' : 'Create recipe'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={COLORS.iconMuted} />
            <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search recipes" />
          </View>
          {(recipesLoading || recipesFetching) ? (
            <View style={styles.stateRow}><ActivityIndicator color={COLORS.primary} /><Text style={styles.empty}>Loading recipes…</Text></View>
          ) : recipesError ? (
            <Pressable style={styles.stateRow} onPress={() => void refetchRecipes()}><Text style={styles.empty}>Couldn’t load recipes. Tap to try again.</Text></Pressable>
          ) : recipes.length === 0 ? (
            <Text style={styles.empty}>No recipes yet. Tap + to create one.</Text>
          ) : null}
          {!recipesLoading && !recipesError && recipes.map((r) => (
            <Pressable key={r.id} style={styles.card} onPress={() => router.push(`/recipe/${r.id}` as never)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{r.name}</Text>
                <Text style={styles.cardSub}>
                  {Math.round(r.nutrition.perServing.calories)} kcal/serving · {r.servings} servings{r.isPublic ? ' · public' : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.iconMuted} />
            </Pressable>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { flex: 1, fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  addIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.surface, borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.searchBorder, marginBottom: 16 },
  searchInput: { flex: 1, paddingVertical: 12, color: COLORS.searchText },
  empty: { color: COLORS.textTertiary, fontSize: 14, marginTop: 10 },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, padding: 16, borderRadius: 12, marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.textStrong },
  cardSub: { fontSize: 12, color: COLORS.textTertiary, marginTop: 4 },
  form: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16 },
  formTitle: { fontSize: 17, fontWeight: 'bold', color: COLORS.textStrong, marginBottom: 14 },
  imagePreview: { width: '100%', height: 180, borderRadius: 12, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textMedium, marginTop: 10, marginBottom: 8 },
  input: { backgroundColor: COLORS.pageBackground, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 10, padding: 12, color: COLORS.textStrong, marginBottom: 10 },
  ingBlock: { marginBottom: 6 },
  ingRow: { flexDirection: 'row', gap: 8 },
  ingInput: { flex: 1, backgroundColor: COLORS.pageBackground, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 10, padding: 10, color: COLORS.textStrong, textAlign: 'center' },
  addIngBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  addIngText: { color: COLORS.primary, fontWeight: '600' },
  save: { backgroundColor: COLORS.primary, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 12 },
  saveText: { color: COLORS.onPrimary, fontWeight: '700' },
});
