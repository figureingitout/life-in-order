import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import native from './alarmNative';
import { track } from './track';

let N = null;
try {
  N = require('expo-notifications');
} catch (e) {
  N = null;
}

// Alarms the app set. A real iPhone alarm when this build and iOS allow it (iOS 26 and later), otherwise a reminder.
const STORE = 'life_in_order_alarms';
const PREFIX = 'alarm|';
let list = [];
const subs = new Set();
let notice = null;

const emit = () => subs.forEach(f => f(list));
const save = () => {
  AsyncStorage.setItem(STORE, JSON.stringify(list));
  emit();
};
export const onAlarms = f => {
  subs.add(f);
  f(list);
  return () => subs.delete(f);
};
// Shows a short result line, set by App.
export const setAlarmNotice = f => {
  notice = f;
};
export const loadAlarms = async () => {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(STORE)) || '[]');
    list = Array.isArray(v) ? v.filter(a => a && (a.repeat || a.at > Date.now() - 60000)).map(a => (a.repeat ? { ...a, at: nextAt(a) } : a)).sort((x, y) => x.at - y.at) : [];
  } catch (e) {
    list = [];
  }
  emit();
};

const kit = () => {
  try {
    return native && native.default && native.default.isSupported ? native : null;
  } catch (e) {
    return null;
  }
};
export const realAlarms = () => !!kit();

const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 3) | 8).toString(16);
});
const two = n => (n < 10 ? '0' + n : '' + n);
export const alarmWhen = at => {
  const d = new Date(at);
  const h = d.getHours();
  const m = d.getMinutes();
  const clock = (h % 12 === 0 ? 12 : h % 12) + ':' + two(m) + (h < 12 ? ' AM' : ' PM');
  const day = new Date();
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - day) / 86400000);
  if (diff === 0) return clock + ' today';
  if (diff === 1) return clock + ' tomorrow';
  return clock + ', ' + d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

const DAYNAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// Which weekdays (0 = Sunday) a repeating one rings on.
const daysOf = a => (a.repeat === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : a.repeat === 'weekdays' ? [1, 2, 3, 4, 5] : a.repeat === 'weekly' ? [new Date(a.at).getDay()] : null);
export const REPEATS = [{ id: 'none', label: 'Once' }, { id: 'daily', label: 'Daily' }, { id: 'weekdays', label: 'Weekdays' }, { id: 'weekly', label: 'Weekly' }];
export const repeatText = r => ({ daily: 'Every day', weekdays: 'Weekdays', weekly: 'Every week' }[r] || '');
// The next time a repeating one rings, from its time of day.
const nextAt = a => {
  const days = daysOf(a);
  if (!days) return a.at;
  const t = new Date(a.at);
  const now = Date.now();
  for (let i = 0; i < 8; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(t.getHours(), t.getMinutes(), 0, 0);
    if (d.getTime() > now && days.includes(d.getDay())) return d.getTime();
  }
  return a.at;
};

const ring = async a => {
  const k = a.wantAlarm === false ? null : kit();
  const days = daysOf(a);
  const when = new Date(a.at);
  if (k) {
    try {
      const ok = await k.default.requestAuthorization();
      if (!ok) return 'denied';
      await k.AlarmKitManager.shared.scheduleOrReschedule(a.id, k.AlarmConfigurationFactory.create({
        countdownDuration: { preAlert: 0, postAlert: 0 },
        schedule: days ? { type: 'relative', hour: when.getHours(), minute: when.getMinutes(), weekdays: days.map(d => DAYNAMES[d]) } : { type: 'fixed', date: a.at },
        attributes: {
          presentation: { alert: { title: a.title, stopButton: { text: 'Stop', textColor: '#FFFFFF', systemImageName: 'stop.circle' } } },
          tintColor: '#78e2c3',
        },
      }));
      return 'alarm';
    } catch (e) {
      // Fall through to a reminder.
    }
  }
  if (Platform.OS === 'web') return 'reminder';
  if (!N) return 'error';
  try {
    let perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') perm = await N.requestPermissionsAsync();
    if (perm.status !== 'granted') return 'denied';
    const T = N.SchedulableTriggerInputTypes || {};
    const content = { title: a.title, body: a.wantAlarm === false ? 'Reminder' : 'Alarm', sound: true, interruptionLevel: 'timeSensitive' };
    if (!days) {
      await N.scheduleNotificationAsync({ identifier: PREFIX + a.id, content: { ...content, body: content.body + ' for ' + alarmWhen(a.at) }, trigger: { type: T.DATE || 'date', date: when } });
    } else if (a.repeat === 'daily') {
      await N.scheduleNotificationAsync({ identifier: PREFIX + a.id, content, trigger: { type: T.DAILY || 'daily', hour: when.getHours(), minute: when.getMinutes() } });
    } else {
      for (const d of days) await N.scheduleNotificationAsync({ identifier: PREFIX + a.id + '|' + d, content, trigger: { type: T.WEEKLY || 'weekly', weekday: d + 1, hour: when.getHours(), minute: when.getMinutes() } });
    }
    return 'reminder';
  } catch (e) {
    return 'error';
  }
};

