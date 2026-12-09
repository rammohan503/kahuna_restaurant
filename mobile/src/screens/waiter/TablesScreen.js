import React, { useEffect, useMemo, useState } from 'react';
import { View, FlatList, Pressable, RefreshControl } from 'react-native';
import { colors, radius, shadow } from '../../theme';
import { Text, Icon, Header, Screen, Chips, Tag, Loading, ErrorState, Empty, haptic, showAlert } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { useAuth } from '../../auth';

const COLS = 3;

function look(t, mine) {
  if (!t.order_id) return { bg: '#fff', border: colors.border, fg: colors.ink, label: 'Free', icon: 'checkmark-outline', tagFg: colors.slate, tagBg: colors.slateSoft };
  if (t.ready_count > 0) return { bg: colors.successSoft, border: colors.success, fg: colors.ink, label: `${t.ready_count} ready`, icon: 'notifications', tagFg: '#fff', tagBg: colors.success };
  if (!mine) return { bg: colors.slateSoft, border: colors.border, fg: colors.muted, label: 'Taken', icon: 'lock-closed-outline', tagFg: colors.slate, tagBg: '#fff' };
  return { bg: colors.primarySoft, border: colors.primary, fg: colors.ink, label: t.cooking_count ? 'Cooking' : 'Eating', icon: t.cooking_count ? 'flame-outline' : 'restaurant-outline', tagFg: colors.primary, tagBg: '#fff' };
}

export default function TablesScreen({ navigation }) {
  const { user } = useAuth();
  const { data, error, refresh, refreshing, reload } = useData(() => api('/tables'), [], ['orders:changed']);
  const [blockId, setBlockId] = useState(null);

  useEffect(() => { if (data && data.length && !data.find((b) => b.id === blockId)) setBlockId(data[0].id); }, [data]); // eslint-disable-line

  const block = data?.find((b) => b.id === blockId);
  const tables = useMemo(() => {
    const list = block ? [...block.tables] : [];
    while (list.length % COLS) list.push({ id: `pad${list.length}`, pad: true });
    return list;
  }, [block]);

  const all = (data || []).flatMap((b) => b.tables);
  const counts = {
    free: all.filter((t) => !t.order_id).length,
    mine: all.filter((t) => t.order_id && t.waiter_id === user.id).length,
    ready: all.filter((t) => t.ready_count > 0 && (user.role === 'admin' || t.waiter_id === user.id)).length,
  };

  const open = (t, b) => {
    const mine = t.waiter_id === user.id || user.role === 'admin';
    if (t.order_id && !mine) return showAlert(`${t.number} is taken`, `${t.waiter_name} is serving this table.`);
    haptic();
    navigation.navigate('Order', { table: { id: t.id, number: t.number, block_name: b.name } });
  };

  return (
    <Screen>
      <Header title={`Hi, ${user.name.split(' ')[0]}`} subtitle="Pick a table to start an order" />
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 12 }}>
        <Tag label={`${counts.free} free`} icon="checkmark-outline" />
        <Tag label={`${counts.mine} yours`} icon="person-outline" fg={colors.primary} bg={colors.primarySoft} />
        <Tag label={`${counts.ready} ready to serve`} icon="notifications-outline" fg={colors.success} bg={colors.successSoft} />
      </View>
      {data && <Chips value={blockId} onChange={setBlockId} options={data.map((b) => ({ key: b.id, label: b.name }))} style={{ flexGrow: 0, marginBottom: 12 }} />}
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList
          key={blockId} data={tables} numColumns={COLS} keyExtractor={(t) => String(t.id)}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }} columnWrapperStyle={{ gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty icon="grid-outline" title="No tables in this block" hint="An admin can add tables under Manage." />}
          renderItem={({ item: t }) => {
            if (t.pad) return <View style={{ flex: 1 }} />;
            const mine = t.waiter_id === user.id || user.role === 'admin';
            const l = look(t, mine);
            return (
              <Pressable onPress={() => open(t, block)} accessibilityRole="button"
                accessibilityLabel={`Table ${t.number}, ${l.label}, seats ${t.capacity}`}
                style={({ pressed }) => [{ flex: 1, minHeight: 118, borderRadius: radius.lg, backgroundColor: l.bg, borderWidth: 1.5, borderColor: l.border, padding: 12, justifyContent: 'space-between', ...shadow.card }, pressed && { transform: [{ scale: 0.96 }] }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text s="num" c={l.fg}>{t.number}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Icon name="people-outline" size={15} color={colors.muted} /><Text s="tiny">{t.capacity}</Text></View>
                </View>
                <View>
                  {t.order_id && !mine ? <Text s="tiny" numberOfLines={1} style={{ marginBottom: 4 }}>{t.waiter_name}</Text> : null}
                  <Tag label={l.label} icon={l.icon} fg={l.tagFg} bg={l.tagBg} />
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </Screen>
  );
}
