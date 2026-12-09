import React from 'react';
import { View, ScrollView } from 'react-native';
import { colors, radius } from '../../theme';
import { Text, Icon, Card, Header, Screen } from '../../ui';
import { ENTITIES, ENTITY_ORDER } from '../../entities';

export default function ManageHubScreen({ navigation }) {
  return (
    <Screen>
      <Header title="Manage" subtitle="Set up your restaurant" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10 }}>
        {ENTITY_ORDER.map((key) => {
          const e = ENTITIES[key];
          return (
            <Card key={key} onPress={() => navigation.navigate('ManageList', { entity: key })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
              <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={e.icon} size={24} color={colors.primary} /></View>
              <View style={{ flex: 1 }}><Text s="h2">{e.title}</Text><Text s="small">{e.hint}</Text></View>
              <Icon name="chevron-forward" size={20} color={colors.faint} />
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
