import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COLORS } from '../../constants/theme';
import { useGetProfileQuery, useUpdateProfileMutation, type ProfileUpdate, type ProfileView } from '../services/api';

const GENDERS = ['female', 'male', 'non_binary', 'prefer_not_to_say'];
const ACTIVITY = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const GOALS = ['lose', 'maintain', 'gain'];
const UNITS = ['metric', 'imperial'];

function Chips({ options, value, onChange }: { options: string[]; value: string | null; onChange: (v: string) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={[styles.chip, value === o && styles.chipActive]}>
          <Text style={[styles.chipText, value === o && styles.chipTextActive]}>{o.replace(/_/g, ' ')}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function EditProfileScreen() {
  const { data } = useGetProfileQuery();
  if (!data) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Loading profile…</Text>
      </View>
    );
  }
  return <ProfileForm profile={data.profile} />;
}

// State is lazily initialized from the loaded profile (no effect needed).
function ProfileForm({ profile: p }: { profile: ProfileView }) {
  const router = useRouter();
  const [save, { isLoading: saving }] = useUpdateProfileMutation();

  const [name, setName] = useState(p.name);
  const [height, setHeight] = useState(p.measurements.height ? String(p.measurements.height.cm) : '');
  const [weight, setWeight] = useState(p.measurements.weight ? String(p.measurements.weight.kg) : '');
  const [dob, setDob] = useState(p.dateOfBirth ?? '');
  const [gender, setGender] = useState<string | null>(p.gender);
  const [activity, setActivity] = useState<string | null>(p.activityLevel);
  const [goal, setGoal] = useState<string | null>(p.fitnessGoal);
  const [unit, setUnit] = useState(p.measurements.unitSystem);
  const [timezone, setTimezone] = useState(p.timezone);

  async function onSave() {
    const body: ProfileUpdate = { name, unitSystem: unit, timezone };
    if (height) body.heightCm = Number(height);
    if (weight) body.weightKg = Number(weight);
    if (dob) body.dateOfBirth = dob;
    if (gender) body.gender = gender;
    if (activity) body.activityLevel = activity;
    if (goal) body.fitnessGoal = goal;
    try {
      await save(body).unwrap();
      Alert.alert('Saved', 'Your profile was updated and nutrition goals recalculated.');
      router.back();
    } catch (e) {
      const err = e as { data?: { message?: string } };
      Alert.alert('Could not save', err.data?.message ?? 'Please check your inputs.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}><Ionicons name="arrow-back" size={25} color={COLORS.text} /></Pressable>
        <Text style={styles.heading}>Edit Profile</Text>
      </View>

      <View style={styles.completionCard}>
        <Text style={styles.completionText}>Profile {p.completion.percent}% complete</Text>
        <View style={styles.progressBg}><View style={[styles.progressFill, { width: `${p.completion.percent}%` }]} /></View>
      </View>

      <Text style={styles.label}>Full name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" />

      <Text style={styles.label}>Height (cm)</Text>
      <TextInput style={styles.input} value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder="e.g. 180" />

      <Text style={styles.label}>Weight (kg)</Text>
      <TextInput style={styles.input} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="e.g. 75" />

      <Text style={styles.label}>Date of birth (YYYY-MM-DD)</Text>
      <TextInput style={styles.input} value={dob} onChangeText={setDob} placeholder="1995-06-15" autoCapitalize="none" />

      <Text style={styles.label}>Gender</Text>
      <Chips options={GENDERS} value={gender} onChange={setGender} />

      <Text style={styles.label}>Activity level</Text>
      <Chips options={ACTIVITY} value={activity} onChange={setActivity} />

      <Text style={styles.label}>Fitness goal</Text>
      <Chips options={GOALS} value={goal} onChange={setGoal} />

      <Text style={styles.label}>Measurement units</Text>
      <Chips options={UNITS} value={unit} onChange={setUnit} />

      <Text style={styles.label}>Account timezone (IANA)</Text>
      <TextInput style={styles.input} value={timezone} onChangeText={setTimezone} placeholder="Africa/Lagos" autoCapitalize="none" />

      <Pressable style={[styles.save, saving && { opacity: 0.6 }]} disabled={saving} onPress={() => void onSave()}>
        <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save profile'}</Text>
      </Pressable>

      <Text style={styles.note}>Your measurements drive calorie & macro targets. Estimates only — not medical advice.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },
  muted: { color: COLORS.textTertiary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 15, marginBottom: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  completionCard: { backgroundColor: COLORS.surface, padding: 16, borderRadius: 14, marginBottom: 20 },
  completionText: { color: COLORS.textStrong, fontWeight: '700', marginBottom: 10 },
  progressBg: { height: 8, backgroundColor: COLORS.surfaceMuted, borderRadius: 8, overflow: 'hidden' },
  progressFill: { height: 8, backgroundColor: COLORS.primary, borderRadius: 8 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textMedium, marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 12, padding: 14, color: COLORS.textStrong },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.inputBorder, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textMedium, fontSize: 13, textTransform: 'capitalize' },
  chipTextActive: { color: COLORS.onPrimary, fontWeight: '700' },
  save: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 28 },
  saveText: { color: COLORS.onPrimary, fontWeight: '700', fontSize: 15 },
  note: { fontSize: 12, color: COLORS.textTertiary, marginTop: 16, lineHeight: 18 },
});