const unring = async a => {
  if (a.kind === 'alarm') {
    const k = kit();
    try {
      if (k) await k.default.cancel(a.id);
    } catch (e) {}
  } else if (N && Platform.OS !== 'web') {
    const ids = [PREFIX + a.id].concat([0, 1, 2, 3, 4, 5, 6].map(d => PREFIX + a.id + '|' + d));
    for (const id of ids) {
      try {
        await N.cancelScheduledNotificationAsync(id);
      } catch (e) {}
    }
  }
};

export const alarmFor = key => (key ? list.find(a => a.key === key) : null);

// { at (ms), title, key (which task or appointment, or null), repeat, wantAlarm (false: a plain reminder) } -> the alarm, or { err }
export const setAlarm = async ({ at, title, key, repeat, wantAlarm }) => {
  const rep = repeat && repeat !== 'none' ? repeat : null;
  if (!rep && !(at > Date.now())) return { err: 'That time has already passed.' };
  const old = alarmFor(key);
  if (old) await cancelAlarm(old.id);
  const a = { id: uuid(), at, title: String(title || (wantAlarm === false ? 'Reminder' : 'Alarm')).slice(0, 80), key: key || null, repeat: rep, wantAlarm: wantAlarm !== false };
  if (rep) a.at = nextAt(a);
  const kind = await ring(a);
  if (kind === 'denied') return { err: 'Alarms are not allowed for Life In Order. You can allow them in the iPhone Settings app.' };
  if (kind === 'error') return { err: 'Could not set it.' };
  a.kind = kind;
  if (a.wantAlarm) track('alarm_set', { real: kind === 'alarm' });
  list = list.concat(a).sort((x, y) => x.at - y.at);
  save();
  return a;
};

export const cancelAlarm = async id => {
  const a = list.find(x => x.id === id);
  if (!a) return;
  await unring(a);
  list = list.filter(x => x.id !== id);
  save();
};

const startOf = (ds, t) => {
  if (!ds || !t) return null;
  const p = String(ds).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Number(t.slice(0, 2)), Number(t.slice(3, 5)), 0).getTime();
};

// Keeps alarms on tasks and appointments in step: moved items move their alarm, removed or done items drop it.
export const syncItemAlarms = async (tasks, events) => {
  const now = Date.now();
  const moved = list.some(a => a.repeat && a.at <= now);
  list = list.map(a => (a.repeat && a.at <= now ? { ...a, at: nextAt(a) } : a)).sort((x, y) => x.at - y.at);
  const gone = list.filter(a => !a.repeat && a.at <= now - 60000);
  if (gone.length) list = list.filter(a => a.repeat || a.at > now - 60000);
  if (gone.length || moved) save();
  for (const a of list.filter(x => x.key)) {
    const [kind, id] = a.key.split(':');
    const row = kind === 'task' ? (tasks || []).find(t => String(t.id) === id) : (events || []).find(e => String(e.id) === id);
    // Right after start the lists may still be empty: then a missing item is not yet a removed one.
    if (!row && !(tasks || []).length && !(events || []).length) continue;
    const start = row && !row.done && !row.status ? startOf(kind === 'task' ? row.due_date : row.event_date, row.start_time) : null;
    if (!start || start <= now) {
      if (a.at > now) await cancelAlarm(a.id);
      continue;
    }
    if (start !== a.at || row.title !== a.title) await setAlarm({ at: start, title: row.title, key: a.key });
  }
};

