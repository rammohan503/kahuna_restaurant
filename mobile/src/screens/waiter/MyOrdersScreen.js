import React from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { colors } from '../../theme';
import { Text, Icon, Card, Header, Screen, Tag, Loading, ErrorState, Empty } from '../../ui';
import { useData, useTick } from '../../hooks';
import { api } from '../../api';
import { ago } from '../../format';

export default function MyOrdersScreen({ navigation }) {
  const { data, error, refresh, refreshing, reload } = useData(() => api('/orders/mine'), [], ['orders:changed', 'items:ready']);
  useTick();
  return (
    <Screen>
      <Header title="Open orders" subtitle="Tables you are serving right now" />
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList
          data={data} keyExtractor={(o) => String(o.id)} contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty icon="receipt-outline" title="No open orders" hint="Open a table from the Tables tab to take an order." />}
          renderItem={({ item: o }) => (
            <Card onPress={() => navigation.navigate('Order', { table: { id: o.table_id, number: o.table_number, block_name: o.block_name } })}
              style={o.ready > 0 ? { borderWidth: 1.5, borderColor: colors.success } : null}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 56, height: 56, borderRadius: 16, backgroundColor: o.ready ? colors.successSoft : colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Text s="h1" c={o.ready ? colors.success : colors.primary}>{o.table_number}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text s="h2">{o.block_name}</Text>
                  <Text s="small">{o.items} item{o.items === 1 ? '' : 's'} · open {ago(o.created_at)}</Text>
                </View>
                <Icon name="chevron-forward" size={20} color={colors.faint} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                {o.ready > 0 ? <Tag label={`${o.ready} ready to serve`} icon="notifications" fg="#fff" bg={colors.success} /> : null}
                {o.cooking > 0 ? <Tag label={`${o.cooking} cooking`} icon="flame-outline" fg={colors.accentDark} bg={colors.accentSoft} /> : null}
                {o.served > 0 ? <Tag label={`${o.served} served`} icon="restaurant-outline" fg={colors.primary} bg={colors.primarySoft} /> : null}
              </View>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
