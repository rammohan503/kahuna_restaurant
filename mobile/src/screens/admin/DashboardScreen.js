import React from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { colors, radius } from '../../theme';
import { Text, Icon, Card, Header, Screen, Loading, ErrorState } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { money } from '../../format';

const Stat = ({ icon, label, value, fg, bg }) => (
  <Card style={{ flex: 1, gap: 10, padding: 14 }}>
    <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={22} color={fg} /></View>
    <View><Text s="num">{value}</Text><Text s="small">{label}</Text></View>
  </Card>
);

export default function DashboardScreen() {
  const { user, restaurant } = useAuth();
  const { data: d, error, refresh, refreshing, reload } = useData(() => api('/admin/dashboard'), [], ['orders:changed', 'kitchen:changed']);
  return (
    <Screen>
      <Header title={restaurant || 'Dashboard'} subtitle={`Welcome, ${user.name.split(' ')[0]}. Live view of the restaurant`} />
      {!d && !error ? <Loading /> : error && !d ? <ErrorState message={error} onRetry={reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Stat icon="cash-outline" label="Sales today" value={money(d.sales)} fg={colors.primary} bg={colors.primarySoft} />
            <Stat icon="receipt-outline" label="Bills today" value={d.bills} fg={colors.accentDark} bg={colors.accentSoft} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Stat icon="people-outline" label={`Tables in use of ${d.total_tables}`} value={d.active_tables} fg={colors.slate} bg={colors.slateSoft} />
            <Stat icon="notifications-outline" label="Ready, waiting to serve" value={d.ready_items} fg={colors.success} bg={colors.successSoft} />
          </View>
          <Text s="h2" style={{ marginTop: 8 }}>Kitchen queues</Text>
          {d.kitchens.map((k) => {
            const n = k.pending + k.preparing;
            return (
              <Card key={k.id} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Icon name="flame-outline" size={20} color={colors.accentDark} />
                  <Text s="h2" style={{ flex: 1 }}>{k.name}</Text>
                  <Text s="small">{n === 0 ? 'Idle' : `${n} dish${n === 1 ? '' : 'es'} in progress`}</Text>
                </View>
                <View style={{ flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.line }}>
                  {k.pending > 0 && <View style={{ flex: k.pending, backgroundColor: colors.slate }} />}
                  {k.preparing > 0 && <View style={{ flex: k.preparing, backgroundColor: colors.accent }} />}
                </View>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Text s="small">Waiting {k.pending}</Text><Text s="small">Cooking {k.preparing}</Text>
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}
    </Screen>
  );
}
