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

export async function syncAlerts(events) {
  if (!setup()) return 'missing';
  try {
    let perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') perm = await N.requestPermissionsAsync();
    if (perm.status !== 'granted') return 'denied';
    await N.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const horizon = now + 7 * 24 * 3600 * 1000;
    const items = [];
    (events || []).forEach(e => {
      if (!e.start_time || e.status) return;
      const start = parse(e.event_date, e.start_time);
      const end = new Date(start.getTime() + (e.duration_min || 60) * 60000);
      const lead = Math.max(15, e.prep_min || 0);
      const warn = new Date(start.getTime() - lead * 60000);
      if (warn.getTime() > now && warn.getTime() < horizon) {
        items.push({ at: warn, title: e.title + ' is coming up', body: 'Starts at ' + clock(start) + (e.prep_min ? '. Time to start prepping.' : '.') });
      }
      const ask = new Date(end.getTime() + 10 * 60000);
      if (ask.getTime() > now && ask.getTime() < horizon) {
        items.push({ at: ask, title: 'Did you make it to ' + e.title + '?', body: 'Open Life In Order and mark it Completed or Missed.' });
      }
    });
    items.sort((a, b) => a.at - b.at);
    const type = N.SchedulableTriggerInputTypes && N.SchedulableTriggerInputTypes.DATE ? N.SchedulableTriggerInputTypes.DATE : 'date';
    const list = items.slice(0, 60);
    for (const it of list) {
      await N.scheduleNotificationAsync({ content: { title: it.title, body: it.body, sound: true }, trigger: { type, date: it.at } });
    }
    return 'ok';
  } catch (e) {
    return 'error';
  }
}
