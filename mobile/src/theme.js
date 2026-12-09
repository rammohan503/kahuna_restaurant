// Design tokens. Palette: deep petrol (trust, calm under pressure) + saffron (warm, appetite, "act now").
// Status colours always pair with an icon and a text label so meaning never relies on colour alone.
export const colors = {
  ink: '#13262B', text: '#1E3238', muted: '#5B6B70', faint: '#8B9A9E',
  bg: '#F3F6F5', surface: '#FFFFFF', border: '#E1E8E6', line: '#EDF1F0',
  primary: '#14606B', primaryDark: '#0F4650', primarySoft: '#E2EFF0',
  accent: '#F2A62B', accentDark: '#8A5A06', accentSoft: '#FDF1D9',
  success: '#12805C', successSoft: '#E0F4EB',
  danger: '#B83232', dangerSoft: '#FBE8E8',
  slate: '#556A71', slateSoft: '#E9EEEF',
  veg: '#1E9E4A', nonveg: '#C23B2B',
};

export const font = {
  regular: 'PlusJakartaSans_400Regular', medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold', bold: 'PlusJakartaSans_700Bold', extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const shadow = {
  card: { shadowColor: '#13262B', shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  float: { shadowColor: '#13262B', shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
};

export const type = {
  display: { fontFamily: font.extrabold, fontSize: 30, lineHeight: 36, color: colors.ink },
  h1: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
  h2: { fontFamily: font.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  bodyMd: { fontFamily: font.medium, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: colors.muted },
  tiny: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16, color: colors.muted },
  num: { fontFamily: font.extrabold, fontSize: 24, lineHeight: 30, color: colors.ink },
};

export const statusMeta = {
  pending: { label: 'Waiting', icon: 'time-outline', fg: colors.slate, bg: colors.slateSoft },
  preparing: { label: 'Cooking', icon: 'flame-outline', fg: colors.accentDark, bg: colors.accentSoft },
  ready: { label: 'Ready', icon: 'checkmark-circle-outline', fg: colors.success, bg: colors.successSoft },
  served: { label: 'Served', icon: 'restaurant-outline', fg: colors.primary, bg: colors.primarySoft },
  cancelled: { label: 'Removed', icon: 'close-circle-outline', fg: colors.danger, bg: colors.dangerSoft },
};
