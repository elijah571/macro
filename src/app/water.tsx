import { ScrollView, StyleSheet, Text, View, Pressable, Alert } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useDiary } from '../context/DiaryContext';
import { COLORS } from '../../constants/theme';

export default function WaterScreen() {
  const { waterIntake, waterGoal, addWater, resetWater } = useDiary();

  const progress = Math.min((waterIntake / waterGoal) * 100, 100);

  function handleReset() {
    Alert.alert('Reset water intake', 'Are you sure you want to reset today’s water intake?', [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: resetWater,
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Water Tracker</Text>

      <Text style={styles.subtitle}>Keep track of the water you drink.</Text>

      <View style={styles.waterCard}>
        <View style={styles.waterIcon}>
          <Ionicons name="water" size={45} color={COLORS.onPrimary} />
        </View>

        <Text style={styles.amount}>{waterIntake} ml</Text>

        <Text style={styles.goal}>Daily target: {waterGoal} ml</Text>

        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        <Text style={styles.progressText}>{Math.round(progress)}% completed</Text>

        <Text style={styles.remaining}>{Math.max(waterGoal - waterIntake, 0)} ml remaining</Text>
      </View>

      <Text style={styles.sectionTitle}>Add Water</Text>

      <View style={styles.buttonsContainer}>
        <Pressable style={styles.addButton} onPress={() => addWater(250)}>
          <Ionicons name="add-circle-outline" size={25} color={COLORS.primary} />

          <Text style={styles.buttonAmount}>250 ml</Text>
        </Pressable>

        <Pressable style={styles.addButton} onPress={() => addWater(500)}>
          <Ionicons name="add-circle-outline" size={25} color={COLORS.primary} />

          <Text style={styles.buttonAmount}>500 ml</Text>
        </Pressable>
      </View>

      <Pressable style={styles.resetButton} onPress={handleReset}>
        <Ionicons name="refresh-outline" size={19} color={COLORS.danger} />

        <Text style={styles.resetText}>Reset Today&apos;s Intake</Text>
      </Pressable>

      <View style={styles.noteCard}>
        <Ionicons name="information-circle-outline" size={22} color={COLORS.primary} />

        <Text style={styles.noteText}>
          Your water intake is saved locally on your device. Your hydration needs may differ
          depending on your activity, environment and health.
        </Text>
      </View>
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
  heading: {
    fontSize: 27,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    marginBottom: 25,
  },
  waterCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 25,
    alignItems: 'center',
  },
  waterIcon: {
    backgroundColor: COLORS.primaryOverlay,
    width: 85,
    height: 85,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  amount: {
    color: COLORS.onPrimary,
    fontSize: 36,
    fontWeight: 'bold',
  },
  goal: {
    color: COLORS.onPrimaryMuted,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 25,
  },
  progressBackground: {
    height: 12,
    width: '100%',
    backgroundColor: COLORS.primaryOverlayStrong,
    borderRadius: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.onPrimary,
    borderRadius: 10,
  },
  progressText: {
    color: COLORS.onPrimary,
    fontWeight: 'bold',
    marginTop: 12,
  },
  remaining: {
    color: COLORS.onPrimaryMuted,
    fontSize: 13,
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: 30,
    marginBottom: 15,
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  addButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    padding: 20,
    borderRadius: 14,
    alignItems: 'center',
    gap: 10,
  },
  buttonAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  resetButton: {
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  resetText: {
    color: COLORS.danger,
    fontWeight: '600',
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.surfaceSoft,
    padding: 15,
    borderRadius: 12,
    gap: 10,
    marginTop: 20,
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: COLORS.noteText,
  },
});
