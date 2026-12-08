import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';

export const CHANGELOG = [
  {
    v: 'v0.0.41',
    items: [
      'Recording can now continue while the screen is locked. This needs testing on your phone.',
      'Version history added to Settings.',
    ],
  },
  {
    v: 'v0.0.40',
    items: [
      'Changing pages no longer restarts a recording or loses it.',
      'The consent prompt no longer repeats after you change pages.',
      'Double-tap the mic to open the Audio page.',
      'The red mic and timer stay visible on every page while recording.',
    ],
  },
  {
    v: 'v0.0.38',
    items: [
      'Record in place, with a red mic and a timer.',
      'Edit a transcript after it is made.',
      'Rename speakers across a whole transcript. This shipped under the v0.0.38 label.',
    ],
  },
];

export default function VersionHistory() {
  const [open, setOpen] = useState(false);
  const [openV, setOpenV] = useState(CHANGELOG[0].v);
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>Version history</Text>
      <Text style={s.small}>{'Latest: ' + CHANGELOG[0].v + '. Tap a version to see what changed.'}</Text>
      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        <Btn label={open ? 'Hide history' : 'Show history'} color='#7ab8ff' solid={open} onPress={() => setOpen(!open)} />
      </View>
      {open && CHANGELOG.map(e => {
        const on = openV === e.v;
        return (
          <View key={e.v} style={{ marginTop: 8 }}>
            <Pressable onPress={() => setOpenV(on ? null : e.v)} style={{ paddingVertical: 8 }}>
              <Text style={s.body}>{(on ? '- ' : '+ ') + e.v}</Text>
            </Pressable>
            {on && e.items.map((t, i) => (
              <Text key={i} style={[s.small, { marginBottom: 4 }]}>{'- ' + t}</Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}
