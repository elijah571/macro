import { useCallback } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRegisterNotificationDeviceMutation } from '../services/api';

const DEVICE_ID_KEY = '@macromate/push-device-id';

export class PushRegistrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PushRegistrationError';
  }
}

async function atStage<T>(stage: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    console.error('[push-registration] ' + stage + ' failed', error);
    throw new PushRegistrationError(stage + ' failed. Check the app logs and try again.');
  }
}

export function usePushDeviceRegistration() {
  const [registerDevice] = useRegisterNotificationDeviceMutation();

  return useCallback(async (options: { requestPermission?: boolean } = {}): Promise<{ id: string } | null> => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      throw new PushRegistrationError('Push notifications are available in the Android and iOS apps.');
    }
    if (Platform.OS === 'android' && Constants.appOwnership === 'expo') {
      throw new PushRegistrationError('Android push notifications need the installed Macro development app, not Expo Go.');
    }
    if (!Device.isDevice) {
      throw new PushRegistrationError('Push notifications require a physical device.');
    }

    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      console.error('[push-registration] Expo project ID missing from Constants.easConfig and Constants.expoConfig.extra.eas');
      throw new PushRegistrationError('This app build is missing its Expo project ID.');
    }

    if (Platform.OS === 'android') {
      await atStage('Android notification channel setup', () =>
        Notifications.setNotificationChannelAsync('reminders', {
          name: 'Reminders',
          importance: AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#6B8E23',
        }).then(() => undefined),
      );
    }

    const current = await atStage('permission status check', () => Notifications.getPermissionsAsync());
    const permission = current.status === 'granted'
      ? current
      : options.requestPermission
        ? await atStage('permission request', () => Notifications.requestPermissionsAsync())
        : current;
    if (permission.status !== 'granted') {
      if (options.requestPermission) {
        throw new PushRegistrationError('Notification permission was not granted. Allow notifications in Android settings and try again.');
      }
      return null;
    }

    const token = await atStage('Expo push token generation', () =>
      Notifications.getExpoPushTokenAsync({ projectId }),
    );
    console.info('[push-registration] Expo push token generated');

    const registered = await atStage('backend device registration', () =>
      registerDevice({
        pushToken: token.data,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        deviceName: Device.deviceName ?? Device.modelName ?? undefined,
      }).unwrap(),
    );

    try {
      await AsyncStorage.setItem(DEVICE_ID_KEY, registered.id);
    } catch (error) {
      console.error('[push-registration] local device ID cache failed after backend registration', error);
    }
    return { id: registered.id };
  }, [registerDevice]);
}
