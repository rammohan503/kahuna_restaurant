import React, { useMemo, useState } from 'react';
import { View, FlatList, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../../theme';
import { Text, Icon, Card, Header, Screen, Chips, Segmented, Input, Button, Stepper, StatusPill, Tag, VegDot, Loading, ErrorState, Empty, Sheet, IconButton, haptic, showAlert } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { money } from '../../format';

const ORDER_OF = { ready: 0, preparing: 1, pending: 2, served: 3, cancelled: 4 };

export default function OrderScreen({ route, navigation }) {
  const { table } = route.params;
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const menu = useData(() => api('/menu'), [], ['menu:changed']);
  const order = useData(() => api(`/orders/table/${table.id}`), [table.id], ['orders:changed']);

  const [seg, setSeg] = useState('menu');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState({});
  const [sheet, setSheet] = useState(false);
  const [sending, setSending] = useState(false);

  const o = order.data;
  const locked = !!o && user.role === 'waiter' && o.waiter_id !== user.id;
  const items = menu.data?.items || [];
  const byId = useMemo(() => Object.fromEntries(items.map((i) => [i.id, i])), [items]);

  const shown = items.filter((i) => (cat === 'all' || i.category_id === cat) && i.name.toLowerCase().includes(q.trim().toLowerCase()));
  const lines = Object.entries(cart).filter(([, v]) => v.qty > 0).map(([id, v]) => ({ item: byId[id], ...v })).filter((l) => l.item);
  const cartCount = lines.reduce((a, l) => a + l.qty, 0);
  const cartTotal = lines.reduce((a, l) => a + l.qty * l.item.price, 0);

  const setQty = (id, qty) => setCart((c) => ({ ...c, [id]: { ...(c[id] || {}), qty: Math.max(0, qty) } }));
  const setNote = (id, notes) => setCart((c) => ({ ...c, [id]: { ...(c[id] || { qty: 1 }), notes } }));

  const send = async () => {
    setSending(true);
    try {
      await api('/orders', { method: 'POST', body: { table_id: table.id, items: lines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty, notes: l.notes })) } });
      haptic('success');
      setCart({}); setSheet(false); setSeg('order');
      order.reload();
    } catch (e) { showAlert("Couldn't send the order", e.message); menu.reload(); }
    setSending(false);
  };

  const act = async (path, errTitle) => { try { await api(path, { method: 'POST' }); haptic('success'); order.reload(); } catch (e) { showAlert(errTitle, e.message); } };

  const active = (o?.items || []).filter((i) => i.status !== 'cancelled');
  const readyN = active.filter((i) => i.status === 'ready').length;
  const cookingN = active.filter((i) => ['pending', 'preparing'].includes(i.status)).length;
  const sorted = [...(o?.items || [])].sort((a, b) => ORDER_OF[a.status] - ORDER_OF[b.status] || a.id - b.id);
  const total = active.reduce((a, i) => a + i.price * i.quantity, 0);

  const groups = lines.reduce((g, l) => { (g[l.item.kitchen_name] = g[l.item.kitchen_name] || []).push(l); return g; }, {});

  return (
    <Screen>
      <Header title={`Table ${table.number}`} subtitle={table.block_name} onBack={() => navigation.goBack()} />
      <Segmented value={seg} onChange={setSeg} style={{ marginBottom: 12 }}
        options={[{ key: 'menu', label: 'Menu' }, { key: 'order', label: 'Running order', badge: readyN || active.length || null, badgeColor: readyN ? colors.success : undefined }]} />

      {locked ? (
        <View style={{ marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.accentSoft, flexDirection: 'row', gap: 8 }}>
          <Icon name="lock-closed-outline" size={18} color={colors.accentDark} />
          <Text s="small" c={colors.accentDark} style={{ flex: 1 }}>{o.waiter_name} is serving this table. You can view it but not change it.</Text>
        </View>
      ) : null}

      {seg === 'menu' ? (
        <>
          <View style={{ paddingHorizontal: 16 }}>
            <Input icon="search-outline" placeholder="Search dishes" value={q} onChangeText={setQ} style={{ marginBottom: 10 }}
              right={q ? <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search"><Icon name="close-circle" size={20} color={colors.faint} /></Pressable> : null} />
          </View>
          {menu.data && <Chips value={cat} onChange={setCat} style={{ flexGrow: 0, marginBottom: 8 }} options={[{ key: 'all', label: 'All' }, ...menu.data.categories.map((c) => ({ key: c.id, label: c.name }))]} />}
          {!menu.data && !menu.error ? <Loading /> : menu.error && !menu.data ? <ErrorState message={menu.error} onRetry={menu.reload} /> : (
            <FlatList
              data={shown} keyExtractor={(i) => String(i.id)} keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 16, paddingBottom: cartCount ? 120 : 24, gap: 10 }}
              ListEmptyComponent={<Empty icon="search-outline" title="No dishes found" hint="Try a different word or category." />}
              renderItem={({ item: i }) => {
                const qty = cart[i.id]?.qty || 0;
                return (
                  <Card style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }, !i.available && { opacity: 0.55 }]}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><VegDot veg={!!i.is_veg} /><Text s="h2" numberOfLines={2} style={{ flex: 1 }}>{i.name}</Text></View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Text s="bodyMd" c={colors.primary}>{money(i.price)}</Text>
                        <Tag label={i.kitchen_name} icon="flame-outline" />
                      </View>
                    </View>
                    {!i.available ? <Tag label="Sold out" icon="ban-outline" fg={colors.danger} bg={colors.dangerSoft} />
                      : locked ? null
                      : qty > 0 ? <Stepper value={qty} onChange={(n) => setQty(i.id, n)} />
                      : <Button title="Add" icon="add" small variant="soft" onPress={() => setQty(i.id, 1)} />}
                  </Card>
                );
              }}
            />
          )}
          {cartCount > 0 && (
            <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={`Review ${cartCount} items, ${money(cartTotal)}`}
              style={({ pressed }) => [{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 12, minHeight: 64, borderRadius: radius.lg, backgroundColor: colors.primaryDark, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12, ...shadow.float }, pressed && { opacity: 0.92 }]}>
              <View style={{ minWidth: 34, height: 34, borderRadius: 17, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Text s="h2" c={colors.ink}>{cartCount}</Text></View>
              <View style={{ flex: 1 }}><Text s="h2" c="#fff">Review order</Text><Text s="small" c="rgba(255,255,255,0.75)">{money(cartTotal)} before tax</Text></View>
              <Icon name="arrow-forward" size={22} color="#fff" />
            </Pressable>
          )}
        </>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12, paddingBottom: insets.bottom + 24 }}>
          {!o ? (
            <Empty icon="receipt-outline" title="Nothing ordered yet" hint="Add dishes from the Menu tab and send them to the kitchen."
              action={<Button title="Open menu" icon="restaurant-outline" small variant="soft" onPress={() => setSeg('menu')} />} />
          ) : (
            <>
              <Card style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text s="small">Running total (before tax)</Text><Text s="h1">{money(total)}</Text>
                </View>
                <Text s="small">{cookingN} cooking · {readyN} ready · {active.filter((i) => i.status === 'served').length} served</Text>
              </Card>
              {sorted.map((i) => (
                <Card key={i.id} style={[{ padding: 14, gap: 8 }, i.status === 'ready' && { borderWidth: 1.5, borderColor: colors.success }, i.status === 'cancelled' && { opacity: 0.5 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ minWidth: 42, height: 42, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text s="h2" c={colors.primary}>{i.quantity}×</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text s="h2" style={i.status === 'cancelled' ? { textDecorationLine: 'line-through' } : null}>{i.name}</Text>
                      <Text s="small">{i.kitchen_name}{i.notes ? ` · ${i.notes}` : ''}</Text>
                    </View>
                    <StatusPill status={i.status} />
                  </View>
                  {!locked && i.status === 'ready' ? <Button title="Mark as served" icon="checkmark-done-outline" variant="success" small onPress={() => act(`/orders/items/${i.id}/served`, "Couldn't update")} /> : null}
                  {!locked && i.status === 'pending' ? <Button title="Remove item" icon="trash-outline" variant="danger" small onPress={() => showAlert('Remove this item?', `${i.quantity}× ${i.name} will be taken off the kitchen list.`, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => act(`/orders/items/${i.id}/cancel`, "Couldn't remove") }])} /> : null}
                </Card>
              ))}
              {!locked && (
                <View style={{ gap: 10, marginTop: 4 }}>
                  {readyN > 1 ? <Button title={`Serve all ${readyN} ready items`} icon="checkmark-done-outline" variant="success" onPress={() => act(`/orders/${o.id}/serve-ready`, "Couldn't update")} /> : null}
                  {active.length === 0 ? <Button title="Cancel empty order" icon="close-circle-outline" variant="danger" onPress={() => act(`/orders/${o.id}/cancel`, "Couldn't cancel")} />
                    : <Button title="Bill and close table" icon="receipt-outline" variant="accent" disabled={cookingN > 0 && user.role !== 'admin'}
                        onPress={() => navigation.navigate('Bill', { orderId: o.id, label: `${table.block_name} ${table.number}` })} />}
                  {cookingN > 0 && user.role !== 'admin' && active.length > 0 ? <Text s="small" style={{ textAlign: 'center' }}>You can bill once the kitchen has finished everything.</Text> : null}
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      <Sheet visible={sheet} onClose={() => setSheet(false)} title={`Order for ${table.number}`}
        footer={<Button title={`Send to kitchen · ${money(cartTotal)}`} icon="send" onPress={send} loading={sending} disabled={!cartCount} />}>
        {Object.entries(groups).map(([kitchen, ls]) => (
          <View key={kitchen} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}><Icon name="flame-outline" size={16} color={colors.accentDark} /><Text s="small" c={colors.accentDark} style={{ fontFamily: 'PlusJakartaSans_700Bold' }}>Goes to {kitchen}</Text></View>
            {ls.map((l) => (
              <View key={l.item.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <VegDot veg={!!l.item.is_veg} />
                  <View style={{ flex: 1 }}><Text s="bodyMd">{l.item.name}</Text><Text s="small">{money(l.item.price * l.qty)}</Text></View>
                  <Stepper value={l.qty} onChange={(n) => setQty(l.item.id, n)} />
                </View>
                <Input placeholder="Note for the cook (optional), e.g. less spicy" value={l.notes || ''} onChangeText={(t) => setNote(l.item.id, t)} maxLength={120} style={{ marginBottom: 0 }} />
              </View>
            ))}
          </View>
        ))}
      </Sheet>
    </Screen>
  );
}
