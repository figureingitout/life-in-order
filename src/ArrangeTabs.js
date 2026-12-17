import React from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buzzPick } from './haptics';

// You choose the order of the bottom tabs. Saved on this phone.
const STORE = 'life_in_order_tab_order';
export const DEFAULT_TABS = ['Report', 'Audio', 'Today', 'Settings'];
const valid = o => Array.isArray(o) && o.length === DEFAULT_TABS.length && DEFAULT_TABS.every(k => o.indexOf(k) >= 0);
export const loadTabOrder = async () => {
  try {
    const o = JSON.parse((await AsyncStorage.getItem(STORE)) || 'null');
    return valid(o) ? o : DEFAULT_TABS;
  } catch (e) {
    return DEFAULT_TABS;
  }
};
export const saveTabOrder = o => AsyncStorage.setItem(STORE, JSON.stringify(o)).catch(() => {});

const btn = on => ({ width: 48, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#2c2f34' : 'transparent', marginLeft: 6 });

export default function ArrangeTabs({ visible, order, onChange, onClose }) {
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    buzzPick();
    const next = order.slice();
    next[i] = order[j];
    next[j] = order[i];
    onChange(next);
  };
  const same = order.join() === DEFAULT_TABS.join();
  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0000008c' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close' />
        <View style={{ backgroundColor: '#26282c', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 34 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
            <Text style={{ flex: 1, color: '#edf1f8', fontSize: 18, fontWeight: '700' }}>Arrange bottom tabs</Text>
            <Pressable onPress={onClose} accessibilityRole='button' style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: '#78e2c3' }}>
              <Text style={{ color: '#10241f', fontSize: 15, fontWeight: '800' }}>Done</Text>
            </Pressable>
          </View>
          <Text style={{ color: '#b4bac3', fontSize: 13, marginBottom: 10 }}>Top of the list is the left end of the bar. Press and hold Settings any time to come back here.</Text>
          {order.map((k, i) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#36393f', borderRadius: 14, paddingLeft: 16, paddingRight: 6, minHeight: 56, marginBottom: 8 }}>
              <Text style={{ flex: 1, color: '#edf1f8', fontSize: 17, fontWeight: '600' }}>{(i + 1) + '.  ' + k}</Text>
              <Pressable onPress={() => move(i, -1)} disabled={i === 0} accessibilityRole='button' accessibilityLabel={'Move ' + k + ' left'} style={btn(i > 0)}>
                <Text style={{ color: i > 0 ? '#edf1f8' : '#5d626b', fontSize: 20, fontWeight: '700' }}>{'\u2191'}</Text>
              </Pressable>
              <Pressable onPress={() => move(i, 1)} disabled={i === order.length - 1} accessibilityRole='button' accessibilityLabel={'Move ' + k + ' right'} style={btn(i < order.length - 1)}>
                <Text style={{ color: i < order.length - 1 ? '#edf1f8' : '#5d626b', fontSize: 20, fontWeight: '700' }}>{'\u2193'}</Text>
              </Pressable>
            </View>
          ))}
          {!same && (
            <Pressable onPress={() => { buzzPick(); onChange(DEFAULT_TABS); }} accessibilityRole='button' style={{ alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
              <Text style={{ color: '#78e2c3', fontSize: 15, fontWeight: '700' }}>Reset to default</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}
