import React, { useRef, useState, useEffect } from 'react';
import { Alert, View, Text } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { s } from './styles';
import { Btn } from './ui';

const MAX = 10;
const TABLES = { task: 'life_tasks', event: 'life_events', note: 'life_notes' };
const NAMES = { task: 'task', event: 'appointment', note: 'note' };
const titleOf = row => row.title || String(row.body || '').split('\n')[0].trim() || 'item';

export function useUndo({ supabase, load, settle, setErr, setDropMsg, recLive }) {
  const trash = useRef([]);
  const timer = useRef(null);
  const alertOpen = useRef(false);
  const fn = useRef(null);
  const [bar, setBar] = useState(null);

  const stash = (kind, row) => {
    if (!row) return;
    trash.current = [{ kind, row }].concat(trash.current).slice(0, MAX);
    setBar({ title: titleOf(row) });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBar(null), 7000);
  };

  const dismiss = () => {
    clearTimeout(timer.current);
    setBar(null);
  };

  const restore = async () => {
    const item = trash.current[0];
    if (!item) return;
    trash.current = trash.current.slice(1);
    dismiss();
    if (settle) await settle();
    const r = await supabase.from(TABLES[item.kind]).insert(item.row);
    if (r.error) {
      trash.current = [item].concat(trash.current);
      setErr('Could not restore: ' + r.error.message);
      return;
    }
    setDropMsg('Restored: ' + titleOf(item.row));
    setTimeout(() => setDropMsg(''), 2500);
    await load();
  };

  fn.current = () => {
    if (recLive.current || alertOpen.current) return;
    const item = trash.current[0];
    if (!item) return;
    alertOpen.current = true;
    Alert.alert(
      'Restore "' + titleOf(item.row) + '"?',
      'Put back the last deleted ' + NAMES[item.kind] + '.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => { alertOpen.current = false; } },
        { text: 'Restore', onPress: () => { alertOpen.current = false; restore(); } },
      ],
      { onDismiss: () => { alertOpen.current = false; } }
    );
  };

  useEffect(() => {
    const st = { first: 0, cool: 0 };
    let sub = null;
    try {
      Accelerometer.setUpdateInterval(100);
      sub = Accelerometer.addListener(({ x, y, z }) => {
        const g = Math.sqrt(x * x + y * y + z * z);
        if (g < 2.2) return;
        const now = Date.now();
        if (now < st.cool) return;
        if (!st.first || now - st.first > 800) {
          st.first = now;
          return;
        }
        if (now - st.first < 200) return;
        st.first = 0;
        st.cool = now + 1500;
        if (fn.current) fn.current();
      });
    } catch (e) {}
    return () => {
      if (sub) sub.remove();
      clearTimeout(timer.current);
    };
  }, []);

  return { stash, restore, dismiss, bar };
}

export function UndoBar({ undo, hidden }) {
  if (!undo.bar || hidden) return null;
  return (
    <View style={s.banner}>
      <Text style={s.body} numberOfLines={1}>{'Deleted: ' + undo.bar.title}</Text>
      <View style={s.row}>
        <Btn solid label='Undo' color='#78e2c3' onPress={undo.restore} />
        <Btn label='OK' color='#b8c5d8' onPress={undo.dismiss} />
      </View>
    </View>
  );
}
