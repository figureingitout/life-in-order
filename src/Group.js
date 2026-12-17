import React, { useState } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import { s } from './styles';

// Settings-style rows in one rounded box.
export function Group({ title, note, children }) {
  return (
    <View style={{ marginTop: 14 }}>
      {!!title && <Text style={[s.small, { marginLeft: 14, marginBottom: 6 }]}>{title}</Text>}
      <View style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14 }}>
        {React.Children.toArray(children).map((c, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: '#585d66' }}>{c}</View>
        ))}
      </View>
      {!!note && <Text style={[s.small, { marginHorizontal: 14, marginTop: 6 }]}>{note}</Text>}
    </View>
  );
}

const line = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 };
const name = { color: '#edf1f8', fontSize: 17, flexShrink: 1, marginRight: 10 };

export function Row({ label, value, onPress, danger, on, children }) {
  const inner = (
    <View style={line}>
      <Text style={[name, danger && { color: '#ff8a8a' }]}>{label}</Text>
      {value != null && <Text style={{ color: on ? '#78e2c3' : '#d2d6dc', fontSize: 17 }}>{value}</Text>}
      {children}
    </View>
  );
  if (!onPress) return inner;
  return <Pressable onPress={onPress} accessibilityRole='button' style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>{inner}</Pressable>;
}

export function SwitchRow({ label, value, onChange }) {
  return (
    <View style={line}>
      <Text style={name}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: '#34c759' }} />
    </View>
  );
}

// A row that opens to show more.
export function Fold({ label, value, children }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable onPress={() => setOpen(v => !v)} accessibilityRole='button' accessibilityState={{ expanded: open }} style={line}>
        <Text style={name}>{label}</Text>
        <Text style={{ color: open ? '#78e2c3' : '#b4bac3', fontSize: 17 }}>{open ? 'Hide' : value || '\u203a'}</Text>
      </Pressable>
      {open && <View style={{ paddingBottom: 10 }}>{children}</View>}
    </View>
  );
}
