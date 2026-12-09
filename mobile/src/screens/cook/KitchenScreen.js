import React, { useState } from 'react';
import { View, FlatList, RefreshControl } from 'react-native';
import { colors, radius } from '../../theme';
import { Text, Icon, Card, Header, Screen, Segmented, Button, StatusPill, Tag, Loading, ErrorState, Empty, haptic, showAlert } from '../../ui';
import { useData, useTick } from '../../hooks';
import { useLive } from '../../live';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { minsSince, ago } from '../../format';

function Timer({ since, done }) {
  const m = minsSince(since);
  if (done) return <Tag label={ago(since) + ' ago'} icon="time-outline" />;
  if (m >= 20) return <Tag label={`${m} min · Late`} icon="alert-circle" fg="#fff" bg={colors.danger} />;
  if (m >= 10) return <Tag label={`${m} min`} icon="time" fg={colors.accentDark} bg={colors.accentSoft} />;
  return <Tag label={m < 1 ? 'New' : `${m} min`} icon="time-outline" fg={colors.primary} bg={colors.primarySoft} />;
}

export default function KitchenScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState('active');
  const { data, error, refresh, refreshing, reload } = useData(() => api(`/kitchen/tickets?state=${tab}`), [tab], ['kot:new', 'kitchen:changed']);
  useLive(['kot:new'], () => haptic('warn'));
  useTick();

  const setStatus = async (path, status) => {
    try { await api(path, { method: 'POST', body: { status } }); haptic('success'); reload(); } catch (e) { showAlert("Couldn't update", e.message); }
  };

  return (
    <Screen>
      <Header title={user.kitchen_name || 'Kitchen'} subtitle={tab === 'active' ? 'Oldest orders first' : 'Finished in the last 24 hours'} />
      <Segmented value={tab} onChange={setTab} style={{ marginBottom: 12 }} options={[{ key: 'active', label: 'To cook', badge: tab === 'active' && data?.length ? data.length : null }, { key: 'done', label: 'Done' }]} />
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList
          data={data} keyExtractor={(k) => String(k.id)} contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={tab === 'active' ? <Empty icon="checkmark-done-outline" title="All caught up" hint="New orders appear here with a sound and a vibration." /> : <Empty icon="time-outline" title="Nothing finished yet" />}
          renderItem={({ item: k }) => {
            const late = tab === 'active' && minsSince(k.created_at) >= 20;
            const open = k.items.filter((i) => ['pending', 'preparing'].includes(i.status));
            return (
              <Card style={[{ gap: 12 }, late && { borderWidth: 1.5, borderColor: colors.danger }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ minWidth: 60, height: 60, borderRadius: 18, backgroundColor: colors.primaryDark, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}>
                    <Text s="h1" c="#fff">{k.table_number}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text s="h2">{k.block_name}{k.batch_no > 1 ? ` · Round ${k.batch_no}` : ''}</Text>
                    <Text s="small">Waiter: {k.waiter_name}</Text>
                  </View>
                  <Timer since={k.created_at} done={tab === 'done'} />
                </View>
                <View style={{ gap: 8 }}>
                  {k.items.map((i) => (
                    <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: i.status === 'cancelled' ? 0.45 : 1 }}>
                      <View style={{ minWidth: 48, height: 48, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                        <Text s="h1" c={colors.accentDark}>{i.quantity}×</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text s="h2" style={i.status === 'cancelled' ? { textDecorationLine: 'line-through' } : null}>{i.name}</Text>
                        {i.notes ? <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Icon name="chatbubble-ellipses-outline" size={14} color={colors.accentDark} /><Text s="small" c={colors.accentDark} style={{ flex: 1 }}>{i.notes}</Text></View> : null}
                      </View>
                      {tab === 'active' && i.status === 'pending' ? <Button title="Start" icon="flame-outline" variant="soft" small onPress={() => setStatus(`/kitchen/items/${i.id}/status`, 'preparing')} />
                        : tab === 'active' && i.status === 'preparing' ? <Button title="Ready" icon="checkmark" variant="success" small onPress={() => setStatus(`/kitchen/items/${i.id}/status`, 'ready')} />
                        : <StatusPill status={i.status} />}
                    </View>
                  ))}
                </View>
                {tab === 'active' && open.length > 0 && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {open.some((i) => i.status === 'pending') ? <Button title="Start all" icon="flame-outline" variant="soft" style={{ flex: 1 }} onPress={() => setStatus(`/kitchen/tickets/${k.id}/status`, 'preparing')} /> : null}
                    <Button title="All ready" icon="checkmark-done-outline" variant="success" style={{ flex: 1 }} onPress={() => setStatus(`/kitchen/tickets/${k.id}/status`, 'ready')} />
                  </View>
                )}
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}
