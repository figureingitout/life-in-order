import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import { WEEKDAYS, addDays, fromStr, niceDate, toStr } from './util';

const BUFFER = { critical: 3, important: 1 };
const PREP_NAMES = { 30: '30 min', 60: '1 h', 120: '2 h', 240: 'half a day', 480: 'a full day' };
const prepName = m => PREP_NAMES[m] || m + ' min';
const impName = v => (v === 'critical' ? 'Critical' : v === 'important' ? 'Important' : '');
const dayName = ds => WEEKDAYS[fromStr(ds).getDay()].slice(0, 3) + ' ' + niceDate(ds);
const leadDays = (imp, prep) => (BUFFER[imp] || 0) + (prep >= 240 ? Math.max(1, Math.ceil(prep / 480)) : 0);
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// What is coming up: things in the next 7 days, and things that need prep.
export const weekInfo = (tasks, events, today) => {
  const end = addDays(today, 6);
  const items = [];
  tasks.forEach(t => {
    if (!t.done && t.due_date && t.due_date >= today && t.due_date <= end) {
      items.push({ key: 't' + t.id, date: t.due_date, start: (t.start_time || '').slice(0, 5), title: t.title, kind: 'Task', task: t });
    }
  });
  events.forEach(e => {
    if (e.event_date >= today && e.event_date <= end) {
      items.push({ key: 'e' + e.id, date: e.event_date, start: (e.start_time || '').slice(0, 5), title: e.title, kind: 'Appointment', event: e });
    }
  });
  items.sort((a, b) => cmp(a.date, b.date) || cmp(a.start, b.start));

  const horizon = addDays(today, 14);
  const prepList = [];
  const addPrep = (key, date, title, imp, prep, task, event) => {
    if (!date || date < today || date > horizon) return;
    if (!prep && !imp) return;
    const by = addDays(date, -leadDays(imp, prep || 0));
    prepList.push({ key: 'p' + key, date, title, imp, prep, by, now: by <= today, task, event });
  };
  tasks.forEach(t => {
    if (!t.done) addPrep('t' + t.id, t.due_date, t.title, t.importance, t.prep_min, t, null);
  });
  events.forEach(e => addPrep('e' + e.id, e.event_date, e.title, e.importance, e.prep_min, null, e));
  prepList.sort((a, b) => cmp(a.by, b.by));
  return { items, prepList, startNow: prepList.filter(p => p.now) };
};

