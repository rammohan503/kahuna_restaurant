import React, { useEffect, useState } from 'react';
import { View, FlatList, Pressable, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../../theme';
import { Text, Icon, Card, Header, Screen, Sheet, Input, Button, Chips, Switch, Tag, Loading, ErrorState, Empty, haptic, showAlert } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { ENTITIES } from '../../entities';

export default function ManageListScreen({ route, navigation }) {
  const ent = ENTITIES[route.params.entity];
  const insets = useSafeAreaInsets();
  const { data, error, refresh, refreshing, reload } = useData(() => api(ent.path), [ent.path]);
  const [lookups, setLookups] = useState({});
  const [form, setForm] = useState(null); // { id?, values }
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const need = [...new Set(ent.fields.map((f) => f.optionsFrom).filter(Boolean))];
    Promise.all(need.map((k) => api(ENTITIES[k].path).then((rows) => [k, rows.filter((r) => r.active !== 0).map((r) => ({ key: r.id, label: ENTITIES[k].label(r) }))])))
      .then((pairs) => setLookups(Object.fromEntries(pairs))).catch(() => {});
  }, [ent]);

  const openNew = () => setForm({ values: Object.fromEntries(ent.fields.filter((f) => f.def !== undefined).map((f) => [f.key, f.def])) });
  const openEdit = (r) => setForm({ id: r.id, values: Object.fromEntries(ent.fields.map((f) => [f.key, f.type === 'password' ? '' : r[f.key] ?? (f.type === 'switch' ? false : '')])) });
  const set = (k, v) => setForm((f) => ({ ...f, values: { ...f.values, [k]: v } }));

  const save = async () => {
    const v = form.values;
    for (const f of ent.fields) {
      if (f.showIf && !f.showIf(v)) continue;
      if (f.type === 'password') { if (!form.id && !v.password) return showAlert('Missing password', 'Set a password of at least 6 characters.'); continue; }
      if (f.type === 'switch' || f.optional) continue;
      if (v[f.key] === undefined || v[f.key] === '' || v[f.key] === null) return showAlert('Missing detail', `Fill in "${f.label}".`);
    }
    const body = { ...v };
    ent.fields.forEach((f) => {
      if (f.type === 'number' && body[f.key] !== '' && body[f.key] != null) body[f.key] = Number(body[f.key]);
      if (f.showIf && !f.showIf(v)) delete body[f.key];
    });
    if (form.id && !body.password) delete body.password;
    setSaving(true);
    try {
      await api(form.id ? `${ent.path}/${form.id}` : ent.path, { method: form.id ? 'PUT' : 'POST', body });
      haptic('success'); setForm(null); reload();
    } catch (e) { showAlert("Couldn't save", e.message); }
    setSaving(false);
  };

  return (
    <Screen>
      <Header title={ent.title} subtitle={ent.hint} onBack={() => navigation.goBack()} />
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList
          data={data} keyExtractor={(r) => String(r.id)} contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, paddingBottom: insets.bottom + 100, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
          ListEmptyComponent={<Empty icon={ent.icon} title={`No ${ent.title.toLowerCase()} yet`} hint={`Add your first ${ent.singular} with the button below.`} />}
          renderItem={({ item: r }) => (
            <Card onPress={() => openEdit(r)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }, r.active === 0 && { opacity: 0.55 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text s="h2">{ent.label(r)}</Text>
                {ent.sub(r) ? <Text s="small">{ent.sub(r)}</Text> : null}
              </View>
              {r.active === 0 ? <Tag label="Inactive" icon="pause-outline" /> : null}
              <Icon name="create-outline" size={20} color={colors.faint} />
            </Card>
          )}
        />
      )}
      <Pressable onPress={openNew} accessibilityRole="button" accessibilityLabel={`Add ${ent.singular}`}
        style={({ pressed }) => [{ position: 'absolute', right: 20, bottom: insets.bottom + 20, height: 58, paddingHorizontal: 22, borderRadius: 29, backgroundColor: colors.accent, flexDirection: 'row', alignItems: 'center', gap: 8, ...shadow.float }, pressed && { opacity: 0.9 }]}>
        <Icon name="add" size={24} color={colors.ink} /><Text s="h2">Add {ent.singular}</Text>
      </Pressable>

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? `Edit ${ent.singular}` : `New ${ent.singular}`}
        footer={<Button title="Save" icon="checkmark" onPress={save} loading={saving} />}>
        {form && ent.fields.filter((f) => !f.showIf || f.showIf(form.values)).map((f) => {
          const v = form.values[f.key];
          if (f.type === 'switch') return (
            <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginBottom: 10 }}>
              <Text s="bodyMd">{f.label}</Text><Switch value={!!v} onValueChange={(x) => set(f.key, x)} />
            </View>
          );
          if (f.type === 'select') return (
            <View key={f.key} style={{ marginBottom: 14 }}>
              <Text s="small" c={colors.text} style={{ marginBottom: 6, fontFamily: 'PlusJakartaSans_600SemiBold' }}>{f.label}</Text>
              <Chips value={v} onChange={(x) => set(f.key, x)} options={f.options || lookups[f.optionsFrom] || []} style={{ marginHorizontal: -16 }} />
            </View>
          );
          return (
            <Input key={f.key} label={f.label} value={v == null ? '' : String(v)} onChangeText={(x) => set(f.key, x)}
              keyboardType={f.type === 'number' ? 'decimal-pad' : 'default'} secureTextEntry={f.type === 'password'}
              autoCapitalize={f.key === 'username' || f.type === 'password' ? 'none' : 'sentences'} autoCorrect={false}
              placeholder={f.type === 'password' && form.id ? f.onlyHint : f.placeholder} />
          );
        })}
      </Sheet>
    </Screen>
  );
}
