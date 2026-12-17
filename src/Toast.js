import React from 'react';
import { View, Text, Pressable } from 'react-native';

// One small line above the bar, with up to two actions on the right.
export default function Toast({ title, sub, color, actions }) {
  return (
    <View accessibilityLiveRegion='polite' style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 6, backgroundColor: '#36393f', borderRadius: 14, borderLeftWidth: 4, borderLeftColor: color || '#78e2c3', paddingLeft: 12 }}>
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text numberOfLines={1} style={{ color: '#edf1f8', fontSize: 15, fontWeight: '600' }}>{title}</Text>
        {!!sub && <Text numberOfLines={1} style={{ color: '#b4bac3', fontSize: 13 }}>{sub}</Text>}
      </View>
      {actions.map(a => (
        <Pressable key={a.label} onPress={a.onPress} accessibilityRole='button' style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, opacity: pressed ? 0.5 : 1 })}>
          <Text style={{ color: '#78e2c3', fontSize: 15, fontWeight: '700' }}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
