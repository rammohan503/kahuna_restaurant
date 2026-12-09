import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const expoGoAndroid = Platform.OS === 'android' && isRunningInExpoGo();

if (Platform.OS !== 'web' && !expoGoAndroid) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

// Returns the Expo push token, or null if the device/permission doesn't allow it.
export async function registerForPush() {
  if (Platform.OS === 'web' || expoGoAndroid) return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Orders', importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 200, 250], lightColor: '#14606B', sound: 'default',
      });
    }
    if (!Device.isDevice) return null;
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId || projectId === 'REPLACE_WITH_YOUR_EAS_PROJECT_ID') return null;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch (e) {
    console.warn('Push registration failed:', e.message);
    return null;
  }
}

export const pushPermission = async () => {
  if (Platform.OS === 'web' || expoGoAndroid) return false;
  try {
    return (await Notifications.getPermissionsAsync()).status === 'granted';
  } catch {
    return false;
  }
};
