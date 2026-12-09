import React from 'react';
import { View } from 'react-native';
import { createNavigationContainerRef, NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from './theme';
import { Icon, Loading } from './ui';
import { useAuth } from './auth';

import LoginScreen from './screens/LoginScreen';
import ProfileScreen from './screens/ProfileScreen';
import TablesScreen from './screens/waiter/TablesScreen';
import MyOrdersScreen from './screens/waiter/MyOrdersScreen';
import OrderScreen from './screens/waiter/OrderScreen';
import BillScreen from './screens/waiter/BillScreen';
import KitchenScreen from './screens/cook/KitchenScreen';
import StockScreen from './screens/cook/StockScreen';
import DashboardScreen from './screens/admin/DashboardScreen';
import ManageHubScreen from './screens/admin/ManageHubScreen';
import ManageListScreen from './screens/admin/ManageListScreen';
import ReportsScreen from './screens/admin/ReportsScreen';
import SettingsScreen from './screens/admin/SettingsScreen';

export const navRef = createNavigationContainerRef();
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const icon = (name) => ({ focused, color }) => <Icon name={focused ? name : `${name}-outline`} size={24} color={color} />;

const TABS = {
  waiter: [
    { name: 'Tables', comp: TablesScreen, icon: 'grid' },
    { name: 'Orders', comp: MyOrdersScreen, icon: 'receipt' },
    { name: 'Profile', comp: ProfileScreen, icon: 'person' },
  ],
  cook: [
    { name: 'Tickets', comp: KitchenScreen, icon: 'flame' },
    { name: 'Stock', comp: StockScreen, icon: 'cube' },
    { name: 'Profile', comp: ProfileScreen, icon: 'person' },
  ],
  admin: [
    { name: 'Dashboard', comp: DashboardScreen, icon: 'speedometer' },
    { name: 'Floor', comp: TablesScreen, icon: 'grid' },
    { name: 'Manage', comp: ManageHubScreen, icon: 'layers' },
    { name: 'Reports', comp: ReportsScreen, icon: 'stats-chart' },
    { name: 'Settings', comp: SettingsScreen, icon: 'settings' },
  ],
};

function Tabs() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.faint,
      tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 12 },
      tabBarStyle: { height: 60 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 4, backgroundColor: '#fff', borderTopColor: colors.border },
    }}>
      {TABS[user.role].map((t) => <Tab.Screen key={t.name} name={t.name} component={t.comp} options={{ tabBarIcon: icon(t.icon) }} />)}
    </Tab.Navigator>
  );
}

export default function Navigation() {
  const { user, booting } = useAuth();
  if (booting) return <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}><Loading /></View>;
  return (
    <NavigationContainer ref={navRef} theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.bg, primary: colors.primary } }}>
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        {!user ? <Stack.Screen name="Login" component={LoginScreen} options={{ animation: 'fade' }} /> : (
          <>
            <Stack.Screen name="Main" component={Tabs} />
            <Stack.Screen name="Order" component={OrderScreen} />
            <Stack.Screen name="Bill" component={BillScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="ManageList" component={ManageListScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
