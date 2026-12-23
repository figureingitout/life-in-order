import AsyncStorage from '@react-native-async-storage/async-storage';
import { alarmFor, onAlarms } from './Alarms';

let N = null;
try {
  N = require('expo-notifications');
} catch (e) {
  N = null;
}

let ready = false;
const setup = () => {
  if (!N) return false;
  if (ready) return true;
  ready = true;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
  } catch (e) {}
  return true;
};

const two = n => (n < 10 ? '0' + n : '' + n);
const parse = (ds, t) => {
  const p = String(ds).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Number(t.slice(0, 2)), Number(t.slice(3, 5)), 0);
};
const clock = d => {
  const h = d.getHours();
  const m = d.getMinutes();
  return (h % 12 === 0 ? 12 : h % 12) + (m ? ':' + two(m) : '') + (h < 12 ? ' AM' : ' PM');
};

export const endedNoOutcome = events => {
  const now = Date.now();
  const back = now - 14 * 24 * 3600 * 1000;
  return (events || []).filter(e => {
    if (e.status) return false;
    const end = e.start_time ? parse(e.event_date, e.start_time).getTime() + (e.duration_min || 60) * 60000 : parse(e.event_date, '23:59').getTime();
    return end < now && end > back;
  });
};

// Reminder settings: on, minutes before, sound, and per-item choices ({ 'event:12': 30, 'task:5': 'none' }).
const STORE = 'life_in_order_reminders';
const ASKED = 'life_in_order_reminders_asked';
export const LEADS = [5, 10, 15, 30, 60];
// morning: null (off) or 'HH:MM', for a summary of the day's top three things.
let prefs = { on: true, lead: 15, sound: true, items: {}, morning: null };
const subs = new Set();
export const onRemind = f => {
  subs.add(f);
  f(prefs);
  return () => subs.delete(f);
};
export const remindPrefs = () => prefs;
export const loadRemind = async () => {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(STORE)) || 'null');
    if (v) prefs = { ...prefs, ...v, items: { ...(v.items || {}) } };
  } catch (e) {}
  subs.forEach(f => f(prefs));
  resync();
};
export const setRemind = p => {
  prefs = { ...prefs, ...p };
  AsyncStorage.setItem(STORE, JSON.stringify(prefs));
  subs.forEach(f => f(prefs));
  resync();
};
// For one task or appointment: 'none', 0 (at the start) or minutes before. null goes back to the default.
export const remindFor = key => (prefs.items[key] == null ? null : prefs.items[key]);
export const setRemindFor = (key, v) => {
  const items = { ...prefs.items };
  if (v == null) delete items[key];
  else items[key] = v;
  setRemind({ items });
};
export const leadText = v => (v === 'none' ? 'No reminder' : v === 0 ? 'At the start' : v >= 60 ? v / 60 + (v === 60 ? ' hour' : ' hours') + ' before' : v + ' min before');

// 'granted', 'denied', 'ask' (not asked yet) or 'missing'
export const remindPerm = async () => {
  if (!setup()) return 'missing';
  try {
    const p = await N.getPermissionsAsync();
    return p.status === 'granted' ? 'granted' : p.status === 'denied' || p.canAskAgain === false ? 'denied' : 'ask';
  } catch (e) {
    return 'missing';
  }
};
export const askRemindPerm = async () => {
  AsyncStorage.setItem(ASKED, '1');
  if (!setup()) return 'missing';
  try {
    const p = await N.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
    resync();
    return p.status === 'granted' ? 'granted' : 'denied';
  } catch (e) {
    return 'missing';
  }
};
// True once, when the app should explain reminders before iOS asks.
export const shouldOfferRemind = async () => {
  if (!prefs.on || (await AsyncStorage.getItem(ASKED))) return false;
  return (await remindPerm()) === 'ask';
};
export const markRemindAsked = () => AsyncStorage.setItem(ASKED, '1');

const RANK = { do: 0, schedule: 1, limit: 2, drop: 3 };
// The day's top three: appointments with a time first, then tasks for that day, most important first.
export const topThree = (ds, events, tasks) => {
  const ev = (events || []).filter(e => e.event_date === ds && !e.status).sort((a, b) => String(a.start_time || '99').localeCompare(String(b.start_time || '99')))
    .map(e => (e.start_time ? clock(parse(ds, e.start_time)) + ' ' : '') + e.title);
  const tk = (tasks || []).filter(t => !t.done && t.due_date === ds).sort((a, b) => (RANK[a.quadrant] ?? 4) - (RANK[b.quadrant] ?? 4) || String(a.start_time || '99').localeCompare(String(b.start_time || '99')))
    .map(t => (t.start_time ? clock(parse(ds, t.start_time)) + ' ' : '') + t.title);
  return ev.concat(tk).slice(0, 3);
};

