import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal, Switch } from 'react-native';
import { s } from './styles';
import { Btn, Segmented } from './ui';
import SwipeSheet from './SwipeSheet';
import { SwitchRow } from './Group';
import { TimeWheels } from './Wheel';
import { WEEKDAYS, niceDate, fromStr, addDays, toStr } from './util';

// Work hours: shown as a shaded band on the day. Nothing is blocked; tasks still go anywhere.
export const WORK_STORE = 'life_in_order_work';
export const WORK_TINT = '#7ab8ff1f';
const mkDays = () => {
  const d = {};
  for (let i = 0; i < 7; i++) d[i] = { on: i > 0 && i < 6, start: 480, end: 1020 };
  return d;
};
export const mergeWork = saved => {
  const sv = saved || {};
  return { on: false, ...sv, days: { ...mkDays(), ...(sv.days || {}) }, over: { ...(sv.over || {}) } };
};
// The work hours on one day, or null when not working.
export const workWin = (work, ds) => {
  if (!work || !work.on) return null;
  const o = work.over[ds];
  if (o) return o.off ? null : { start: o.start, end: o.end, changed: true };
  const d = work.days[fromStr(ds).getDay()];
  return d && d.on && d.end > d.start ? { start: d.start, end: d.end } : null;
};
// 8 AM, 5:30 PM
export const shortT = m => {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  return (h % 12 === 0 ? 12 : h % 12) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + (h >= 12 ? ' PM' : ' AM');
};
// Keeps one-day changes from the last two months and later.
export const setDay = (work, ds, val) => {
  const cut = addDays(toStr(new Date()), -60);
  const over = {};
  Object.keys(work.over).forEach(k => { if (k >= cut && k !== ds) over[k] = work.over[k]; });
  if (val) over[ds] = val;
  return { ...work, over };
};

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const toMin = v => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v || ''));
  if (!m) return null;
  const n = Number(m[1]) * 60 + Number(m[2]);
  return n >= 0 && n <= 1440 ? n : null;
};
const range = (a, b) => (a === b ? shortT(a) : shortT(a) + '-' + shortT(b)).replace(/ AM-(.+ AM)/, '-$1').replace(/ PM-(.+ PM)/, '-$1');
// Applies what the AI read, e.g. [{ weekday: 'monday', start: '08:00', end: '17:00' }, { date: '2026-12-25', off: true }].
// Returns { work, said } or null when nothing usable came back.
export const readWork = (work, list) => {
  let next = { ...work, on: true, days: { ...work.days } };
  const week = {};
  const dated = [];
  (list || []).forEach(x => {
    if (!x) return;
    const off = !!x.off;
    const start = toMin(x.start);
    const end = toMin(x.end);
    if (!off && (start == null || end == null || end <= start)) return;
    const val = off ? { off: true } : { start, end };
    if (x.weekday) {
      const d = DAY_NAMES.indexOf(String(x.weekday).toLowerCase().trim());
      if (d < 0) return;
      next.days[d] = off ? { ...next.days[d], on: false } : { on: true, start, end };
      week[d] = val;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(String(x.date || ''))) {
      next = setDay(next, x.date, val);
      dated.push([x.date, val]);
    }
  });
  const order = [1, 2, 3, 4, 5, 6, 0].filter(d => week[d]);
  if (!order.length && !dated.length) return null;
  const say = v => (v.off ? 'off' : range(v.start, v.end));
  const parts = [];
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const a = WEEKDAYS[run[0]].slice(0, 3);
    const b = WEEKDAYS[run[run.length - 1]].slice(0, 3);
    parts.push((run.length === 1 ? a : run.length === 2 ? a + ', ' + b : a + '-' + b) + ' ' + say(week[run[0]]));
    run = [];
  };
  order.forEach((d, i) => {
    const prev = run[run.length - 1];
    const linked = run.length && [1, 2, 3, 4, 5, 6, 0].indexOf(d) === [1, 2, 3, 4, 5, 6, 0].indexOf(prev) + 1 && say(week[d]) === say(week[prev]);
    if (!linked) flush();
    run.push(d);
  });
  flush();
  dated.sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([ds, v]) => parts.push(WEEKDAYS[fromStr(ds).getDay()].slice(0, 3) + ' ' + niceDate(ds) + ' ' + say(v)));
  return { work: next, said: parts.join('; ') };
};

