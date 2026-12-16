import { Q, addDays, fromStr, toStr, mins } from './util';

// Each period ends today. size is how many days one bar covers.
export const PERIODS = [
  { id: 'week', label: 'Week', days: 7, size: 1, text: 'Last 7 days' },
  { id: 'month', label: 'Month', days: 30, size: 5, text: 'Last 30 days' },
  { id: 'quarter', label: 'Quarter', days: 91, size: 7, text: 'Last 13 weeks' },
  { id: 'year', label: 'Year', days: 364, size: 28, text: 'Last 52 weeks' },
];
export const PARTS = [
  { id: 'am', label: 'Morning', from: 5, to: 12 },
  { id: 'pm', label: 'Afternoon', from: 12, to: 17 },
  { id: 'eve', label: 'Evening', from: 17, to: 22 },
  { id: 'night', label: 'Night', from: 22, to: 29 },
];
const dayOf = iso => toStr(new Date(iso));
const gap = (a, b) => Math.round((fromStr(b) - fromStr(a)) / 86400000);
const median = list => {
  if (!list.length) return null;
  const a = list.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
const pct = (n, of) => (of > 0 ? Math.round((n / of) * 100) : null);

// Everything on the Advanced screen. avail(day) gives the hours available that day.
export const advancedStats = ({ tasks, events, notes, recs, photos, corrections, period, today, avail }) => {
  const p = PERIODS.find(x => x.id === period) || PERIODS[0];
  const from = addDays(today, 1 - p.days);
  const prevFrom = addDays(from, -p.days);
  const prevTo = addDays(from, -1);
  const within = (d, a, b) => !!d && d >= a && d <= b;
  const T = tasks.map(t => ({ ...t, born: dayOf(t.created_at), end: t.done && t.completed_at ? dayOf(t.completed_at) : null }));

  const range = (a, b) => {
    const added = T.filter(t => within(t.born, a, b));
    const done = T.filter(t => within(t.end, a, b));
    const closed = added.filter(t => t.done && (!t.end || t.end <= b));
    const dated = done.filter(t => t.due_date);
    return {
      added: added.length,
      done: done.length,
      rate: pct(closed.length, added.length),
      days: median(done.map(t => Math.max(0, gap(t.born, t.end)))),
      onTime: pct(dated.filter(t => t.end <= t.due_date).length, dated.length),
      list: done,
    };
  };
  const now = range(from, today);
  const first = [...T.map(t => t.born), ...events.map(e => e.event_date)].sort()[0] || today;
  // Only compare when the app was already in use for the whole period before this one.
  const before = T.some(t => t.born <= prevFrom) ? range(prevFrom, prevTo) : null;

  const bars = [];
  for (let a = from; a <= today; a = addDays(a, p.size)) {
    const b = addDays(a, p.size - 1);
    bars.push({ a, b, added: T.filter(t => within(t.born, a, b)).length, done: T.filter(t => within(t.end, a, b)).length });
  }

  const open = T.filter(t => !t.done);
  const grid = PARTS.map(x => ({ ...x, days: [0, 0, 0, 0, 0, 0, 0] }));
  now.list.forEach(t => {
    const d = new Date(t.completed_at);
    const h = d.getHours() < 5 ? d.getHours() + 24 : d.getHours();
    grid.find(x => h >= x.from && h < x.to).days[d.getDay()]++;
  });

  const ev = events.filter(e => within(e.event_date, from, today));
  const kept = T.filter(t => within(t.born, from, today) && t.ai_quadrant && t.ai_quadrant === t.quadrant).length;
  const fixes = (corrections || []).filter(c => within(dayOf(c.created_at), from, today));
  const sameBox = fixes.filter(c => c.ai_quadrant === c.final_quadrant).length;

  const timed = T.filter(t => t.start_time && within(t.due_date, from, today)).concat(ev.filter(e => e.start_time));
  const len = x => Math.min(x.duration_min || 60, 1440 - mins(x.start_time));
  let free = 0;
  for (let d = first > from ? first : from; d <= today; d = addDays(d, 1)) free += avail(d);
  const prep = T.filter(t => within(t.due_date, from, today)).concat(ev).reduce((a, x) => a + (x.prep_min || 0), 0);

  const byClient = {};
  now.list.forEach(t => { if (t.client) byClient[t.client] = (byClient[t.client] || 0) + 1; });
  const made = list => (list || []).filter(x => within(dayOf(x.created_at), from, today));
  const myRecs = made(recs);
  return {
    period: p, from, now, before, bars, grid,
    late: open.filter(t => t.due_date && t.due_date < today).length,
    open: open.length,
    oldest: open.slice().sort((a, b) => (a.born < b.born ? -1 : a.born > b.born ? 1 : 0)).slice(0, 5).map(t => ({ task: tasks.find(x => x.id === t.id), days: gap(t.born, today) })),
    boxes: Q.map(q => ({ q, done: now.list.filter(t => t.quadrant === q.id).length, open: open.filter(t => t.quadrant === q.id).length })),
    areas: ['Work', 'Personal'].map(a => ({ a, done: now.list.filter(t => t.area === a).length, open: open.filter(t => t.area === a).length })),
    ai: { right: kept + sameBox, total: kept + fixes.length },
    appts: { total: ev.length, kept: ev.filter(e => e.status === 'completed').length, missed: ev.filter(e => e.status === 'missed').length, unmarked: ev.filter(e => !e.status && e.event_date < today).length },
    hours: { booked: timed.reduce((a, x) => a + len(x), 0) / 60, free, prep: prep / 60 },
    captured: { notes: made(notes).length, photos: made(photos).length, recs: myRecs.length, minutes: Math.round(myRecs.reduce((a, r) => a + (r.duration_sec || 0), 0) / 60) },
    clients: Object.keys(byClient).map(c => ({ c, n: byClient[c] })).sort((a, b) => b.n - a.n).slice(0, 5),
    repeating: open.filter(t => t.repeat).length,
  };
};
