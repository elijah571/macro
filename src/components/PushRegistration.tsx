import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { usePushDeviceRegistration } from '../hooks/usePushDeviceRegistration';

export function PushRegistration() {
  const registerPushDevice = usePushDeviceRegistration();

  useEffect(() => {
    // Expo Go on Android throws when the remote-push token listener is installed.
    if (Platform.OS === 'android' && Constants.appOwnership === 'expo') return;
    const syncCurrentToken = () => {
      void registerPushDevice({ requestPermission: false }).catch((error) => {
        console.error('[push-registration] automatic device registration failed', error);
      });
    };
    const tokenListener = Notifications.addPushTokenListener(syncCurrentToken);
    syncCurrentToken();
    return () => tokenListener.remove();
  }, [registerPushDevice]);

  return null;
}
