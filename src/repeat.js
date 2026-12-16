import { addDays, fromStr, toStr } from './util';

// How often something repeats. Saved as 'daily', 'weekdays', 'weekly' or 'monthly:31' (31 is the day of the month).
export const REPEATS = [
  { id: 'none', label: 'Never' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekdays', label: 'Mon-Fri' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];
export const kindOf = rule => (rule ? String(rule).split(':')[0] : 'none');
export const ruleFor = (kind, date) => (!kind || kind === 'none' ? null : kind === 'monthly' ? 'monthly:' + fromStr(date).getDate() : kind);

export const nextDate = (date, rule) => {
  const kind = kindOf(rule);
  if (kind === 'daily') return addDays(date, 1);
  if (kind === 'weekly') return addDays(date, 7);
  if (kind === 'weekdays') {
    let d = addDays(date, 1);
    while (fromStr(d).getDay() % 6 === 0) d = addDays(d, 1);
    return d;
  }
  if (kind === 'monthly') {
    const d = fromStr(date);
    const want = Number(String(rule).split(':')[1]) || d.getDate();
    const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
    return toStr(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(want, last)));
  }
  return null;
};

// The next date after today, for a task that was just finished.
export const nextAfter = (date, rule, today) => {
  let d = nextDate(date, rule);
  while (d && d <= today) d = nextDate(d, rule);
  return d;
};

const AHEAD = { daily: 14, weekdays: 14, weekly: 60, monthly: 100 };
export const COPY = ['title', 'start_time', 'duration_min', 'importance', 'prep_min', 'client', 'repeat', 'series_id'];
export const copyTo = (e, date) => {
  const row = { event_date: date };
  COPY.forEach(k => { if (e[k] != null) row[k] = e[k]; });
  return row;
};
export const lastOf = (events, id) => events.filter(e => e.series_id === id).reduce((a, b) => (!a || b.event_date > a.event_date ? b : a), null);

// Appointments that still need to be added so each repeating one is on the calendar for the coming weeks.
export const missing = (events, today) => {
  const ids = [...new Set(events.filter(e => e.repeat && e.series_id).map(e => e.series_id))];
  const out = [];
  ids.forEach(id => {
    const tail = lastOf(events, id);
    if (!tail || !tail.repeat) return;
    const end = addDays(today, AHEAD[kindOf(tail.repeat)] || 0);
    let d = nextDate(tail.event_date, tail.repeat);
    while (d && d <= end) {
      if (d >= today) out.push(copyTo(tail, d));
      d = nextDate(d, tail.repeat);
    }
  });
  return out;
};
