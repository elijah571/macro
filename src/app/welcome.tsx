import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../constants/theme';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View style={styles.page}>
      <View style={styles.content}>
        <Image source={require('../../assets/images/logo.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Macro logo" />
        <Text style={styles.brand}>MacroMate</Text>
        <Text style={styles.title}>A healthier routine starts here.</Text>
        <Text style={styles.description}>
          Track meals, understand your nutrition, and build habits that work for you.
          Sign in to continue to your personal dashboard.
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.push('/auth')}>
          <Text style={styles.primaryButtonText}>Log in</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push('/auth?mode=register')}
        >
          <Text style={styles.secondaryButtonText}>Create an account</Text>
        </Pressable>
      </View>
      <Text style={styles.footer}>Your nutrition journey, made personal.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: COLORS.pageBackground,
    paddingHorizontal: 26,
    paddingVertical: 36,
  },
  content: {
    alignItems: 'center',
  },
  logo: {
    width: 150,
    height: 150,
    marginBottom: 18,
  },
  brand: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 28,
  },
  title: {
    color: COLORS.textStrong,
    fontSize: 31,
    lineHeight: 38,
    fontWeight: '800',
    textAlign: 'center',
  },
  description: {
    color: COLORS.textTertiary,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 34,
  },
  primaryButton: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
  },
  primaryButtonText: {
    color: COLORS.onPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    alignItems: 'center',
    borderColor: COLORS.primary,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 12,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  footer: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
  },
});
