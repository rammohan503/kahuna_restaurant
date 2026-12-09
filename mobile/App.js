import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import {
  useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { AuthProvider } from './src/auth';
import Navigation, { navRef } from './src/navigation';
import './src/push';

export default function App() {
  const [loaded, fontError] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
  });

  // Tapping a "table is ready" notification opens that table.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (data) => {
      if (data?.type === 'items_ready' && data.table_id && navRef.isReady()) {
        navRef.navigate('Order', { table: { id: data.table_id, number: data.table_number, block_name: data.block_name } });
      }
    };
    Notifications.getLastNotificationResponseAsync()
      .then((r) => r && setTimeout(() => open(r.notification.request.content.data), 800))
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
    return () => sub.remove();
  }, []);

  if (!loaded && !fontError) return <View style={{ flex: 1, backgroundColor: '#0F4650' }} />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Navigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