export function WorkSettings({ work, setWork }) {
  const [edit, setEdit] = useState(null); // { d, f }
  const updDay = (d, p) => setWork({ ...work, days: { ...work.days, [d]: { ...work.days[d], ...p } } });
  const isEd = (d, f) => !!edit && edit.d === d && edit.f === f;
  const btn = (d, f) => (
    <Pressable onPress={() => setEdit(isEd(d, f) ? null : { d, f })} accessibilityRole='button' accessibilityLabel={WEEKDAYS[d] + ' work ' + (f === 'start' ? 'starts ' : 'ends ') + shortT(work.days[d][f])} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
      <Text style={{ color: isEd(d, f) ? '#78e2c3' : '#d2d6dc', fontSize: 15 }}>{shortT(work.days[d][f])}</Text>
    </Pressable>
  );
  const bad = work.on && [0, 1, 2, 3, 4, 5, 6].some(d => work.days[d].on && work.days[d].end <= work.days[d].start);
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={[s.small, { marginLeft: 14, marginBottom: 6 }]}>Work</Text>
      <View style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14 }}>
        <SwitchRow label='Show my work hours' value={!!work.on} onChange={v => { setEdit(null); setWork({ ...work, on: v }); }} />
        {work.on && [1, 2, 3, 4, 5, 6, 0].map(d => {
          const c = work.days[d];
          return (
            <View key={d} style={{ borderTopWidth: 1, borderTopColor: '#585d66' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }}>
                <Text style={[s.body, { flex: 1 }]}>{WEEKDAYS[d].slice(0, 3)}</Text>
                {c.on ? btn(d, 'start') : <Text style={[s.small, { marginRight: 10 }]}>Off</Text>}
                {c.on && <Text style={s.small}>to</Text>}
                {c.on && btn(d, 'end')}
                <Switch accessibilityLabel={'Work on ' + WEEKDAYS[d]} value={!!c.on} onValueChange={v => { setEdit(null); updDay(d, { on: v }); }} trackColor={{ true: '#34c759' }} />
              </View>
              {!!edit && edit.d === d && (
                <View style={{ paddingBottom: 10 }}>
                  <TimeWheels h={Math.floor(c[edit.f] / 60)} m={c[edit.f] % 60} onChange={p => updDay(d, { [edit.f]: p.h * 60 + p.m })} />
                </View>
              )}
            </View>
          );
        })}
      </View>
      <Text style={[s.small, { marginHorizontal: 14, marginTop: 6 }]}>
        {bad ? 'A work day ends before it starts. Check the times.' : work.on ? 'Shown as a shaded band on each day. You can still plan anything during it. To change one day, tap Work above the hours on that day.' : 'Shows your work schedule on each day, so you can plan around it.'}
      </Text>
    </View>
  );
}

// Changes the work hours of one day.
export function WorkDaySheet({ edit, onClose, onSave }) {
  const [win, setWin] = useState({ start: 480, end: 1020 });
  const [f, setF] = useState('start');
  useEffect(() => {
    if (edit) {
      setWin({ start: edit.start, end: edit.end });
      setF('start');
    }
  }, [edit]);
  const bad = win.end <= win.start;
  return (
    <Modal visible={!!edit} animationType='slide' transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close' />
          <SwipeSheet onClose={onClose}>
            {!!edit && (
              <View style={{ padding: 16, paddingBottom: 28 }}>
                <Text style={s.cardTitle}>{'Work on ' + WEEKDAYS[fromStr(edit.ds).getDay()].slice(0, 3) + ', ' + niceDate(edit.ds)}</Text>
                <Segmented items={[{ id: 'start', label: 'Starts ' + shortT(win.start) }, { id: 'end', label: 'Ends ' + shortT(win.end) }]} value={f} onChange={setF} />
                <View style={{ marginTop: 10 }}>
                  <TimeWheels key={f} h={Math.floor(win[f] / 60)} m={win[f] % 60} onChange={p => setWin(w => ({ ...w, [f]: p.h * 60 + p.m }))} />
                </View>
                {bad && <Text style={[s.small, { color: '#ff9797', marginTop: 6 }]}>End should be after start.</Text>}
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Btn label='Cancel' color='#d2d6dc' onPress={onClose} />
                  <Btn solid disabled={bad} label='Save' onPress={() => onSave(edit.ds, win)} />
                </View>
              </View>
            )}
          </SwipeSheet>
        </View>
      </View>
    </Modal>
  );
}
