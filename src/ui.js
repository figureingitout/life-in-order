import React from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { s } from './styles';
import { buzzPick } from './haptics';
import { space, radius, font, TAP } from './tokens';

export function Input(props) {
  return <TextInput keyboardAppearance='dark' {...props} />;
}

const RED = ['#ff8a8a', '#ff9797', '#b03a3a'];
// Three button colors everywhere: green for the main one, red for deleting, gray for the rest. keep uses the color given.
export function Btn({ label, onPress, color, solid, disabled, a11y, keep }) {
  const c = keep ? color : RED.includes(color) ? '#ff8a8a' : solid ? '#78e2c3' : '#d2d6dc';
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole='button'
      accessibilityLabel={a11y || label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => ({ marginRight: space.sm, marginBottom: space.sm, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}
    >
      <View style={{ minHeight: TAP, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center', backgroundColor: solid ? c : c + '22' }}>
        <Text style={{ color: solid ? '#10241f' : c, fontSize: font.button, fontWeight: '700' }}>{label}</Text>
      </View>
    </Pressable>
  );
}

// One row of choices where exactly one is picked. items: [{ id, label, color }]
export function Segmented({ items, value, onChange, slim }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#1d1f23', borderRadius: radius.md, padding: slim ? 2 : 3 }}>
      {items.map(it => {
        const on = it.id === value;
        return (
          <Pressable
            key={String(it.id)}
            onPress={() => {
              buzzPick();
              onChange(it.id);
            }}
            hitSlop={slim ? { top: 2, bottom: 2 } : undefined}
            accessibilityRole='button'
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={[{ minHeight: slim ? 40 : TAP, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }, on && { backgroundColor: it.color || '#78e2c3' }]}>
              <Text numberOfLines={1} style={{ color: on ? '#10241f' : '#d2d6dc', fontSize: font.button, fontWeight: on ? '700' : '600' }}>{it.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stat({ label, value }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export function BarRow({ label, value, max, color, right }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.small}>{label}</Text>
        <Text style={s.small}>{right || value}</Text>
      </View>
      <View style={s.barTrack}>
        <View style={{ width: pct + '%', height: 10, borderRadius: 5, backgroundColor: color }} />
      </View>
    </View>
  );
}
