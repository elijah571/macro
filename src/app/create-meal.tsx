import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAddDiaryMutation, useCreateMealMutation } from '../services/api';
import { chooseAndUploadImage } from '../services/cloudinary';
import type { MealCategory } from '../data/meals';
import { COLORS } from '../../constants/theme';

const categories: MealCategory[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
export default function CreateMealScreen() {
  const router = useRouter();
  const [name, setName] = useState(''); const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MealCategory>('Lunch');
  const [calories, setCalories] = useState(''); const [protein, setProtein] = useState('0');
  const [carbs, setCarbs] = useState('0'); const [fat, setFat] = useState('0');
  const [image, setImage] = useState(''); const [uploading, setUploading] = useState(false);
  const [createMeal, { isLoading }] = useCreateMealMutation(); const [addDiary] = useAddDiaryMutation();

  async function pickImage() {
    setUploading(true);
    try { const url = await chooseAndUploadImage('meal'); if (url) setImage(url); }
    catch (error) { Alert.alert('Image upload failed', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setUploading(false); }
  }
  async function save() {
    const values = [Number(calories), Number(protein), Number(carbs), Number(fat)];
    if (!name.trim() || !description.trim() || !Number.isFinite(values[0]) || values[0] <= 0 || values.slice(1).some((v) => !Number.isFinite(v) || v < 0)) {
      Alert.alert('Check meal details', 'Enter a name, description, positive calories, and valid macro values.'); return;
    }
    try {
      const meal = await createMeal({ name: name.trim(), description: description.trim(), calories: values[0], protein: values[1], carbs: values[2], fat: values[3], category, image, ingredients: [], instructions: [] }).unwrap();
      try {
        await addDiary({ mealId: meal.id }).unwrap();
        router.replace('/diary');
      } catch (error) {
        console.error('[meal] Meal was saved but could not be added to the diary', error);
        Alert.alert('Meal saved', 'Your meal is in Explore, but it could not be added to today’s diary. You can add it later.', [
          { text: 'Open Explore', onPress: () => router.replace('/explore') },
        ]);
      }
    } catch (error) { const e = error as { data?: { message?: string } }; Alert.alert('Could not save meal', e.data?.message ?? 'Sign in to create a custom meal.'); }
  }

  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Text style={styles.title}>Create a meal</Text><Text style={styles.subtitle}>Save a custom meal and add it to today’s diary.</Text>
    <Text style={styles.label}>Meal name</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Oatmeal and fruit" />
    <Text style={styles.label}>Description</Text><TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} multiline placeholder="What did you eat?" />
    <Text style={styles.label}>Meal photo</Text>{image ? <Image source={{ uri: image }} style={styles.preview} /> : null}<Pressable style={styles.category} onPress={() => void pickImage()} disabled={uploading}><Text style={styles.categoryText}>{uploading ? 'Uploading…' : image ? 'Change photo' : 'Choose photo'}</Text></Pressable>
    <Text style={styles.label}>Category</Text><View style={styles.categories}>{categories.map((item) => <Pressable key={item} onPress={() => setCategory(item)} style={[styles.category, category === item && styles.selected]}><Text style={[styles.categoryText, category === item && styles.selectedText]}>{item}</Text></Pressable>)}</View>
    <Text style={styles.label}>Calories (kcal)</Text><TextInput style={styles.input} value={calories} onChangeText={setCalories} keyboardType="decimal-pad" />
    <View style={styles.macros}>{[{ label: 'Protein (g)', value: protein, setValue: setProtein }, { label: 'Carbs (g)', value: carbs, setValue: setCarbs }, { label: 'Fat (g)', value: fat, setValue: setFat }].map(({ label, value, setValue }) => <View key={label} style={styles.macro}><Text style={styles.label}>{label}</Text><TextInput style={styles.input} value={value} onChangeText={setValue} keyboardType="decimal-pad" /></View>)}</View>
    <Pressable style={styles.button} onPress={() => void save()} disabled={isLoading || uploading}><Text style={styles.buttonText}>{isLoading ? 'Saving…' : 'Save and add to diary'}</Text></Pressable>
  </ScrollView></KeyboardAvoidingView>;
}
const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: COLORS.pageBackground }, content: { padding: 20, paddingTop: 55, paddingBottom: 40 }, title: { fontSize: 27, fontWeight: '800', color: COLORS.textStrong }, subtitle: { color: COLORS.textTertiary, marginTop: 8, marginBottom: 20 }, label: { fontSize: 13, fontWeight: '700', color: COLORS.textStrong, marginBottom: 7, marginTop: 12 }, input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, color: COLORS.textStrong }, multiline: { minHeight: 80, textAlignVertical: 'top' }, preview: { width: '100%', height: 180, borderRadius: 12, marginBottom: 8 }, categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, category: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder }, selected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary }, categoryText: { color: COLORS.textMedium, fontWeight: '600' }, selectedText: { color: COLORS.onPrimary }, macros: { flexDirection: 'row', gap: 9 }, macro: { flex: 1 }, button: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 24 }, buttonText: { color: COLORS.onPrimary, fontWeight: '700' } });