// The hold-menu line for a task or appointment with a time.
export const alarmMenuItem = (kind, row) => {
  const start = startOf(kind === 'task' ? row.due_date : row.event_date, row.start_time);
  if (!start || row.done) return null;
  const key = kind + ':' + row.id;
  const on = alarmFor(key);
  if (on) return { label: 'Remove the alarm', onPress: () => cancelAlarm(on.id).then(() => notice && notice({ title: 'Alarm removed', sub: row.title })) };
  if (start <= Date.now()) return null;
  return {
    label: 'Set an alarm',
    onPress: async () => {
      const r = await setAlarm({ at: start, title: row.title, key });
      if (notice) notice(r.err ? { title: r.err, sub: row.title } : { title: (r.kind === 'alarm' ? 'Alarm set for ' : 'Reminder set for ') + alarmWhen(r.at), sub: row.title, alarm: r });
    },
  };
};

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// "alarm 6:30 tomorrow", "wake me up at 6am", "set an alarm for 7 to take meds", "alarm in 20 minutes"
export const readAlarm = (text, now = new Date()) => {
  const t = String(text || '').toLowerCase().replace(/[\u2019']/g, '');
  let at = null;
  const rel = t.match(/\bin (\d+|an?|half an?) (min|mins|minute|minutes|hour|hours|hr|hrs)\b/);
  if (rel) {
    const n = /^half/.test(rel[1]) ? 0.5 : /^an?$/.test(rel[1]) ? 1 : Number(rel[1]);
    at = new Date(now.getTime() + n * (/^h/.test(rel[2]) ? 3600000 : 60000));
  } else {
    let h = null;
    let m = 0;
    let ap = null;
    let x;
    if (/\bnoon\b/.test(t)) h = 12;
    else if (/\bmidnight\b/.test(t)) h = 0;
    else if ((x = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s?m\b/))) {
      h = Number(x[1]);
      m = Number(x[2] || 0);
      ap = x[3];
    } else if ((x = t.match(/\b(\d{1,2}):(\d{2})\b/))) {
      h = Number(x[1]);
      m = Number(x[2]);
    } else if ((x = t.match(/\b(?:at|for)\s+(\d{1,2})(?!\s*(?:min|hour|hr|\d))\b/))) h = Number(x[1]);
    if (h == null || h > 23 || m > 59) return null;
    if (ap === 'p' && h < 12) h += 12;
    if (ap === 'a' && h === 12) h = 0;
    if (ap && h > 23) return null;
    let day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let fixedDay = false;
    if (/\btomorrow\b/.test(t)) {
      day.setDate(day.getDate() + 1);
      fixedDay = true;
    } else {
      const wd = DAYS.findIndex(d => new RegExp('\\b' + d + '\\b').test(t));
      if (wd >= 0) {
        day.setDate(day.getDate() + ((wd - day.getDay() + 7) % 7));
        fixedDay = true;
      }
    }
    const tries = ap || h >= 13 || h === 0 || /\bnoon|midnight\b/.test(t) || (x && x[2] && h >= 12) || /\bwake\b/.test(t) ? [h] : h === 12 ? [12, 0] : [h, h + 12];
    const pick = base => tries.map(hh => new Date(base.getFullYear(), base.getMonth(), base.getDate(), hh, m, 0)).filter(d => d > now).sort((a, b) => a - b)[0];
    at = pick(day);
    if (!at) {
      const next = new Date(day);
      next.setDate(next.getDate() + (fixedDay ? 7 : 1));
      at = pick(next);
    }
    if (!at) return null;
  }
  const lab = String(text || '').match(/\b(?:to|for|called|named|labell?ed)\s+((?![0-9])[^]*)$/i);
  let title = lab ? lab[1].replace(/\b(today|tomorrow|tonight|in the morning|at \S+|on \S+day)\b/gi, '').replace(/\s+/g, ' ').trim() : '';
  if (/^(an? )?(alarm|wake ?up)$/i.test(title) || /^\d/.test(title)) title = '';
  return { at: at.getTime(), title: title ? title[0].toUpperCase() + title.slice(1) : 'Alarm' };
};
