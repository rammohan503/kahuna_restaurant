import React, { useState } from 'react';
import { View, ScrollView, Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '../../theme';
import { Text, Icon, Card, Header, Screen, Chips, Button, Input, Row, Loading, ErrorState, haptic, showAlert } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { useAuth } from '../../auth';
import { money } from '../../format';

const MODES = [{ key: 'cash', label: 'Cash' }, { key: 'card', label: 'Card' }, { key: 'upi', label: 'UPI' }];

function receiptHtml(r) {
  const b = r.bill;
  const rows = b.lines.map((l) => `<tr><td>${l.quantity} x ${l.name}</td><td class="r">${money(l.amount)}</td></tr>`).join('');
  const taxes = b.taxes.map((t) => `<tr><td>CGST ${t.rate / 2}%</td><td class="r">${money(t.cgst)}</td></tr><tr><td>SGST ${t.rate / 2}%</td><td class="r">${money(t.sgst)}</td></tr>`).join('');
  return `<html><head><meta name="viewport" content="width=device-width"/><style>
    body{font-family:-apple-system,Helvetica,Arial,sans-serif;padding:24px;color:#13262B;max-width:380px;margin:auto}
    h1{font-size:20px;margin:0;text-align:center}p{margin:2px 0;text-align:center;font-size:12px;color:#556}
    table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}td{padding:4px 0}.r{text-align:right}
    .line td{border-top:1px dashed #999;padding-top:8px}.tot td{font-size:17px;font-weight:700;border-top:2px solid #13262B;padding-top:8px}
  </style></head><body>
    <h1>${r.business.name}</h1><p>${r.business.address || ''}</p>
    ${r.business.gstin ? `<p>GSTIN: ${r.business.gstin}</p>` : ''}${r.business.fssai ? `<p>FSSAI: ${r.business.fssai}</p>` : ''}
    <p style="margin-top:10px">Bill ${r.bill_no} · ${new Date(r.paid_at).toLocaleString('en-IN')}</p>
    <p>Table ${r.order.block_name} ${r.order.table_number} · Served by ${r.order.waiter_name}</p>
    <table>${rows}
      <tr class="line"><td>${b.price_mode === 'inclusive' && b.gst_enabled ? 'Items (incl. GST)' : 'Subtotal'}</td><td class="r">${money(b.subtotal)}</td></tr>
      ${b.discount ? `<tr><td>Discount</td><td class="r">-${money(b.discount)}</td></tr>` : ''}
      ${b.service_charge ? `<tr><td>Service charge ${b.service_charge_pct}%</td><td class="r">${money(b.service_charge)}</td></tr>` : ''}
      ${taxes}${b.round_off ? `<tr><td>Round off</td><td class="r">${b.round_off > 0 ? '+' : ''}${b.round_off.toFixed(2)}</td></tr>` : ''}
      <tr class="tot"><td>Total</td><td class="r">${money(b.total)}</td></tr>
      <tr><td>Paid by</td><td class="r">${r.payment_mode.toUpperCase()}</td></tr>
    </table><p style="margin-top:18px">Thank you. Visit again!</p></body></html>`;
}

export default function BillScreen({ route, navigation }) {
  const { orderId, label } = route.params;
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('cash');
  const [discount, setDiscount] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const disc = user.role === 'admin' ? Number(discount) || 0 : 0;
  const { data, error, reload } = useData(() => api(`/orders/${orderId}/bill-preview?discount=${disc}`), [orderId, disc]);

  const pay = async () => {
    setBusy(true);
    try {
      const r = await api(`/orders/${orderId}/checkout`, { method: 'POST', body: { payment_mode: mode, discount: disc } });
      haptic('success');
      setReceipt(r);
    } catch (e) { showAlert("Couldn't close the table", e.message); }
    setBusy(false);
  };
  const share = async () => {
    try {
      if (Platform.OS === 'web') {
        await Print.printAsync({ html: receiptHtml(receipt) });
        return;
      }
      const { uri } = await Print.printToFileAsync({ html: receiptHtml(receipt) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Bill ${receipt.bill_no}` });
    } catch (e) { showAlert("Couldn't create the PDF", e.message); }
  };
  const print = async () => { try { await Print.printAsync({ html: receiptHtml(receipt) }); } catch {} };

  if (receipt) {
    return (
      <Screen>
        <Header title="Paid" subtitle={label} />
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
          <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}>
            <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.successSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name="checkmark" size={40} color={colors.success} /></View>
            <Text s="h1">{money(receipt.bill.total)} received</Text>
            <Text s="small">{receipt.bill_no} · {receipt.payment_mode.toUpperCase()}</Text>
            <Text s="small">Table {label} is free again.</Text>
          </Card>
          <Button title="Share receipt (PDF)" icon="share-outline" variant="soft" onPress={share} />
          <Button title="Print receipt" icon="print-outline" variant="ghost" onPress={print} />
          <Button title="Back to tables" icon="grid-outline" onPress={() => navigation.popToTop()} />
        </ScrollView>
      </Screen>
    );
  }

  const b = data?.bill;
  return (
    <Screen>
      <Header title="Bill" subtitle={label} onBack={() => navigation.goBack()} />
      {!data && !error ? <Loading /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
          <Card>
            <Text s="h2" style={{ marginBottom: 8 }}>{data.business.name}</Text>
            {b.lines.map((l, i) => <Row key={i} label={`${l.quantity} × ${l.name}`} value={money(l.amount)} />)}
            <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 8 }} />
            <Row label={b.price_mode === 'inclusive' && b.gst_enabled ? 'Items (GST included)' : 'Subtotal'} value={money(b.subtotal)} />
            {b.discount > 0 && <Row label="Discount" value={`-${money(b.discount)}`} color={colors.success} />}
            {b.service_charge > 0 && <Row label={`Service charge ${b.service_charge_pct}%`} value={money(b.service_charge)} />}
            {b.taxes.map((t) => (
              <View key={t.rate}><Row label={`CGST ${t.rate / 2}%`} value={money(t.cgst)} /><Row label={`SGST ${t.rate / 2}%`} value={money(t.sgst)} /></View>
            ))}
            {b.round_off !== 0 && <Row label="Round off" value={`${b.round_off > 0 ? '+' : '-'}${money(Math.abs(b.round_off))}`} />}
            <View style={{ height: 1, backgroundColor: colors.ink, marginVertical: 8 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text s="h1">Total</Text><Text s="display">{money(b.total)}</Text>
            </View>
          </Card>
          {user.role === 'admin' && <Input label="Discount (₹)" icon="pricetag-outline" keyboardType="numeric" value={discount} onChangeText={setDiscount} placeholder="0" style={{ marginBottom: 0 }} />}
          <View>
            <Text s="small" style={{ marginBottom: 8, marginHorizontal: 2 }}>How did the guest pay?</Text>
            <Chips value={mode} onChange={setMode} options={MODES} style={{ marginHorizontal: -16 }} />
          </View>
          {data.unfinished > 0 && <Text s="small" c={colors.accentDark} style={{ textAlign: 'center' }}>{data.unfinished} item(s) are still in the kitchen. They will be marked served.</Text>}
          <Button title={`Collect ${money(b.total)} and close table`} icon="cash-outline" variant="accent" onPress={pay} loading={busy} />
        </ScrollView>
      )}
    </Screen>
  );
}
