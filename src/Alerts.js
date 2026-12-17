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

const PREFIX = 'lio|';
const WEEK = 7 * 24 * 3600 * 1000;

// What should be scheduled right now. The id holds everything about the reminder, so any change gives a new id.
const wanted = (events, tasks) => {
  const now = Date.now();
  const items = [];
  const add = (at, title, body) => {
    const t = at.getTime();
    if (t > now && t < now + WEEK) items.push({ id: PREFIX + t + '|' + title + '|' + body, at, title, body });
  };
  (events || []).forEach(e => {
    if (!e.start_time || e.status) return;
    const start = parse(e.event_date, e.start_time);
    const end = new Date(start.getTime() + (e.duration_min || 60) * 60000);
    const lead = Math.max(15, e.prep_min || 0);
    add(new Date(start.getTime() - lead * 60000), e.title + ' is coming up', 'Starts at ' + clock(start) + (e.prep_min ? '. Time to start prepping.' : '.'));
    add(new Date(end.getTime() + 10 * 60000), 'Did you make it to ' + e.title + '?', 'Open Life In Order and mark it Completed or Missed.');
  });
  (tasks || []).forEach(t => {
    if (t.done || !t.due_date || !t.start_time) return;
    const start = parse(t.due_date, t.start_time);
    const lead = Math.max(10, t.prep_min || 0);
    add(new Date(start.getTime() - lead * 60000), t.title + ' is coming up', 'Planned for ' + clock(start) + (t.prep_min ? '. Time to get ready.' : '.'));
  });
  return items.sort((a, b) => a.at - b.at).slice(0, 60);
};

const sync = async (events, tasks) => {
  if (!setup()) return 'missing';
  try {
    let perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') perm = await N.requestPermissionsAsync();
    if (perm.status !== 'granted') return 'denied';
    const want = new Map(wanted(events, tasks).map(x => [x.id, x]));
    const have = new Set((await N.getAllScheduledNotificationsAsync()).map(x => x.identifier));
    // Alarms the user set are kept; only this list's own reminders are replaced.
    for (const id of have) if (!id.startsWith('alarm|') && !want.has(id)) await N.cancelScheduledNotificationAsync(id);
    const type = N.SchedulableTriggerInputTypes && N.SchedulableTriggerInputTypes.DATE ? N.SchedulableTriggerInputTypes.DATE : 'date';
    for (const it of want.values()) {
      if (have.has(it.id)) continue;
      await N.scheduleNotificationAsync({ identifier: it.id, content: { title: it.title, body: it.body, sound: true }, trigger: { type, date: it.at } });
    }
    return 'ok';
  } catch (e) {
    return 'error';
  }
};

// One at a time, so two updates can never add the same reminder twice.
let last = Promise.resolve();
export const syncAlerts = (events, tasks) => {
  last = last.then(() => sync(events, tasks));
  return last;
};
