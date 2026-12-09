import React, { useState } from 'react';
import {
  View, Text as RNText, Pressable, TextInput, ActivityIndicator, StyleSheet, ScrollView, Modal,
  KeyboardAvoidingView, Platform, Switch as RNSwitch, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { colors, font, radius, shadow, type, statusMeta } from './theme';

export const haptic = (kind = 'light') => {
  if (Platform.OS === 'web') return Promise.resolve();
  if (kind === 'success') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  if (kind === 'warn') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  return Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

// react-native-web's Alert.alert is a no-op; use browser dialogs on web.
export function showAlert(title, message, buttons) {
  if (Platform.OS !== 'web') return Alert.alert(title, message, buttons);
  const text = message ? `${title}\n\n${message}` : title;
  const action = Array.isArray(buttons) ? buttons.find((b) => b.style !== 'cancel' && b.onPress) : null;
  if (action) {
    if (typeof window !== 'undefined' && window.confirm(text)) action.onPress();
    return;
  }
  if (typeof window !== 'undefined') window.alert(text);
}

export const Icon = ({ name, size = 20, color = colors.text, style }) => <Ionicons name={name} size={size} color={color} style={style} />;

// s = display | h1 | h2 | body | bodyMd | small | tiny | num
export const Text = ({ s = 'body', c, style, ...p }) => <RNText allowFontScaling style={[type[s], c && { color: c }, style]} {...p} />;

export const Screen = ({ children, style }) => <View style={[{ flex: 1, backgroundColor: colors.bg }, style]}>{children}</View>;

export function Header({ title, subtitle, onBack, right, dark }) {
  const insets = useSafeAreaInsets();
  const fg = dark ? '#fff' : colors.ink;
  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }, dark && { backgroundColor: colors.primaryDark }]}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, dark && { backgroundColor: 'rgba(255,255,255,0.14)' }, pressed && { opacity: 0.6 }]}>
          <Icon name="chevron-back" size={22} color={fg} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text s="h1" c={fg} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text s="small" c={dark ? 'rgba(255,255,255,0.75)' : colors.muted} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export const Card = ({ children, style, onPress, ...p }) =>
  onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.985 }] }, style]} {...p}>{children}</Pressable>
  ) : (
    <View style={[styles.card, style]} {...p}>{children}</View>
  );

const BTN = {
  primary: { bg: colors.primary, fg: '#fff' },
  accent: { bg: colors.accent, fg: colors.ink },
  success: { bg: colors.success, fg: '#fff' },
  soft: { bg: colors.primarySoft, fg: colors.primary },
  ghost: { bg: 'transparent', fg: colors.primary, border: colors.border },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
};
export function Button({ title, icon, onPress, variant = 'primary', loading, disabled, small, style }) {
  const v = BTN[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off }} disabled={off}
      onPress={() => { haptic(); onPress && onPress(); }}
      style={({ pressed }) => [
        styles.btn, small && styles.btnSmall, { backgroundColor: v.bg }, v.border && { borderWidth: 1.5, borderColor: v.border },
        off && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }, style,
      ]}>
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Icon name={icon} size={small ? 18 : 20} color={v.fg} /> : null}
          <RNText style={{ fontFamily: font.bold, fontSize: small ? 14 : 16, color: v.fg }}>{title}</RNText>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, color = colors.text, bg = colors.slateSoft, size = 20 }) {
  return (
    <Pressable onPress={() => { haptic(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, { backgroundColor: bg }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Input({ label, icon, error, style, right, ...p }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <Text s="small" c={colors.text} style={{ marginBottom: 6, fontFamily: font.semibold }}>{label}</Text> : null}
      <View style={[styles.input, focus && { borderColor: colors.primary, backgroundColor: '#fff' }, error && { borderColor: colors.danger }]}>
        {icon ? <Icon name={icon} size={20} color={focus ? colors.primary : colors.faint} /> : null}
        <TextInput
          placeholderTextColor={colors.faint} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{ flex: 1, fontFamily: font.medium, fontSize: 16, color: colors.ink, paddingVertical: 0 }} {...p} />
        {right}
      </View>
      {error ? <Text s="small" c={colors.danger} style={{ marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}

export const Tag = ({ label, fg = colors.slate, bg = colors.slateSoft, icon, style }) => (
  <View style={[styles.tag, { backgroundColor: bg }, style]}>
    {icon ? <Icon name={icon} size={13} color={fg} /> : null}
    <RNText style={{ fontFamily: font.semibold, fontSize: 12, color: fg }}>{label}</RNText>
  </View>
);

export const StatusPill = ({ status }) => {
  const m = statusMeta[status] || statusMeta.pending;
  return <Tag label={m.label} fg={m.fg} bg={m.bg} icon={m.icon} />;
};

export const VegDot = ({ veg }) => (
  <View accessibilityLabel={veg ? 'Vegetarian' : 'Non-vegetarian'} style={[styles.veg, { borderColor: veg ? colors.veg : colors.nonveg }]}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: veg ? colors.veg : colors.nonveg }} />
  </View>
);

export function Stepper({ value, onChange, min = 0, max = 50 }) {
  const btn = (icon, onPress, off, label) => (
    <Pressable onPress={() => { haptic(); onPress(); }} disabled={off} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed }) => [styles.stepBtn, off && { opacity: 0.35 }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={20} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('remove', () => onChange(value - 1), value <= min, 'Decrease quantity')}
      <RNText style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink, minWidth: 26, textAlign: 'center' }}>{value}</RNText>
      {btn('add', () => onChange(value + 1), value >= max, 'Increase quantity')}
    </View>
  );
}

