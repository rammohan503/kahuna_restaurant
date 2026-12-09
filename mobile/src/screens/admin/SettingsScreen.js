import React, { useEffect, useState } from 'react';
import { View, ScrollView } from 'react-native';
import { colors } from '../../theme';
import { Text, Icon, Card, Header, Screen, Input, Button, Chips, Switch, Loading, ErrorState, haptic, showAlert } from '../../ui';
import { api } from '../../api';
import { AccountSection } from '../ProfileScreen';

export default function SettingsScreen() {
  const [s, setS] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const load = () => api('/admin/settings').then((r) => { setS({ ...r, gst_enabled: r.gst_enabled === '1' }); setError(null); }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      await api('/admin/settings', { method: 'PUT', body: { ...s, gst_rate: Number(s.gst_rate), service_charge_pct: Number(s.service_charge_pct || 0) } });
      haptic('success'); showAlert('Saved', 'New bills will use these settings.');
    } catch (e) { showAlert("Couldn't save", e.message); }
    setSaving(false);
  };

  return (
    <Screen>
      <Header title="Settings" subtitle="Bill details, GST and your account" />
      {!s && !error ? <Loading /> : error && !s ? <ErrorState message={error} onRetry={load} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Card>
            <Text s="h2" style={{ marginBottom: 12 }}>Restaurant on the bill</Text>
            <Input label="Name" value={s.restaurant_name} onChangeText={(v) => set('restaurant_name', v)} />
            <Input label="Address" value={s.address} onChangeText={(v) => set('address', v)} multiline />
            <Input label="GSTIN" value={s.gstin} onChangeText={(v) => set('gstin', v.toUpperCase())} autoCapitalize="characters" maxLength={15} />
            <Input label="FSSAI licence no." value={s.fssai} onChangeText={(v) => set('fssai', v)} keyboardType="number-pad" style={{ marginBottom: 0 }} />
          </Card>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <View style={{ flex: 1 }}><Text s="h2">Charge GST</Text><Text s="small">Shown as CGST and SGST on the bill</Text></View>
              <Switch value={s.gst_enabled} onValueChange={(v) => set('gst_enabled', v)} />
            </View>
            {s.gst_enabled && (
              <View style={{ marginTop: 10 }}>
                <Input label="Default GST rate (%)" keyboardType="decimal-pad" value={String(s.gst_rate)} onChangeText={(v) => set('gst_rate', v)} />
                <Text s="small" style={{ marginBottom: 6, fontFamily: 'PlusJakartaSans_600SemiBold', color: colors.text }}>Menu prices</Text>
                <Chips value={s.price_mode} onChange={(v) => set('price_mode', v)} style={{ marginHorizontal: -16, marginBottom: 14 }} options={[{ key: 'exclusive', label: 'GST added on top' }, { key: 'inclusive', label: 'GST included' }]} />
                <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.accentSoft, padding: 12, borderRadius: 12 }}>
                  <Icon name="information-circle-outline" size={20} color={colors.accentDark} />
                  <Text s="small" c={colors.accentDark} style={{ flex: 1 }}>5% is the usual suggested rate for restaurants without input tax credit. Rates depend on your registration, so confirm with your accountant before going live. You can set a different rate for a single dish under Manage > Menu items.</Text>
                </View>
              </View>
            )}
          </Card>
          <Card>
            <Input label="Service charge (%)" keyboardType="decimal-pad" value={String(s.service_charge_pct)} onChangeText={(v) => set('service_charge_pct', v)} style={{ marginBottom: 4 }} />
            <Text s="small">Set to 0 to turn it off.</Text>
          </Card>
          <Button title="Save settings" icon="checkmark" onPress={save} loading={saving} />
          <Text s="h2" style={{ marginTop: 10 }}>Your account</Text>
          <AccountSection />
        </ScrollView>
      )}
    </Screen>
  );
}
