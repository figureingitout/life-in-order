import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal, Switch, ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { s } from './styles';
import { Btn } from './ui';
import SwipeSheet from './SwipeSheet';
import { onRemind, remindPrefs, remindFor, setRemindFor, leadText, remindPerm } from './Alerts';
import { onAlarms, alarmFor, alarmWhen, cancelAlarm, realAlarms } from './Alarms';

const parse = (ds, t) => {
  const p = String(ds).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Number(t.slice(0, 2)), Number(t.slice(3, 5)), 0).getTime();
};
const HOUR = 3600000;

// Every task and appointment with a time, from an hour ago to a week ahead, with its reminder.
// now: its reminder time has come and it has not ended yet.
export const reminderRows = (tasks, events) => {
  const p = remindPrefs();
  const t0 = Date.now();
  const rows = [];
  const add = (kind, x, ds, done) => {
    if (!x.start_time || !ds || done) return;
    const start = parse(ds, x.start_time);
    if (start < t0 - HOUR || start > t0 + 7 * 24 * HOUR) return;
    const key = kind + ':' + x.id;
    if (alarmFor(key)) return;
    const own = remindFor(key);
    const off = !p.on || own === 'none';
    const lead = own == null || own === 'none' ? p.lead : own;
    const at = start - lead * 60000;
    rows.push({ key, kind, title: x.title, start, lead, own, off, at, now: !off && at <= t0 && start + (x.duration_min || 60) * 60000 > t0 });
  };
  (tasks || []).forEach(t => add('task', t, t.due_date, t.done));
  (events || []).forEach(e => add('event', e, e.event_date, !!e.status));
  return rows.sort((a, b) => a.start - b.start);
};
export const dueCount = (tasks, events) => reminderRows(tasks, events).filter(r => r.now).length;

export function Bell({ count, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole='button' accessibilityLabel={'Reminders' + (count ? ', ' + count + ' now' : '')} style={({ pressed }) => ({ width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 6, opacity: pressed ? 0.6 : 1 })}>
      <Svg width={24} height={24} viewBox='0 0 24 24'>
        <Path d='M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5zM10 20.5a2 2 0 0 0 4 0' stroke='#d2d6dc' strokeWidth={2} fill='none' strokeLinecap='round' strokeLinejoin='round' />
      </Svg>
      {count > 0 && (
        <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#ff8a8a', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#10241f', fontSize: 11, fontWeight: '800' }}>{count > 9 ? '9+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const clock = ms => {
  const d = new Date(ms);
  const h = d.getHours();
  const m = d.getMinutes();
  return (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM');
};
const dayName = ms => {
  const d = new Date(ms);
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - a) / 86400000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
};
const CHOICES = [0, 5, 15, 30, 60];

// All reminders and alarms in time order, with the ones happening now at the top.
export function ReminderSheet({ visible, onClose, tasks, events }) {
  const [, setTick] = useState(0);
  const [open, setOpen] = useState(null);
  const [alarms, setAlarms] = useState([]);
  const [perm, setPerm] = useState('granted');
  useEffect(() => onRemind(() => setTick(n => n + 1)), []);
  useEffect(() => onAlarms(setAlarms), []);
  useEffect(() => {
    if (visible) {
      setOpen(null);
      remindPerm().then(setPerm);
    }
  }, [visible]);
  const p = remindPrefs();
  const rows = visible ? reminderRows(tasks, events) : [];
  const nowRows = rows.filter(r => r.now);
  const list = rows.filter(r => !r.now).map(r => ({ ...r, type: 'r' })).concat(alarms.map(a => ({ ...a, type: 'a', start: a.at }))).sort((a, b) => a.start - b.start);
  let lastDay = '';

  const row = r => (
    <View key={r.key} style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60 }}>
        <Pressable onPress={() => setOpen(open === r.key ? null : r.key)} accessibilityRole='button' accessibilityLabel={r.title + ', ' + clock(r.start) + '. ' + (r.off ? 'No reminder' : leadText(r.lead)) + '. Change the timing'} style={{ flex: 1, paddingVertical: 8 }}>
          <Text style={[s.body, { fontSize: 17 }, r.off && { color: '#b1b7c0' }]} numberOfLines={1}>{r.title}</Text>
          <Text style={[s.small, r.now && { color: '#ffd180' }]} numberOfLines={1}>{clock(r.start) + ' \u00b7 ' + (r.off ? 'No reminder' : r.now ? 'Coming up now' : leadText(r.lead) + ', at ' + clock(r.at)) + (r.off ? '' : ' \u203a')}</Text>
        </Pressable>
        <Switch accessibilityLabel={'Remind me about ' + r.title} value={!r.off} disabled={!p.on} onValueChange={v => setRemindFor(r.key, v ? null : 'none')} trackColor={{ true: '#34c759' }} />
      </View>
      {open === r.key && !r.off && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 12 }}>
          {CHOICES.map(v => {
            const on = r.lead === v;
            return (
              <Pressable key={v} onPress={() => setRemindFor(r.key, v === p.lead ? null : v)} accessibilityRole='button' accessibilityState={{ selected: on }} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, marginRight: 5, marginTop: 6, backgroundColor: on ? '#345249' : '#1d1f22', borderWidth: 1, borderColor: on ? '#78e2c3' : '#42464d' }}>
                <Text style={{ color: on ? '#78e2c3' : '#d2d6dc', fontSize: 14 }}>{v === 0 ? 'At start' : v === 60 ? '1 hour' : v + ' min'}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
  const alarmRow = a => (
    <View key={a.id} style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', minHeight: 60 }}>
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text style={[s.body, { fontSize: 17 }]} numberOfLines={1}>{a.title}</Text>
        <Text style={s.small} numberOfLines={1}>{(a.kind === 'alarm' ? 'Alarm \u00b7 ' : 'Alarm, as a reminder \u00b7 ') + alarmWhen(a.at)}</Text>
      </View>
      <Btn label='Remove' a11y={'Remove the alarm ' + a.title} color='#ff8a8a' onPress={() => cancelAlarm(a.id)} />
    </View>
  );

  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 0.25 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close reminders' />
          <SwipeSheet onClose={onClose}>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
              <Text style={s.cardTitle}>Reminders</Text>
              {perm === 'denied' && <Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>Notifications are off for Life In Order, so these will not show. Allow them in the iPhone Settings app, under Notifications.</Text>}
              {!p.on && <Text style={[s.small, { marginBottom: 10 }]}>Reminders are off. Turn them on in Settings, under Reminders.</Text>}
              {nowRows.length > 0 && <Text style={[s.small, { color: '#ffd180', marginBottom: 6 }]}>Now</Text>}
              {nowRows.map(row)}
              {list.map(x => {
                const d = dayName(x.start);
                const head = d !== lastDay ? <Text key={'h' + d + x.start} style={[s.small, { marginTop: 8, marginBottom: 6 }]}>{d}</Text> : null;
                lastDay = d;
                return [head, x.type === 'a' ? alarmRow(x) : row(x)];
              })}
              {rows.length === 0 && alarms.length === 0 && <Text style={[s.muted, { marginTop: 6 }]}>Nothing coming up this week. Appointments and tasks with a time show here, with their reminder.</Text>}
              <Text style={[s.small, { marginTop: 12 }]}>{'Tap an item to change when it reminds you. Hold an item on your day to set an alarm.' + (realAlarms() ? '' : ' Alarms come as reminders until the new build of the app.')}</Text>
            </ScrollView>
          </SwipeSheet>
        </View>
      </View>
    </Modal>
  );
}
