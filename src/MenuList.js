import React from 'react';
import { View, Text, Pressable } from 'react-native';

export function DotsBtn({ open, onPress, label }) {
  return (
    <Pressable onPress={onPress} accessibilityRole='button' accessibilityLabel={label} accessibilityState={{ expanded: !!open }} style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: open ? '#78e2c3' : '#b8c5d8', fontSize: 24, fontWeight: '800', lineHeight: 24 }}>{'\u22ef'}</Text>
    </Pressable>
  );
}

// Less used actions, one per line. items: [{ label, onPress, danger }]
export default function MenuList({ items }) {
  return (
    <View style={{ backgroundColor: '#0f1828', borderRadius: 14, paddingHorizontal: 14, marginTop: 6, marginBottom: 10 }}>
      {items.filter(Boolean).map((x, i) => (
        <Pressable key={x.label} onPress={x.onPress} accessibilityRole='button' style={[{ minHeight: 46, justifyContent: 'center' }, i > 0 && { borderTopWidth: 1, borderTopColor: '#2a3a52' }]}>
          <Text style={{ color: x.danger ? '#ff6b6b' : '#edf1f8', fontSize: 16 }}>{x.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