export function Chips({ options, value, onChange, style }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={style} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={String(o.key)} onPress={() => { haptic(); onChange(o.key); }} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[styles.chip, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
            {on ? <Icon name="checkmark" size={15} color="#fff" /> : null}
            <RNText style={{ fontFamily: font.semibold, fontSize: 14, color: on ? '#fff' : colors.text }}>{o.label}</RNText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Segmented({ options, value, onChange, style }) {
  return (
    <View style={[styles.seg, style]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable key={o.key} onPress={() => { haptic(); onChange(o.key); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[styles.segItem, on && styles.segOn]}>
            <RNText style={{ fontFamily: font.bold, fontSize: 14, color: on ? colors.primary : colors.muted }}>{o.label}</RNText>
            {o.badge ? <View style={[styles.badge, o.badgeColor && { backgroundColor: o.badgeColor }]}><RNText style={styles.badgeText}>{o.badge}</RNText></View> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export const Empty = ({ icon = 'restaurant-outline', title, hint, action }) => (
  <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
    <View style={styles.emptyIcon}><Icon name={icon} size={30} color={colors.primary} /></View>
    <Text s="h2" style={{ textAlign: 'center' }}>{title}</Text>
    {hint ? <Text s="small" style={{ textAlign: 'center', maxWidth: 280 }}>{hint}</Text> : null}
    {action}
  </View>
);

export const Loading = () => <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator color={colors.primary} size="large" /></View>;

export const ErrorState = ({ message, onRetry }) => (
  <Empty icon="cloud-offline-outline" title="Couldn't load this" hint={message} action={<Button title="Try again" icon="refresh" variant="soft" small onPress={onRetry} />} />
);

export const Switch = (p) => <RNSwitch trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" ios_backgroundColor={colors.border} {...p} />;

export function Sheet({ visible, onClose, title, children, footer }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close"><View style={{ flex: 1, backgroundColor: 'rgba(19,38,43,0.5)' }} /></Pressable>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.handle} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 6 }}>
            <Text s="h1" style={{ flex: 1 }}>{title}</Text>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 460 }} contentContainerStyle={{ padding: 20, paddingTop: 8 }}>{children}</ScrollView>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const Row = ({ label, value, bold, color, style }) => (
  <View style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }, style]}>
    <Text s={bold ? 'h2' : 'body'} c={color}>{label}</Text>
    <Text s={bold ? 'h2' : 'bodyMd'} c={color}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.bg },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 16, ...shadow.card },
  btn: { minHeight: 52, borderRadius: radius.md, paddingHorizontal: 20, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.sm },
  input: { minHeight: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, backgroundColor: '#F8FAF9', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  veg: { width: 16, height: 16, borderWidth: 1.5, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primarySoft, borderRadius: radius.pill, padding: 3 },
  stepBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 5 },
  seg: { flexDirection: 'row', backgroundColor: colors.slateSoft, borderRadius: radius.md, padding: 4, marginHorizontal: 16 },
  segItem: { flex: 1, minHeight: 42, borderRadius: radius.sm, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: '#fff', ...shadow.card },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 10, ...shadow.float },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 12 },
});
