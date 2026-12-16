import React, { useState, useEffect } from 'react';
import { View, Text, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { s } from './styles';
import { Btn, Input } from './ui';
import { TimeWheels } from './Wheel';
import { WEEKDAYS, CAPS } from './util';
import VersionHistory from './Changelog';

export const REC_ASK_KEY = 'life_in_order_rec_confirm';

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

export default function Settings({ hrs, setHrs, themeMode, setThemeMode, cap, saveCap }) {
  const [edit, setEdit] = useState(null);
  const [recAsk, setRecAsk] = useState(true);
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
    AsyncStorage.getItem(REC_ASK_KEY).then(v => {
      if (v === 'off') setRecAsk(false);
    });
  }, []);
  const saveRecAsk = on => {
    setRecAsk(on);
    AsyncStorage.setItem(REC_ASK_KEY, on ? 'on' : 'off');
  };
  const toggleRecAsk = () => {
    if (!recAsk) return saveRecAsk(true);
    Alert.alert(
      'Turn off the recording reminder?',
      'Recording will start without asking you to confirm that everyone agreed. You are still responsible for making sure everyone in the conversation knows and agrees, since the law in many places requires it.',
      [
        { text: 'Keep it on', style: 'cancel' },
        { text: 'Turn off', style: 'destructive', onPress: () => saveRecAsk(false) },
      ]
    );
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
  const label = edit ? (edit.f === 'brk' ? 'Break start' : (edit.f === 'start' ? 'Start' : 'End') + (edit.d == null ? '' : ' - ' + WEEKDAYS[edit.d])) : '';

  return (
    <View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Appearance</Text>
        <Text style={s.small}>Choose light or dark, or follow your phone's setting.</Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          {[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(x => (
            <Btn key={x[0]} label={x[1]} color='#78e2c3' solid={themeMode === x[0]} onPress={() => setThemeMode(x[0])} />
          ))}
        </View>
      </View>

      <Text style={s.muted}>All of these are optional. With available hours off, the app uses your daily capacity below.</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Available hours</Text>
        <Text style={s.small}>The hours you want to schedule in. Used for the day view, the load meter and AI day planning.</Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Btn label={hrs.on ? 'On' : 'Off'} color='#78e2c3' solid={hrs.on} onPress={() => upd({ on: !hrs.on })} />
        </View>

        {hrs.on && (
          <View>
            {!hrs.perDay && (
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn label={'Start ' + mt(hrs.start)} color='#ffd180' solid={isEd('start', null)} onPress={() => pick('start', null)} />
                <Btn label={'End ' + mt(hrs.end)} color='#ffd180' solid={isEd('end', null)} onPress={() => pick('end', null)} />
              </View>
            )}
            {bad && <Text style={[s.small, { color: '#ff9797' }]}>End should be after start.</Text>}

            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn label={hrs.perDay ? 'Different hours per weekday: on' : 'Different hours per weekday: off'} color='#7ab8ff' solid={hrs.perDay} onPress={() => upd({ perDay: !hrs.perDay })} />
            </View>

            {hrs.perDay && [0, 1, 2, 3, 4, 5, 6].map(d => (
              <View key={d} style={{ marginTop: 8 }}>
                <Text style={s.body}>{WEEKDAYS[d]}</Text>
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Btn label={hrs.days[d].on ? 'Available' : 'Day off'} color='#78e2c3' solid={hrs.days[d].on} onPress={() => updDay(d, { on: !hrs.days[d].on })} />
                  {hrs.days[d].on && <Btn label={'Start ' + mt(hrs.days[d].start)} color='#ffd180' solid={isEd('start', d)} onPress={() => pick('start', d)} />}
                  {hrs.days[d].on && <Btn label={'End ' + mt(hrs.days[d].end)} color='#ffd180' solid={isEd('end', d)} onPress={() => pick('end', d)} />}
                </View>
              </View>
            ))}

            <Text style={[s.small, { marginTop: 10 }]}>Hours outside your window</Text>
            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn label='Dimmed' color='#b8c5d8' solid={!hrs.hide} onPress={() => upd({ hide: false })} />
              <Btn label='Hidden' color='#b8c5d8' solid={hrs.hide} onPress={() => upd({ hide: true })} />
            </View>

            <Text style={[s.small, { marginTop: 10 }]}>Break, not available for scheduling</Text>
            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn label={hrs.breaks ? 'Break: on' : 'Break: off'} color='#b6afff' solid={hrs.breaks} onPress={() => upd({ breaks: !hrs.breaks })} />
              {hrs.breaks && <Btn label={'Starts ' + mt(hrs.breakStart)} color='#ffd180' solid={isEd('brk', null)} onPress={() => pick('brk', null)} />}
            </View>
            {hrs.breaks && (
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                {[30, 45, 60, 90].map(v => (
                  <Btn key={v} label={v + ' min'} color='#b6afff' solid={hrs.breakLen === v} onPress={() => upd({ breakLen: v })} />
                ))}
              </View>
            )}

            {!!edit && (
              <View style={s.editor}>
                <Text style={[s.small, { textAlign: 'center' }]}>{label}</Text>
                <TimeWheels h={Math.floor(cur / 60)} m={cur % 60} onChange={p => setVal(edit, p.h * 60 + p.m)} />
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Btn solid label='Done' onPress={() => setEdit(null)} />
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Daily capacity</Text>
        <Text style={s.small}>How many hours of scheduled time is a full day for you. Used when available hours are off. Pick a preset or type your own.</Text>
        <View style={s.row}>
          {CAPS.map(v => (
            <Btn key={v} label={v + ' h'} color='#78e2c3' solid={cap === v} onPress={() => saveCap(v)} />
          ))}
        </View>
        <Text style={[s.small, { marginTop: 10 }]}>{isPreset ? 'Custom hours' : 'Custom: ' + cap + ' h'}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Input
            style={[s.input, { flex: 1, marginBottom: 0, marginRight: 8 }]}
            placeholder='For example 7.5'
            placeholderTextColor='#8693a8'
            keyboardType='decimal-pad'
            value={capDraft}
            onChangeText={v => { setCapDraft(v); setCapErr(''); }}
            onSubmitEditing={saveCustomCap}
            returnKeyType='done'
          />
          <Btn solid={!isPreset} label='Set' color='#78e2c3' onPress={saveCustomCap} />
        </View>
        {!!capErr && <Text style={[s.small, { color: '#ff9797', marginTop: 6 }]}>{capErr}</Text>}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Recording</Text>
        <Text style={s.small}>Before each recording, ask me to confirm that everyone in the conversation knows and has agreed to be recorded. Turn this off if you already handle that yourself.</Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Btn label={recAsk ? 'Ask before recording: on' : 'Ask before recording: off'} color='#ff9797' solid={recAsk} onPress={toggleRecAsk} />
        </View>
      </View>

      <VersionHistory />
    </View>
  );
}
