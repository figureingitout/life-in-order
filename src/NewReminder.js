import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { s } from './styles';
import { Btn, Input, Segmented } from './ui';
import SwipeSheet from './SwipeSheet';
import { SwitchRow } from './Group';
import { TimeWheels } from './Wheel';
import { setAlarm, cancelAlarm, REPEATS, realAlarms, alarmWhen } from './Alarms';
import { toStr, addDays, niceDate, WEEKDAYS } from './util';
import { track } from './track';

const dayText = ds => {
  const t = toStr(new Date());
  if (ds === t) return 'Today';
  if (ds === addDays(t, 1)) return 'Tomorrow';
  return WEEKDAYS[new Date(ds + 'T12:00:00').getDay()].slice(0, 3) + ', ' + niceDate(ds);
};

// A reminder or alarm of its own, with no task. edit: the one being changed, or null for a new one.
export default function NewReminder({ visible, edit, onClose, onDone }) {
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(toStr(new Date()));
  const [hm, setHm] = useState({ h: 9, m: 0 });
  const [repeat, setRepeat] = useState('none');
  const [alarm, setAlarmOn] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setErr('');
    if (edit) {
      const d = new Date(edit.at);
      setTitle(edit.title);
      setDay(toStr(d));
      setHm({ h: d.getHours(), m: d.getMinutes() });
      setRepeat(edit.repeat || 'none');
      setAlarmOn(edit.wantAlarm !== false);
    } else {
      const n = new Date(Date.now() + 3600000);
      setTitle('');
      setDay(toStr(n));
      setHm({ h: n.getHours(), m: 0 });
      setRepeat('none');
      setAlarmOn(false);
    }
  }, [visible]);
  const p = day.split('-').map(Number);
  const at = new Date(p[0], p[1] - 1, p[2], hm.h, hm.m, 0).getTime();
  const t = toStr(new Date());
  const save = async () => {
    setErr('');
    if (repeat === 'none' && at <= Date.now()) return setErr('That time has already passed. Pick a later time or day.');
    setBusy(true);
    if (edit) await cancelAlarm(edit.id);
    const r = await setAlarm({ at, title: title.trim(), key: null, repeat, wantAlarm: alarm });
    setBusy(false);
    if (r.err) return setErr(r.err);
    if (!edit) track('reminder_add', { repeat, alarm });
    onDone(r);
  };
  const chip = (label, on, onPress) => (
    <Pressable key={label} onPress={onPress} accessibilityRole='button' accessibilityState={{ selected: on }} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginRight: 6, marginTop: 6, backgroundColor: on ? '#345249' : '#1d1f22', borderWidth: 1, borderColor: on ? '#78e2c3' : '#42464d' }}>
      <Text style={{ color: on ? '#78e2c3' : '#d2d6dc', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
  const days = [t, addDays(t, 1), addDays(t, 2), addDays(t, 3), addDays(t, 4), addDays(t, 5), addDays(t, 6)];
  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 0.1 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close' />
          <SwipeSheet onClose={onClose}>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps='handled'>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <Btn label='Cancel' color='#d2d6dc' onPress={onClose} />
                <Text style={[s.cardTitle, { flex: 1, textAlign: 'center', marginBottom: 0 }]}>{edit ? 'Edit reminder' : 'New reminder'}</Text>
                <Btn solid label='Save' disabled={busy} onPress={save} />
              </View>
              <Input style={s.input} placeholder='What to remind you about' placeholderTextColor='#b2b8c1' value={title} onChangeText={setTitle} returnKeyType='done' />
              <Text style={[s.small, { marginTop: 6 }]}>{repeat === 'none' ? 'Day' : repeat === 'weekly' ? 'Starting, and every week on this day' : 'Starting'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{days.map(d => chip(dayText(d), d === day, () => setDay(d)))}</View>
              <Text style={[s.small, { marginTop: 12, marginBottom: 4 }]}>Time</Text>
              <TimeWheels h={hm.h} m={hm.m} onChange={setHm} />
              <Text style={[s.small, { marginTop: 12, marginBottom: 6 }]}>Repeat</Text>
              <Segmented items={REPEATS} value={repeat} onChange={setRepeat} />
              <View style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14, marginTop: 14 }}>
                <SwitchRow label='Ring as an alarm' value={alarm} onChange={setAlarmOn} />
              </View>
              <Text style={[s.small, { marginTop: 6 }]}>{alarm ? (realAlarms() ? 'Rings like the Clock app, even on silent.' : 'For now this comes as a reminder. Real alarms need iOS 26 and the next build of the app.') : 'A banner with a sound.'}</Text>
              {repeat === 'none' && at > Date.now() && <Text style={[s.small, { marginTop: 10, color: '#78e2c3' }]}>{(alarm ? 'Alarm' : 'Reminder') + ' at ' + alarmWhen(at)}</Text>}
              {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 10 }]}>{err}</Text>}
            </ScrollView>
          </SwipeSheet>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
