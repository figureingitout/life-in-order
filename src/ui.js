import React from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { s } from './styles';
import { buzzPick } from './haptics';

export function Input(props) {
  return <TextInput keyboardAppearance='dark' {...props} />;
}

export function Btn({ label, onPress, color, solid, disabled }) {
  const c = color || '#78e2c3';
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[s.btn, { borderColor: c }, solid && { backgroundColor: c }, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnText, { color: solid ? '#10241f' : c }]}>{label}</Text>
    </Pressable>
  );
}

// One row of choices where exactly one is picked. items: [{ id, label, color }]
export function Segmented({ items, value, onChange }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#0c1423', borderRadius: 12, padding: 3 }}>
      {items.map(it => {
        const on = it.id === value;
        return (
          <Pressable
            key={String(it.id)}
            onPress={() => {
              buzzPick();
              onChange(it.id);
            }}
            accessibilityRole='button'
            accessibilityState={{ selected: on }}
            style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={[{ minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 }, on && { backgroundColor: it.color || '#78e2c3' }]}>
              <Text numberOfLines={1} style={{ color: on ? '#10241f' : '#b8c5d8', fontSize: 15, fontWeight: on ? '700' : '600' }}>{it.label}</Text>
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

export function BarRow({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.small}>{label}</Text>
        <Text style={s.small}>{value}</Text>
      </View>
      <View style={s.barTrack}>
        <View style={{ width: pct + '%', height: 10, borderRadius: 5, backgroundColor: color }} />
      </View>
    </View>
  );
}
