import React, { useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { colors, radius } from '../theme';
import { Text, Icon, Card, Button, Header, Screen, Tag, showAlert } from '../ui';
import { useAuth } from '../auth';
import { api } from '../api';
import { pushPermission, registerForPush } from '../push';
import { initials, roleLabel } from '../format';

export function AccountSection() {
  const { user, logout } = useAuth();
  const [on, setOn] = useState(null);
  useEffect(() => { pushPermission().then(setOn); }, []);

  const enable = async () => {
    const t = await registerForPush();
    if (t) { await api('/auth/push-token', { method: 'POST', body: { token: t } }); setOn(true); showAlert('Notifications on', 'You will get alerts on this device.'); }
    else showAlert('Notifications are off', 'Allow notifications for this app in your phone settings. Push alerts also need a real device.');
  };
  const test = async () => { try { await api('/auth/test-push', { method: 'POST' }); } catch (e) { showAlert("Couldn't send", e.message); } };

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Text s="h1" c="#fff">{initials(user.name)}</Text>
        </View>
        <Text s="h1">{user.name}</Text>
        <Text s="small" style={{ marginBottom: 10 }}>@{user.username}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Tag label={roleLabel[user.role]} fg={colors.primary} bg={colors.primarySoft} icon="shield-checkmark-outline" />
          {user.kitchen_name ? <Tag label={user.kitchen_name} fg={colors.accentDark} bg={colors.accentSoft} icon="flame-outline" /> : null}
        </View>
      </Card>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: on ? colors.successSoft : colors.slateSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={on ? 'notifications' : 'notifications-off-outline'} size={22} color={on ? colors.success : colors.slate} />
          </View>
          <View style={{ flex: 1 }}>
            <Text s="h2">Order alerts</Text>
            <Text s="small">{on ? 'On. You will be alerted even when the app is closed.' : 'Off. Turn on to hear about new orders and ready food.'}</Text>
          </View>
        </View>
        {on ? <Button title="Send a test alert" icon="paper-plane-outline" variant="soft" small onPress={test} /> : <Button title="Turn on alerts" icon="notifications-outline" onPress={enable} small />}
      </Card>
      <Button title="Sign out" icon="log-out-outline" variant="danger" onPress={() => showAlert('Sign out?', 'You will need to sign in again.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: logout }])} />
    </View>
  );
}

export default function ProfileScreen() {
  return (
    <Screen>
      <Header title="Profile" />
      <ScrollView contentContainerStyle={{ padding: 16 }}><AccountSection /></ScrollView>
    </Screen>
  );
}
