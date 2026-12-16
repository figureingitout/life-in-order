import React from 'react';
import { View, Text, Pressable } from 'react-native';

// The Day / Notes / Audio / Photos buttons. Shared by the Today screen and the Audio screen
// so they look and act the same everywhere.
export const pill = (label, color, solid, onPress) => (
  <Pressable key={label} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: color, backgroundColor: solid ? color : 'transparent', marginRight: 6, marginBottom: 6 }}>
    <Text style={{ color: solid ? '#0b1220' : color, fontSize: 14, fontWeight: '700' }}>{label}</Text>
  </Pressable>
);

// active: 'plan' | 'notes' | 'record' | 'photos'. onGo gets the same names.
export default function PageTabs({ active, onGo, children, style }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 }, style]}>
      {pill('Day', '#78e2c3', active === 'plan', () => onGo('plan'))}
      {pill('Notes', '#78e2c3', active === 'notes', () => onGo('notes'))}
      {pill('Audio', '#b8c5d8', active === 'record', () => onGo('record'))}
      {pill('Photos', '#ffd180', active === 'photos', () => onGo('photos'))}
      {children}
    </View>
  );
}
