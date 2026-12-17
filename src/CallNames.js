import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './styles';
import { Input } from './ui';
import { toStr } from './util';

// Names of the people on a call, so the transcript can use them instead of "Speaker 1".
const STORE = 'life_in_order_rec_names';
export const MAX_NAMES = 12;

const tidy = n => String(n || '').replace(/[:\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
// "Baker, Sam and Jo" -> ['Baker', 'Sam', 'Jo']
export const parseNames = text => {
  const out = [];
  String(text || '').split(/,|;|\band\b|&|\//i).map(tidy).forEach(n => {
    if (n && !out.some(x => x.toLowerCase() === n.toLowerCase())) out.push(n);
  });
  return out.slice(0, MAX_NAMES);
};
export const addNames = (list, text) => parseNames((list || []).concat(parseNames(text)).join(','));

// The appointment happening now (or starting within 15 minutes), for its names.
export const callNow = events => {
  const now = new Date();
  const today = toStr(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  return (events || []).find(e => {
    if (e.event_date !== today || !e.start_time) return false;
    const st = Number(e.start_time.slice(0, 2)) * 60 + Number(e.start_time.slice(3, 5));
    return mins >= st - 15 && mins <= st + (Number(e.duration_min) || 60);
  }) || null;
};
// Names from an appointment: its client, and "with ..." in its title ("Call with Baker and Sam").
export const namesFromEvent = e => {
  if (!e) return [];
  const m = String(e.title || '').match(/\bwith\s+(.+)$/i);
  return parseNames([e.client || '', m ? m[1] : ''].filter(Boolean).join(','));
};

let saved = null;
const read = async () => {
  if (saved) return saved;
  try {
    saved = JSON.parse((await AsyncStorage.getItem(STORE)) || '{}') || {};
  } catch (e) {
    saved = {};
  }
  return saved;
};
export const saveNames = async (id, names) => {
  const all = await read();
  if (names && names.length) all[id] = names.slice(0, MAX_NAMES);
  else delete all[id];
  const keys = Object.keys(all);
  if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(k => delete all[k]);
  AsyncStorage.setItem(STORE, JSON.stringify(all)).catch(() => {});
};
// The names saved for a recording: on this phone, or the real names already in its speaker list.
export const namesFor = async (id, speakers) => {
  const all = await read();
  if (all[id] && all[id].length) return all[id];
  return parseNames((Array.isArray(speakers) ? speakers : []).map(p => p.label).filter(l => l && !/^speaker\s*\d+$/i.test(l)).join(','));
};

// Name chips with an x, and a box to add more.
export function WhoRow({ names, onChange, hint }) {
  const [text, setText] = useState('');
  const add = () => {
    if (!text.trim()) return;
    onChange(addNames(names, text));
    setText('');
  };
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={s.small}>{"Who's on the call? (optional)"}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
        {names.map(n => (
          <Pressable key={n} onPress={() => onChange(names.filter(x => x !== n))} accessibilityRole='button' accessibilityLabel={'Remove ' + n} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 8, paddingVertical: 6, borderRadius: 14, marginRight: 6, marginTop: 6, backgroundColor: '#345249', borderWidth: 1, borderColor: '#78e2c3' }}>
            <Text style={{ color: '#78e2c3', fontSize: 14, fontWeight: '600' }}>{n}</Text>
            <Text style={{ color: '#78e2c3', fontSize: 14, marginLeft: 6 }}>{'\u00d7'}</Text>
          </Pressable>
        ))}
      </View>
      {names.length < MAX_NAMES && (
        <Input style={[s.input, { marginTop: 6 }]} value={text} onChangeText={setText} onSubmitEditing={add} onBlur={add} placeholder={names.length ? 'Add another name' : 'Names, like Baker, Sam'} placeholderTextColor='#b2b8c1' returnKeyType='done' maxLength={200} />
      )}
      {!!hint && <Text style={[s.small, { marginTop: 4 }]}>{hint}</Text>}
    </View>
  );
}
