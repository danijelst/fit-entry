import type { ReactNode } from 'react';
import { Pressable, type StyleProp, TextInput, type TextInputProps, View, type ViewStyle } from 'react-native';
import { Text } from './Text';
import { font, usePalette } from './theme';

export function Button({ label, onPress, kind = 'plain', color, disabled, style, hint }: {
  label: string; onPress: () => void; kind?: 'primary' | 'plain' | 'text'; color?: string;
  disabled?: boolean; style?: StyleProp<ViewStyle>; hint?: string;
}) {
  const p = usePalette();
  const background = kind === 'primary' ? color ?? p.A : kind === 'plain' ? p.field : 'transparent';
  const text = kind === 'primary' ? '#ffffff' : kind === 'text' ? color ?? p.markA : p.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        { minHeight: 52, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: background, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
        style,
      ]}>
      <Text size={17} weight="semibold" color={text} style={{ textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ label, onPress, children, size = 48, background, onLongPress, onPressOut, disabled }: {
  label: string; onPress: () => void; children: ReactNode; size?: number; background?: string;
  onLongPress?: () => void; onPressOut?: () => void; disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      onPressOut={onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: size, height: size, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
        backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}>
      {children}
    </Pressable>
  );
}

export function Field({ label, error, style, containerStyle, ...input }: TextInputProps & {
  label: string; error?: boolean; containerStyle?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={containerStyle}>
      <Text weight="medium">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={p.soft}
        maxFontSizeMultiplier={2}
        style={[
          { minHeight: 48, marginTop: 4, borderWidth: error ? 2 : 1, borderColor: error ? p.markA : p.line, borderRadius: 8, backgroundColor: p.field, color: p.text, paddingHorizontal: 12, fontFamily: font.medium, fontSize: 17 },
          style,
        ]}
        {...input}
      />
    </View>
  );
}

/** Two or more choices next to each other. */
export function Segments<T extends string>({ options, value, onChange, color, disabled, display }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
  color?: (v: T) => string; disabled?: boolean; display?: boolean;
}) {
  const p = usePalette();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, opacity: disabled ? 0.5 : 1 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            style={{ flexGrow: 1, minHeight: 48, minWidth: 72, paddingHorizontal: 6, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color?.(o.value) ?? p.A : p.field }}>
            <Text size={display ? 20 : 16} weight={display ? 'display' : 'semibold'} color={on ? '#ffffff' : p.text}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
