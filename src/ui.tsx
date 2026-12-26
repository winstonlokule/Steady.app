import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleProp, Text as RNText, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { addDays, fmt, MONTHS, today, weekday } from './dates';
import { useApp } from './ctx';

export function T({ style, muted, size = 15, bold, color, ...rest }: TextProps & { muted?: boolean; size?: number; bold?: boolean; color?: string }) {
  const { theme } = useApp();
  return <RNText {...rest} style={[{ color: color ?? (muted ? theme.muted : theme.ink), fontSize: size, fontWeight: bold ? '700' : '400', lineHeight: Math.round(size * 1.4) }, style]} />;
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  return <View style={[{ backgroundColor: theme.surface, borderColor: theme.line, borderWidth: 1, borderRadius: 12, padding: 14, gap: 10 }, style]}>{children}</View>;
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }, style]}>{children}</View>;

export function Button({ title, onPress, kind = 'solid', small, label }: { title: string; onPress: () => void; kind?: 'solid' | 'ghost'; small?: boolean; label?: string }) {
  const { theme } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: kind === 'solid' ? theme.accent : 'transparent', borderColor: theme.accent, borderWidth: 1, borderRadius: 8, paddingVertical: small ? 5 : 10, paddingHorizontal: small ? 10 : 16, opacity: pressed ? 0.7 : 1, alignItems: 'center' })}>
      <T size={small ? 13 : 15} bold color={kind === 'solid' ? theme.onAccent : theme.accent}>{title}</T>
    </Pressable>
  );
}

/** Two taps to destroy something (system alerts are not available on web). */
export function DangerButton({ title, confirm, onPress }: { title: string; confirm: string; onPress: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return <Button small kind={armed ? 'solid' : 'ghost'} title={armed ? confirm : title} onPress={() => { if (armed) { setArmed(false); onPress(); } else setArmed(true); }} />;
}

export function Chip({ title, on, onPress, label }: { title: string; on: boolean; onPress: () => void; label?: string }) {
  const { theme } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} accessibilityLabel={label ?? title} onPress={onPress}
      style={{ borderWidth: 1, borderColor: on ? theme.accent : theme.line, backgroundColor: on ? theme.soft : 'transparent', borderRadius: 99, paddingVertical: 6, paddingHorizontal: 12, minWidth: 40, alignItems: 'center' }}>
      <T size={13} bold={on} color={on ? theme.ink : theme.muted}>{title}</T>
    </Pressable>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  const { theme } = useApp();
  return <TextInput accessibilityLabel={props.placeholder} placeholderTextColor={theme.muted} {...props}
    style={[{ color: theme.ink, backgroundColor: theme.bg, borderColor: theme.line, borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, fontSize: 15, minWidth: 0 } as TextStyle, style]} />;
}

/** Text box that saves when you leave it, so typing is not interrupted by writes. */
export function DraftInput({ value, onCommit, ...props }: Omit<TextInputProps, 'value'> & { value: string; onCommit: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <Input {...props} value={text} onChangeText={setText} onBlur={() => { if (text !== value) onCommit(text); }} />;
}

/** Stays open while you type. Enter (or tapping away) saves it, closes the keyboard and shows the value as a tag; tap the tag to edit. */
export function InlineValue({ value, onCommit, label, placeholder, width = 90, grow = true, keyboardType, unit = '' }: {
  value: string; onCommit: (v: string) => void; label: string; placeholder: string; width?: number; grow?: boolean; keyboardType?: TextInputProps['keyboardType']; unit?: string;
}) {
  const { theme } = useApp();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  useEffect(() => { if (!editing) setText(value); }, [value, editing]);
  if (value && !editing) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Tap to edit`} onPress={() => { setText(value); setEditing(true); }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: theme.good, borderRadius: 8, paddingVertical: 7, paddingHorizontal: 10, maxWidth: '100%' }}>
        <T size={14} bold color={theme.good}>✓ {value}{unit}</T>
        <T size={12} muted>edit</T>
      </Pressable>
    );
  }
  const finish = () => { setEditing(false); if (text.trim() !== value) onCommit(text.trim()); };
  return (
    <Input accessibilityLabel={label} placeholder={placeholder} value={text} autoFocus={editing} keyboardType={keyboardType} returnKeyType="done" blurOnSubmit
      onChangeText={setText} onBlur={finish} onSubmitEditing={() => { finish(); Keyboard.dismiss(); }} style={{ width, flexGrow: grow ? 1 : 0, flexShrink: 1 }} />
  );
}

/** A dropdown: shows the choice with a ▾, and opens a short list underneath when tapped. */
export function Select<V extends string>({ value, options, onChange, label }: { value: V; options: V[]; onChange: (v: V) => void; label: string }) {
  const { theme } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} aria-expanded={open} onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: open ? theme.accent : theme.line, backgroundColor: theme.bg, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 12 }}>
        <T size={14} bold>{value}</T><T size={12} muted>▾</T>
      </Pressable>
      {open && (
        <View accessibilityRole="menu" style={{ width: '100%', flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {options.map((o) => <Chip key={o} title={o} label={`${label} ${o}`} on={o === value} onPress={() => { onChange(o); setOpen(false); }} />)}
        </View>
      )}
    </>
  );
}

/** A small month calendar, identical on phone and web. */
export function DateField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { theme } = useApp();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState('');
  const first = (month || value || today()).slice(0, 7) + '-01';
  const cells: string[] = [];
  for (let d = addDays(first, 1 - weekday(first)); cells.length < 42; d = addDays(d, 1)) cells.push(d);
  const shift = (n: number) => setMonth(addDays(first, n > 0 ? 32 : -1));
  return (
    <View style={{ gap: 6, alignSelf: 'stretch' }}>
      <Row><T size={13} muted>{label}</T>
        <Button small kind="ghost" label={`${label}: ${value ? fmt(value) : 'not set'}`} title={value ? `${fmt(value)} ${value.slice(0, 4)}` : 'Choose date'} onPress={() => { setMonth(''); setOpen(!open); }} />
      </Row>
      {open && (
        <View style={{ borderWidth: 1, borderColor: theme.line, borderRadius: 10, padding: 8, gap: 4, maxWidth: 320 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Button small kind="ghost" title="‹" label="Previous month" onPress={() => shift(-1)} />
            <T bold>{MONTHS[Number(first.slice(5, 7)) - 1]} {first.slice(0, 4)}</T>
            <Button small kind="ghost" title="›" label="Next month" onPress={() => shift(1)} />
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <T key={i} muted size={11} style={{ width: '14.28%', textAlign: 'center' }}>{d}</T>)}
            {cells.map((d) => (
              <Pressable key={d} accessibilityLabel={d} onPress={() => { onChange(d); setOpen(false); }}
                style={{ width: '14.28%', alignItems: 'center', paddingVertical: 7, borderRadius: 8, backgroundColor: d === value ? theme.accent : 'transparent' }}>
                <T size={13} color={d === value ? theme.onAccent : d.slice(0, 7) === first.slice(0, 7) ? theme.ink : theme.muted}>{Number(d.slice(8))}</T>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
