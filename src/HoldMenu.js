import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { buzzLift } from './haptics';
import { alarmMenuItem } from './Alarms';

// One menu for the whole app. Holding an item opens it, and so do its three dots.
let show = null;
let isUp = false;
export const menuOpen = () => isUp;
// items: [{ label, onPress, danger }]
export const openMenu = (title, items) => {
  if (show) show({ title, items: items.filter(Boolean) });
};
export const holdMenu = (title, items) => {
  buzzLift();
  openMenu(title, items);
};
export const holdTask = (t, { onEdit, onToggle, onDelete }) => holdMenu(t.title, [
  { label: t.done ? 'Reopen' : 'Mark as done', onPress: onToggle },
  { label: 'Edit', onPress: onEdit },
  alarmMenuItem('task', t),
  { label: 'Delete', danger: true, onPress: onDelete },
]);
export const holdEvent = (e, { onEdit, onDelete }) => holdMenu(e.title, [
  { label: 'Edit', onPress: onEdit },
  alarmMenuItem('event', e),
  { label: 'Delete', danger: true, onPress: onDelete },
]);

const card = { backgroundColor: '#36393f', borderRadius: 16, overflow: 'hidden' };
const row = { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 };

export function MenuHost() {
  const [menu, setMenu] = useState(null);
  const [up, setUp] = useState(false);
  useEffect(() => {
    show = m => {
      isUp = true;
      setMenu(m);
      setUp(true);
    };
    return () => {
      show = null;
      isUp = false;
    };
  }, []);
  const close = then => {
    isUp = false;
    setUp(false);
    // The menu closes first, so a question or another page can open after it.
    if (then) setTimeout(then, 350);
  };
  return (
    <Modal visible={up} transparent animationType='fade' onRequestClose={() => close()}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0000008c' }}>
        <Pressable style={{ flex: 1 }} onPress={() => close()} accessibilityRole='button' accessibilityLabel='Close menu' />
        {!!menu && (
          <View style={{ paddingHorizontal: 10, paddingBottom: 34 }}>
            <View style={card}>
              <Text numberOfLines={2} style={{ color: '#b4bac3', fontSize: 14, textAlign: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>{menu.title}</Text>
              {menu.items.map(x => (
                <Pressable key={x.label} onPress={() => close(x.onPress)} accessibilityRole='button' style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                  <View style={[row, { borderTopWidth: 1, borderTopColor: '#585d66' }]}>
                    <Text style={{ color: x.danger ? '#ff8a8a' : '#edf1f8', fontSize: 18, fontWeight: x.danger ? '700' : '500' }}>{x.label}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => close()} accessibilityRole='button' style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <View style={[card, row, { marginTop: 8 }]}>
                <Text style={{ color: '#78e2c3', fontSize: 18, fontWeight: '700' }}>Cancel</Text>
              </View>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}
