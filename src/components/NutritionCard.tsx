import { StyleSheet, Text, View } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../constants/theme';

interface NutritionCardProps {
  title: string;
  amount: number;
  unit: string;
  color: string;
  percentage: number;
}

export default function NutritionCard({
  title,
  amount,
  unit,
  color,
  percentage,
}: NutritionCardProps) {
  const safePercentage = Math.min(Math.max(percentage, 0), 100);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>

        <Text style={styles.amount}>
          {amount}
          {unit}
        </Text>
      </View>

      <View style={styles.progressBackground}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${safePercentage}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>

      <Text style={styles.percentage}>{Math.round(safePercentage)}% of daily target</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textBody,
  },
  amount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  progressBackground: {
    height: 9,
    backgroundColor: COLORS.divider,
    borderRadius: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 10,
  },
  percentage: {
    fontSize: 12,
    color: COLORS.textTertiary,
    marginTop: 9,
  },
});
