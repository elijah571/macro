import { useCallback, useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRegisterNotificationDeviceMutation, useUnregisterNotificationDeviceMutation } from '../services/api';

export function PushRegistration() {
  const [registerDevice] = useRegisterNotificationDeviceMutation();
  const [unregisterDevice] = useUnregisterNotificationDeviceMutation();

  const registerExpoToken = useCallback(async (pushToken: string) => {
    const oldDeviceId = await AsyncStorage.getItem('@macromate/push-device-id');
    if (oldDeviceId) {
      try { await unregisterDevice(oldDeviceId).unwrap(); } catch { /* The previous token may already be gone. */ }
    }
    const result = await registerDevice({
      pushToken,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      deviceName: Device.deviceName ?? Device.modelName ?? undefined,
    }).unwrap();
    await AsyncStorage.setItem('@macromate/push-device-id', result.id);
  }, [registerDevice, unregisterDevice]);

  useEffect(() => {
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    const syncCurrentToken = async () => {
      if (!Device.isDevice || !projectId || (Platform.OS !== 'android' && Platform.OS !== 'ios')) return;
      const permissions = await Notifications.getPermissionsAsync();
      if (permissions.status !== 'granted') return;
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('reminders', {
          name: 'Reminders', importance: AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250], lightColor: '#6B8E23',
        });
      }
      const token = await Notifications.getExpoPushTokenAsync({ projectId });
      await registerExpoToken(token.data);
    };
    const tokenListener = Notifications.addPushTokenListener(() => {
      void syncCurrentToken().catch(() => undefined);
    });
    void syncCurrentToken().catch(() => undefined);
    return () => tokenListener.remove();
  }, [registerExpoToken]);

  return null;
}