export default function WeekCard({ tasks, events, today, winH, open: openProp, onToggle, compact, onSchedTask, onOpenEvent }) {
  const open = !!openProp;
  const [tab, setTab] = useState('ahead');
  const [sel, setSel] = useState(null);
  const { items, prepList, startNow } = weekInfo(tasks, events, today);

  const since = addDays(today, -6);
  const doneWeek = tasks.filter(t => t.done && t.completed_at && toStr(new Date(t.completed_at)) >= since);
  const late = tasks.filter(t => !t.done && t.due_date && t.due_date < today).sort((a, b) => cmp(a.due_date, b.due_date));

  const amber = startNow.length > 0;
  const shape = compact
    ? { height: 62, paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center' }
    : { padding: 12 };
  const box = { backgroundColor: '#7ab8ff22', borderColor: amber ? '#ffd180' : '#7ab8ff', borderWidth: 1, borderRadius: 12, marginTop: 0, marginBottom: compact ? 6 : 8, ...shape };
  const summary = compact
    ? items.length + ' in 7 days' + (amber ? ', ' + startNow.length + ' to prep' : '')
    : items.length + (items.length === 1 ? ' thing' : ' things') + ' in the next 7 days' + (amber ? ' - ' + startNow.length + ' to start prepping' : '');

  const actions = x => {
    if (x.task) {
      return (
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          {x.task.due_date !== today && <Btn label='Schedule today' color='#78e2c3' onPress={() => { setSel(null); onSchedTask && onSchedTask(x.task, 'today'); }} />}
          <Btn solid label={x.task.due_date === today ? 'Set time' : 'Set time on its day'} color='#7ab8ff' onPress={() => { setSel(null); onSchedTask && onSchedTask(x.task, 'own'); }} />
        </View>
      );
    }
    return (
      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        <Btn solid label='Edit' color='#7ab8ff' onPress={() => { setSel(null); onOpenEvent && onOpenEvent(x.event); }} />
      </View>
    );
  };

  const card = (x, children) => (
    <Pressable key={x.key} onPress={() => setSel(c => (c === x.key ? null : x.key))}>
      <View style={[s.task, { marginTop: 6 }, sel === x.key && { borderWidth: 1, borderColor: '#7ab8ff' }]}>
        {children}
        {sel === x.key && actions(x)}
      </View>
    </Pressable>
  );

  return (
    <View style={box}>
      <Pressable onPress={onToggle}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={[s.cardTitle, { color: '#7ab8ff', flexShrink: 1, marginRight: 6 }, compact && { fontSize: 14, marginBottom: 2 }]} numberOfLines={1}>This week</Text>
          <Text style={[s.small, { color: '#7ab8ff', fontSize: 12 }]}>{open ? 'Hide' : 'Show'}</Text>
        </View>
        <Text style={[s.small, compact && { fontSize: 12 }, amber && { color: '#ffd180' }]} numberOfLines={compact ? 1 : undefined}>{summary}</Text>
      </Pressable>

      {open && (
        <View style={{ marginTop: 8 }}>
          <View style={s.row}>
            <Btn label='Ahead' color='#7ab8ff' solid={tab === 'ahead'} onPress={() => setTab('ahead')} />
            <Btn label='Last week' color='#7ab8ff' solid={tab === 'last'} onPress={() => setTab('last')} />
          </View>
          <ScrollView style={{ maxHeight: Math.round(winH * 0.3) }} nestedScrollEnabled>
            {tab === 'ahead' && (
              <View>
                {prepList.length > 0 && <Text style={[s.small, { marginTop: 6 }]}>Prep (tap to schedule)</Text>}
                {prepList.map(p => card(p, (
                  <View>
                    <Text style={s.body}>{p.title}</Text>
                    <Text style={[s.small, p.now && { color: '#ffd180' }]}>
                      {(p.now ? 'Start now' : 'Start by ' + dayName(p.by)) + ' - due ' + dayName(p.date) + (impName(p.imp) ? ' - ' + impName(p.imp) : '') + (p.prep ? ' - prep ' + prepName(p.prep) : '')}
                    </Text>
                  </View>
                )))}
                <Text style={[s.small, { marginTop: 10 }]}>Next 7 days (tap to schedule)</Text>
                {items.length === 0 && <Text style={[s.small, { marginTop: 6 }]}>Nothing dated in the next 7 days.</Text>}
                {items.map(x => card(x, (
                  <View>
                    <Text style={s.body}>{x.title}</Text>
                    <Text style={s.small}>{x.kind + ' - ' + dayName(x.date) + (x.start ? ' at ' + x.start : '')}</Text>
                  </View>
                )))}
              </View>
            )}
            {tab === 'last' && (
              <View>
                <Text style={[s.body, { marginTop: 6 }]}>{'Finished in the last 7 days: ' + doneWeek.length}</Text>
                <Text style={[s.body, late.length > 0 && { color: '#ff9797' }]}>{'Still open and late: ' + late.length}</Text>
                {late.slice(0, 5).map(t => (
                  <View key={t.id} style={[s.task, { marginTop: 6 }]}>
                    <Text style={s.body}>{t.title}</Text>
                    <Text style={[s.small, { color: '#ff9797' }]}>{'Due ' + dayName(t.due_date)}</Text>
                  </View>
                ))}
                {late.length > 5 && <Text style={[s.small, { marginTop: 6 }]}>{'and ' + (late.length - 5) + ' more'}</Text>}
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
