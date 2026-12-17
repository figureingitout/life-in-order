import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './styles';
import { Btn, Input, Segmented } from './ui';
import { Group, Row, SwitchRow } from './Group';
import { TimeWheels } from './Wheel';
import { WorkSettings } from './Work';
import { onAlarms, realAlarms, alarmWhen, cancelAlarm } from './Alarms';
import { onRemind, remindPrefs, setRemind, remindPerm, askRemindPerm, LEADS } from './Alerts';
import { WEEKDAYS, CAPS } from './util';

export const REC_ASK_KEY = 'life_in_order_rec_confirm';
const REC_ACK_KEY = 'life_in_order_rec_ack';
// The recording warning shows until it has been agreed to once, or every time if that is turned on in Settings.
// 'off' was saved by older versions when the warning was turned off.
export const needRecWarning = async () => {
  const ask = await AsyncStorage.getItem(REC_ASK_KEY);
  if (ask === 'always') return true;
  return ask !== 'off' && (await AsyncStorage.getItem(REC_ACK_KEY)) !== 'yes';
};
export const ackRecWarning = () => AsyncStorage.setItem(REC_ACK_KEY, 'yes').catch(() => {});

const mkDays = () => {
  const d = {};
  for (let i = 0; i < 7; i++) d[i] = { on: true, start: 480, end: 1080 };
  return d;
};

export const DEFAULT_HOURS = {
  on: false,
  start: 480,
  end: 1080,
  perDay: false,
  hide: false,
  breaks: false,
  breakStart: 720,
  breakLen: 60,
  days: mkDays(),
};

export function mergeHours(saved) {
  const sv = saved || {};
  return { ...DEFAULT_HOURS, ...sv, days: { ...mkDays(), ...(sv.days || {}) } };
}

export function mt(m) {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
}

export function dayWin(hrs, ds) {
  if (!hrs.on) return null;
  const wd = new Date(ds + 'T12:00:00').getDay();
  const c = hrs.perDay ? hrs.days[wd] : hrs;
  if (hrs.perDay && !c.on) return { off: true };
  return { start: c.start, end: c.end };
}

export function isAvail(hrs, ds, m) {
  const w = dayWin(hrs, ds);
  if (!w) return true;
  if (w.off) return false;
  if (m < w.start || m >= w.end) return false;
  if (hrs.breaks && m >= hrs.breakStart && m < hrs.breakStart + hrs.breakLen) return false;
  return true;
}

export function availHours(hrs, ds, cap) {
  const w = dayWin(hrs, ds);
  if (!w) return cap;
  if (w.off) return 0;
  let mins = Math.max(0, w.end - w.start);
  if (hrs.breaks) {
    const a = Math.max(w.start, hrs.breakStart);
    const b = Math.min(w.end, hrs.breakStart + hrs.breakLen);
    mins -= Math.max(0, b - a);
  }
  return Math.max(0, mins) / 60;
}

function RemindSettings() {
  const [p, setP] = useState(remindPrefs());
  const [perm, setPerm] = useState('granted');
  useEffect(() => onRemind(setP), []);
  useEffect(() => {
    remindPerm().then(setPerm);
  }, []);
  const turn = async v => {
    setRemind({ on: v });
    if (v && perm === 'ask') setPerm(await askRemindPerm());
  };
  const note = perm === 'denied' ? 'Notifications are off for Life In Order. To get reminders, allow them in the iPhone Settings app, under Notifications.' : perm === 'missing' ? 'Reminders are not available here.' : p.on ? 'A banner before each appointment and each task with a time. Hold an item to change it just for that one.' : 'Off. You will not get banners before things start.';
  return (
    <Group title='Reminders' note={note}>
      <SwitchRow label='Remind me before things start' value={!!p.on} onChange={turn} />
      {p.on && (
        <View style={{ paddingVertical: 8 }}>
          <Segmented items={LEADS.map(v => ({ id: v, label: v === 60 ? '1 h' : v + ' min' }))} value={p.lead} onChange={v => setRemind({ lead: v })} />
        </View>
      )}
      {p.on && <SwitchRow label='Play a sound' value={!!p.sound} onChange={v => setRemind({ sound: v })} />}
    </Group>
  );
}

