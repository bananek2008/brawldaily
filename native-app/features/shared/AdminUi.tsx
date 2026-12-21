import React from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const AdminPalette = {
  bg: '#0B0813',
  surface: '#181322',
  surface2: '#221B2E',
  surface3: '#2B2238',
  line: '#3A304A',
  text: '#F9F6FF',
  muted: '#AEA6BE',
  blue: '#4D86FF',
  gold: '#FFC83D',
  green: '#59D69B',
  red: '#FF687D',
};

export function AdminCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function AdminSectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionHeading}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function AdminInput({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  editable = true,
  secure = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secure?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'url';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  editable?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={AdminPalette.muted}
        secureTextEntry={secure}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        editable={editable}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.inputMultiline, !editable && styles.inputDisabled]}
      />
    </View>
  );
}

export function AdminButton({
  title,
  onPress,
  kind = 'primary',
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'success';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        kind === 'secondary' && styles.buttonSecondary,
        kind === 'danger' && styles.buttonDanger,
        kind === 'success' && styles.buttonSuccess,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={[
        styles.buttonText,
        kind !== 'primary' && styles.buttonTextSecondary,
        kind === 'danger' && styles.buttonTextDanger,
        kind === 'success' && styles.buttonTextSuccess,
      ]}>{title}</Text>
    </Pressable>
  );
}

export function AdminChoice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<string | { value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chips}>
        {options.map((entry) => {
          const option = typeof entry === 'string' ? { value: entry, label: entry } : entry;
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function AdminFact({ label, value, accent = false }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={[styles.factValue, accent && { color: AdminPalette.gold }]}>{String(value)}</Text>
    </View>
  );
}

export function AdminRow({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function AdminImage({ uri }: { uri?: string | null }) {
  if (!uri) return null;
  return <Image source={{ uri }} resizeMode="contain" style={styles.image} />;
}

export function AdminNotice({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'warning' | 'success' }) {
  return (
    <View style={[
      styles.notice,
      tone === 'warning' && styles.noticeWarning,
      tone === 'success' && styles.noticeSuccess,
    ]}>
      <Text style={styles.noticeText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AdminPalette.line,
    backgroundColor: AdminPalette.surface,
    marginBottom: 12,
  },
  sectionTitle: { gap: 4, marginBottom: 2 },
  sectionHeading: { color: AdminPalette.text, fontSize: 15, fontWeight: '900' },
  subtitle: { color: AdminPalette.muted, fontSize: 11, lineHeight: 16 },
  field: { gap: 6 },
  fieldLabel: { color: AdminPalette.muted, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  input: {
    minHeight: 44,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: AdminPalette.line,
    backgroundColor: AdminPalette.surface2,
    color: AdminPalette.text,
    fontSize: 13,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  inputDisabled: { opacity: 0.6 },
  button: {
    minHeight: 42,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AdminPalette.blue,
  },
  buttonSecondary: { backgroundColor: AdminPalette.surface2, borderWidth: 1, borderColor: AdminPalette.line },
  buttonDanger: { backgroundColor: '#512333', borderColor: '#884056' },
  buttonSuccess: { backgroundColor: '#164A3A', borderColor: '#28765C' },
  buttonDisabled: { opacity: 0.42 },
  buttonPressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  buttonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  buttonTextSecondary: { color: AdminPalette.text },
  buttonTextDanger: { color: '#FFD4DC' },
  buttonTextSuccess: { color: '#C8F6E2' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: AdminPalette.line,
    backgroundColor: AdminPalette.surface2,
  },
  chipActive: { backgroundColor: '#1C3C72', borderColor: AdminPalette.blue },
  chipText: { color: AdminPalette.muted, fontSize: 10, fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  fact: { flex: 1, minWidth: 90, borderRadius: 12, padding: 11, borderWidth: 1, borderColor: AdminPalette.line, backgroundColor: AdminPalette.surface2, gap: 4 },
  factLabel: { color: AdminPalette.muted, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  factValue: { color: AdminPalette.text, fontSize: 16, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: AdminPalette.line },
  rowTitle: { color: AdminPalette.text, fontSize: 12, fontWeight: '800' },
  rowDetail: { color: AdminPalette.muted, fontSize: 10, marginTop: 3 },
  image: { width: '100%', height: 145, borderRadius: 12, backgroundColor: AdminPalette.surface2 },
  notice: { borderWidth: 1, borderColor: '#31558E', backgroundColor: '#14284B', padding: 11, borderRadius: 12 },
  noticeWarning: { borderColor: '#8D6724', backgroundColor: '#3A2D16' },
  noticeSuccess: { borderColor: '#28765C', backgroundColor: '#164A3A' },
  noticeText: { color: AdminPalette.text, fontSize: 11, lineHeight: 16 },
});
