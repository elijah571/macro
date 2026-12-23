import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Single source of truth for auth token storage.
 *
 * Native: tokens live in expo-secure-store (encrypted keychain/keystore).
 * Web: SecureStore is unsupported, so we fall back to AsyncStorage.
 *
 * Migration: existing sessions were stored in AsyncStorage under the legacy
 * keys. On native, the first read transparently moves them into SecureStore so
 * already-logged-in users stay logged in. On web the legacy keys are reused
 * directly, so nothing changes.
 */

// Legacy AsyncStorage keys (pre-SecureStore). Reused on web; migrated on native.
const LEGACY_ACCESS_KEY = '@macromate/access-token';
const LEGACY_REFRESH_KEY = '@macromate/refresh-token';

// SecureStore keys may only contain [A-Za-z0-9._-], so the legacy keys (which
// contain '@' and '/') cannot be reused here.
const ACCESS_KEY = 'macromate.accessToken';
const REFRESH_KEY = 'macromate.refreshToken';

const isWeb = Platform.OS === 'web';

async function readToken(secureKey: string, legacyKey: string): Promise<string | null> {
  if (isWeb) return AsyncStorage.getItem(legacyKey);

  const current = await SecureStore.getItemAsync(secureKey);
  if (current != null) return current;

  // One-time migration from the old unencrypted AsyncStorage store.
  const legacy = await AsyncStorage.getItem(legacyKey);
  if (legacy != null) {
    await SecureStore.setItemAsync(secureKey, legacy);
    await AsyncStorage.removeItem(legacyKey);
    return legacy;
  }
  return null;
}

async function writeToken(secureKey: string, legacyKey: string, value: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(legacyKey, value);
    return;
  }
  await SecureStore.setItemAsync(secureKey, value);
}

async function removeToken(secureKey: string, legacyKey: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(legacyKey);
    return;
  }
  // Clear the secure value and any leftover legacy value.
  await SecureStore.deleteItemAsync(secureKey);
  await AsyncStorage.removeItem(legacyKey);
}

export function getAccessToken(): Promise<string | null> {
  return readToken(ACCESS_KEY, LEGACY_ACCESS_KEY);
}

export function getRefreshToken(): Promise<string | null> {
  return readToken(REFRESH_KEY, LEGACY_REFRESH_KEY);
}

export async function setTokens(accessToken: string, refreshToken: string): Promise<void> {
  await Promise.all([
    writeToken(ACCESS_KEY, LEGACY_ACCESS_KEY, accessToken),
    writeToken(REFRESH_KEY, LEGACY_REFRESH_KEY, refreshToken),
  ]);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    removeToken(ACCESS_KEY, LEGACY_ACCESS_KEY),
    removeToken(REFRESH_KEY, LEGACY_REFRESH_KEY),
  ]);
}
