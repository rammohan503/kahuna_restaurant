import React, { useState } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { colors } from '../../theme';
import { Text, Icon, Card, Header, Screen, Segmented, Loading, ErrorState, Empty } from '../../ui';
import { useData } from '../../hooks';
import { api } from '../../api';
import { money } from '../../format';

const Kpi = ({ label, value, icon, fg = colors.primary, bg = colors.primarySoft }) => (
  <Card style={{ flex: 1, padding: 14, gap: 8, minWidth: '45%' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} color={fg} /></View>
      <Text s="small" style={{ flex: 1 }}>{label}</Text>
    </View>
    <Text s="num">{value}</Text>
  </Card>
);

const Bar = ({ label, value, max, text }) => (
  <View style={{ gap: 4 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text s="bodyMd" numberOfLines={1} style={{ flex: 1 }}>{label}</Text><Text s="bodyMd">{text}</Text></View>
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.line }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(4, (value / (max || 1)) * 100)}%`, backgroundColor: colors.primary }} /></View>
  </View>
);

export default function ReportsScreen() {
  const [range, setRange] = useState('today');
  const { data: d, error, refresh, refreshing, reload } = useData(() => api(`/admin/reports?range=${range}`), [range], ['orders:changed']);
  const maxDay = Math.max(...(d?.daily.map((x) => x.revenue) || [1]), 1);
  return (
    <Screen>
      <Header title="Reports" subtitle="Sales, GST and best sellers" />
      <Segmented value={range} onChange={setRange} style={{ marginBottom: 12 }} options={[{ key: 'today', label: 'Today' }, { key: '7d', label: '7 days' }, { key: '30d', label: '30 days' }]} />
      {!d && !error ? <Loading /> : error && !d ? <ErrorState message={error} onRetry={reload} /> : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <Kpi label="Revenue" value={money(d.revenue)} icon="cash-outline" />
            <Kpi label="Bills" value={d.bills} icon="receipt-outline" fg={colors.accentDark} bg={colors.accentSoft} />
            <Kpi label="GST collected" value={money(d.gst)} icon="document-text-outline" fg={colors.slate} bg={colors.slateSoft} />
            <Kpi label="Average bill" value={money(d.avg_bill)} icon="trending-up-outline" fg={colors.success} bg={colors.successSoft} />
          </View>
          {d.bills === 0 ? <Empty icon="stats-chart-outline" title="No sales in this period" hint="Paid bills will show up here." /> : (
            <>
              {d.daily.length > 1 && (
                <Card style={{ gap: 12 }}>
                  <Text s="h2">Revenue by day</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 120 }}>
                    {d.daily.map((x) => (
                      <View key={x.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessibilityLabel={`${x.day}: ${money(x.revenue)}`}>
                        <View style={{ width: '100%', height: Math.max(6, (x.revenue / maxDay) * 96), borderRadius: 6, backgroundColor: colors.primary }} />
                        <Text s="tiny">{x.day.slice(8)}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              )}
              <Card style={{ gap: 12 }}>
                <Text s="h2">Best sellers</Text>
                {d.top_items.map((i) => <Bar key={i.name} label={i.name} value={i.qty} max={d.top_items[0].qty} text={`${i.qty} sold`} />)}
              </Card>
              <Card style={{ gap: 12 }}>
                <Text s="h2">By waiter</Text>
                {d.waiters.map((w) => <Bar key={w.name} label={`${w.name} (${w.bills})`} value={w.revenue} max={d.waiters[0].revenue} text={money(w.revenue)} />)}
              </Card>
              <Card style={{ gap: 12 }}>
                <Text s="h2">By payment type</Text>
                {d.payments.map((p) => <Bar key={p.mode} label={p.mode.toUpperCase()} value={p.revenue} max={Math.max(...d.payments.map((x) => x.revenue))} text={money(p.revenue)} />)}
              </Card>
            </>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}
