import React from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { colors } from '../../theme';
import { Text, Card, Header, Screen, Switch, Tag, Loading, ErrorState, Empty, showAlert } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { useAuth } from '../../auth';

export default function StockScreen() {
  const { user } = useAuth();
  const { data, error, refresh, refreshing, reload, setData } = useData(() => api('/kitchen/menu'), [], ['menu:changed']);

  const toggle = async (item, available) => {
    setData((d) => d.map((x) => (x.id === item.id ? { ...x, available: available ? 1 : 0 } : x)));
    try { await api(`/kitchen/menu/${item.id}/availability`, { method: 'POST', body: { available } }); }
    catch (e) { showAlert("Couldn't update", e.message); reload(); }
  };

  return (
    <Screen>
      <Header title="Stock" subtitle={`${user.kitchen_name || 'Kitchen'} · switch off what you ran out of`} />
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList
          data={data} keyExtractor={(i) => String(i.id)} contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty icon="cube-outline" title="No dishes assigned" hint="An admin assigns dishes to this kitchen under Manage > Menu." />}
          renderItem={({ item }) => (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text s="h2">{item.name}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Text s="small">{item.category}</Text>
                  {!item.available ? <Tag label="Out of stock" icon="ban-outline" fg={colors.danger} bg={colors.dangerSoft} /> : null}
                </View>
              </View>
              <Switch value={!!item.available} onValueChange={(v) => toggle(item, v)} accessibilityLabel={`${item.name} available`} />
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