const PREFIX = 'lio|';
const WEEK = 7 * 24 * 3600 * 1000;
const MAX = 60; // iOS keeps at most 64 waiting notifications.

// What should be scheduled right now. The id holds everything about the reminder, so any change gives a new id.
const wanted = (events, tasks, room) => {
  const now = Date.now();
  const items = [];
  const add = (at, title, body) => {
    const t = at.getTime();
    if (t > now && t < now + WEEK) items.push({ id: PREFIX + t + '|' + title + '|' + body + '|' + (prefs.sound ? 's' : 'q'), at, title, body });
  };
  const before = (key, start, title, word, prep) => {
    if (!prefs.on || alarmFor(key)) return;
    const own = remindFor(key);
    if (own === 'none') return;
    const lead = own == null ? prefs.lead : own;
    add(new Date(start.getTime() - lead * 60000), lead === 0 ? title + ' is starting' : title + ' in ' + leadText(lead).replace(' before', ''), word + ' ' + clock(start) + '.');
    if (prep && prep > lead) add(new Date(start.getTime() - prep * 60000), 'Time to get ready for ' + title, word + ' ' + clock(start) + '. You planned ' + leadText(prep).replace(' before', '') + ' to get ready.');
  };
  (events || []).forEach(e => {
    if (!e.start_time || e.status) return;
    const start = parse(e.event_date, e.start_time);
    const end = new Date(start.getTime() + (e.duration_min || 60) * 60000);
    before('event:' + e.id, start, e.title, 'Starts at', e.prep_min);
    add(new Date(end.getTime() + 10 * 60000), 'Did you make it to ' + e.title + '?', 'Open Life In Order and mark it Completed or Missed.');
  });
  (tasks || []).forEach(t => {
    if (t.done || !t.due_date || !t.start_time) return;
    before('task:' + t.id, parse(t.due_date, t.start_time), t.title, 'Planned for', t.prep_min);
  });
  if (prefs.morning) {
    const d0 = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
      const ds = d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
      const top = topThree(ds, events, tasks);
      add(parse(ds, prefs.morning), top.length ? 'Today: ' + top.length + (top.length === 1 ? ' thing' : ' things') + ' first' : 'Good morning', top.length ? top.join('\n') : 'Nothing planned yet. Open Life In Order to plan your day.');
    }
  }
  return items.sort((a, b) => a.at - b.at).slice(0, room);
};

const sync = async (events, tasks) => {
  if (!setup()) return 'missing';
  try {
    const perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') return 'denied';
    const all = await N.getAllScheduledNotificationsAsync();
    // Alarms the user set are kept; only this list's own reminders are replaced.
    const alarms = all.filter(x => x.identifier.startsWith('alarm|')).length;
    const want = new Map(wanted(events, tasks, Math.max(0, MAX - alarms)).map(x => [x.id, x]));
    const have = new Set(all.map(x => x.identifier).filter(id => !id.startsWith('alarm|')));
    for (const id of have) if (!want.has(id)) await N.cancelScheduledNotificationAsync(id);
    const type = N.SchedulableTriggerInputTypes && N.SchedulableTriggerInputTypes.DATE ? N.SchedulableTriggerInputTypes.DATE : 'date';
    for (const it of want.values()) {
      if (have.has(it.id)) continue;
      await N.scheduleNotificationAsync({ identifier: it.id, content: { title: it.title, body: it.body, sound: prefs.sound ? 'default' : false, interruptionLevel: 'timeSensitive' }, trigger: { type, date: it.at } });
    }
    return 'ok';
  } catch (e) {
    return 'error';
  }
};

// One at a time, so two updates can never add the same reminder twice.
let last = Promise.resolve();
let lastLists = null;
export const syncAlerts = (events, tasks) => {
  lastLists = [events, tasks];
  last = last.then(() => sync(events, tasks));
  return last;
};
const resync = () => {
  if (lastLists) syncAlerts(lastLists[0], lastLists[1]);
};
onAlarms(() => resync());