function AlarmList() {
  const [list, setList] = useState([]);
  useEffect(() => onAlarms(setList), []);
  const real = realAlarms();
  return (
    <Group title='Alarms' note={real ? 'These ring like the Clock app, even on silent. To add one, hold a task or appointment with a time, or type "alarm 6 AM tomorrow" in the bar.' : 'To add one, hold a task or appointment with a time, or type "alarm 6 AM tomorrow" in the bar. For now these come as reminders. Real iPhone alarms need iOS 26 and the next build of the app.'}>
      {list.length === 0 && <Row label='No alarms set' />}
      {list.map(a => (
        <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56 }}>
          <View style={{ flex: 1, paddingVertical: 8 }}>
            <Text style={[s.body, { fontSize: 17 }]} numberOfLines={1}>{alarmWhen(a.at)}</Text>
            <Text style={s.small} numberOfLines={1}>{a.title + (a.kind === 'alarm' ? '' : ', as a reminder')}</Text>
          </View>
          <Btn label='Remove' a11y={'Remove the alarm for ' + alarmWhen(a.at)} color='#ff8a8a' onPress={() => cancelAlarm(a.id)} />
        </View>
      ))}
    </Group>
  );
}

export default function Settings({ work, setWork, hrs, setHrs, themeMode, setThemeMode, cap, saveCap }) {
  const [edit, setEdit] = useState(null);
  const [recAsk, setRecAsk] = useState(false);
  const isPreset = CAPS.indexOf(cap) >= 0;
  const [capDraft, setCapDraft] = useState(isPreset ? '' : String(cap));
  const [capErr, setCapErr] = useState('');
  useEffect(() => {
    if (CAPS.indexOf(cap) < 0) setCapDraft(String(cap));
    else setCapDraft('');
  }, [cap]);
  const saveCustomCap = () => {
    const n = parseFloat(String(capDraft).replace(',', '.'));
    if (!isFinite(n) || n < 0.5 || n > 24) {
      setCapErr('Enter a number of hours from 0.5 to 24.');
      return;
    }
    setCapErr('');
    saveCap(Math.round(n * 2) / 2);
  };
  useEffect(() => {
    AsyncStorage.getItem(REC_ASK_KEY).then(v => setRecAsk(v === 'always'));
  }, []);
  const toggleRecAsk = () => {
    const on = !recAsk;
    setRecAsk(on);
    if (on) AsyncStorage.setItem(REC_ASK_KEY, 'always');
    else AsyncStorage.removeItem(REC_ASK_KEY);
  };
  const upd = p => setHrs({ ...hrs, ...p });
  const updDay = (d, p) => setHrs({ ...hrs, days: { ...hrs.days, [d]: { ...hrs.days[d], ...p } } });
  const getVal = e => (e.f === 'brk' ? hrs.breakStart : e.d == null ? hrs[e.f] : hrs.days[e.d][e.f]);
  const setVal = (e, m) => {
    if (e.f === 'brk') upd({ breakStart: m });
    else if (e.d == null) upd({ [e.f]: m });
    else updDay(e.d, { [e.f]: m });
  };
  const pick = (f, d) => setEdit(edit && edit.f === f && edit.d === d ? null : { f, d });
  const isEd = (f, d) => !!edit && edit.f === f && edit.d === d;
  const cur = edit ? getVal(edit) : 0;
  const bad = !hrs.perDay && hrs.end <= hrs.start;
  const wheel = (f, d) => isEd(f, d) && <View style={{ paddingBottom: 10 }}><TimeWheels h={Math.floor(cur / 60)} m={cur % 60} onChange={p => setVal(edit, p.h * 60 + p.m)} /></View>;
  const timeRow = (name, f, value) => (
    <View key={f}>
      <Row label={name} value={mt(value)} on={isEd(f, null)} onPress={() => pick(f, null)} />
      {wheel(f, null)}
    </View>
  );
  const timeBtn = (f, d) => (
    <Pressable onPress={() => pick(f, d)} accessibilityRole='button' accessibilityLabel={WEEKDAYS[d] + (f === 'start' ? ' start ' : ' end ') + mt(hrs.days[d][f])} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
      <Text style={{ color: isEd(f, d) ? '#78e2c3' : '#d2d6dc', fontSize: 15 }}>{mt(hrs.days[d][f])}</Text>
    </Pressable>
  );

  return (
    <View>
      <Group title='Appearance'>
        <View style={{ paddingVertical: 8 }}>
          <Segmented items={[{ id: 'system', label: 'System' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} value={themeMode} onChange={setThemeMode} />
        </View>
      </Group>

      <Group title='Your day' note={bad ? 'End should be after start.' : hrs.on ? '' : 'Used to show how full a day is.'}>
        <SwitchRow label='Set my available hours' value={!!hrs.on} onChange={v => { setEdit(null); upd({ on: v }); }} />
        {hrs.on && !hrs.perDay && timeRow('Starts', 'start', hrs.start)}
        {hrs.on && !hrs.perDay && timeRow('Ends', 'end', hrs.end)}
        {hrs.on && <SwitchRow label='Different hours each day' value={!!hrs.perDay} onChange={v => { setEdit(null); upd({ perDay: v }); }} />}
        {hrs.on && hrs.perDay && [0, 1, 2, 3, 4, 5, 6].map(d => (
          <View key={d}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 50 }}>
              <Text style={[s.body, { flex: 1 }]}>{WEEKDAYS[d].slice(0, 3)}</Text>
              {hrs.days[d].on && timeBtn('start', d)}
              {hrs.days[d].on && <Text style={s.small}>to</Text>}
              {hrs.days[d].on && timeBtn('end', d)}
              <Switch accessibilityLabel={WEEKDAYS[d] + ' available'} value={!!hrs.days[d].on} onValueChange={v => updDay(d, { on: v })} trackColor={{ true: '#34c759' }} />
            </View>
            {wheel('start', d)}
            {wheel('end', d)}
          </View>
        ))}
        {hrs.on && <SwitchRow label='Hide other hours' value={!!hrs.hide} onChange={v => upd({ hide: v })} />}
        {hrs.on && <SwitchRow label='Daily break' value={!!hrs.breaks} onChange={v => { setEdit(null); upd({ breaks: v }); }} />}
        {hrs.on && hrs.breaks && timeRow('Break starts', 'brk', hrs.breakStart)}
        {hrs.on && hrs.breaks && (
          <View style={{ paddingVertical: 8 }}>
            <Segmented items={[30, 45, 60, 90].map(v => ({ id: v, label: v + ' min' }))} value={hrs.breakLen} onChange={v => upd({ breakLen: v })} />
          </View>
        )}
        {!hrs.on && (
          <View style={{ paddingBottom: 10 }}>
            <Row label='Hours in a full day' value={cap + ' h'} />
            <Segmented items={CAPS.map(v => ({ id: v, label: v + ' h' }))} value={cap} onChange={saveCap} />
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <Input style={[s.input, { flex: 1, minWidth: 0, marginBottom: 0, marginRight: 8, paddingVertical: 12 }]} placeholder='Or type your own, like 7.5' placeholderTextColor='#b2b8c1' keyboardType='decimal-pad' value={capDraft} onChangeText={v => { setCapDraft(v); setCapErr(''); }} onSubmitEditing={saveCustomCap} returnKeyType='done' />
              <View style={{ marginTop: 8 }}><Btn solid disabled={!String(capDraft).trim()} label='Set' onPress={saveCustomCap} /></View>
            </View>
            {!!capErr && <Text style={[s.small, { color: '#ff9797', marginTop: 6 }]}>{capErr}</Text>}
          </View>
        )}
      </Group>

      <WorkSettings work={work} setWork={setWork} />

      <RemindSettings />

      <AlarmList />

      <Group title='Recording' note={"The reminder to get everyone's OK shows once. Turn this on to see it before every recording."}>
        <SwitchRow label='Ask every time' value={recAsk} onChange={toggleRecAsk} />
      </Group>
    </View>
  );
}
