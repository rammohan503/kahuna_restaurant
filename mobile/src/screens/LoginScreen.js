import React, { useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../theme';
import { Text, Icon, Input, Button } from '../ui';
import { useAuth } from '../auth';

export default function LoginScreen() {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try { await login(username.trim(), password); } catch (e) { setError(e.message); }
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.primaryDark }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ paddingTop: insets.top + 56, paddingBottom: 70, paddingHorizontal: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
            <Icon name="restaurant" size={32} color={colors.ink} />
          </View>
          <Text s="display" c="#fff">Tabletop</Text>
          <Text s="body" c="rgba(255,255,255,0.78)" style={{ marginTop: 6, maxWidth: 300 }}>Orders go from the table to the right kitchen, and back to you when they are ready.</Text>
        </View>
        <View style={{ flex: 1, backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: insets.bottom + 24, ...shadow.float }}>
          <Text s="h1" style={{ marginBottom: 4 }}>Sign in</Text>
          <Text s="small" style={{ marginBottom: 22 }}>Use the account your admin created for you.</Text>
          <Input label="Username" icon="person-outline" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} textContentType="username" returnKeyType="next" />
          <Input label="Password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry={!show} textContentType="password" returnKeyType="go" onSubmitEditing={submit}
            right={<Pressable onPress={() => setShow(!show)} hitSlop={10} accessibilityLabel={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} /></Pressable>} />
          {error ? (
            <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.dangerSoft, padding: 12, borderRadius: radius.md, marginBottom: 14 }} accessibilityLiveRegion="polite">
              <Icon name="alert-circle-outline" size={20} color={colors.danger} />
              <Text s="small" c={colors.danger} style={{ flex: 1 }}>{error}</Text>
            </View>
          ) : null}
          <Button title="Sign in" icon="log-in-outline" onPress={submit} loading={busy} disabled={!username.trim() || !password} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
