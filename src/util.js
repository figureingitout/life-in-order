export const Q = [
  { id: 'do', label: 'Urgent + Important', action: 'Do now', color: '#ff9797' },
  { id: 'schedule', label: 'Not urgent + Important', action: 'Schedule', color: '#78e2c3' },
  { id: 'limit', label: 'Urgent + Not important', action: 'Delegate / limit', color: '#ffd180' },
  { id: 'drop', label: 'Not urgent + Not important', action: 'Reconsider', color: '#b6afff' },
];
export const KINDS = [
  { id: 'idea', label: 'Idea' },
  { id: 'problem', label: 'Problem' },
  { id: 'love', label: 'Love it' },
];
export const qOf = id => Q.find(q => q.id === id) || Q[1];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const pad = n => String(n).padStart(2, '0');
export const toStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const fromStr = s => {
  const p = s.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
};
export const addDays = (s, n) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};
export const niceDate = s => {
  const d = fromStr(s);
  return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate();
};
export const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
export const shortDate = d => (d.getMonth() + 1) + '/' + d.getDate();
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const hhmm = (h, m) => pad(h) + ':' + pad(m);
export const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const fmtTime = t => {
  const h = Number(t.slice(0, 2));
  const m = t.slice(3, 5);
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + (m === '00' ? '' : ':' + m) + ' ' + ap;
};
export const fmtHour = h => fmtTime(hhmm(h, 0));
export const endOf = (t, dur) => {
  const tot = Math.min(mins(t) + dur, 1439);
  return hhmm(Math.floor(tot / 60), tot % 60);
};
export const rangeStr = (t, dur) => fmtTime(t) + ' - ' + fmtTime(endOf(t, dur || 60));
export const durLabel = d => (d < 60 ? d + 'm' : d % 60 === 0 ? d / 60 + 'h' : Math.floor(d / 60) + 'h ' + (d % 60) + 'm');
export const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
export const HOURS_ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
// Lengths on the wheel. Any other length can be set by picking the end time.
export const DURS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 780, 840, 900, 960, 1080, 1200, 1440];
export const CAPS = [6, 8, 10, 12];
export const BUB = 56;
export const SNAP = 80;
export const SLOTS = [];
for (let m = 0; m <= 1410; m += 30) SLOTS.push(m);
export const slotMin = t => Math.floor(mins(t) / 30) * 30;
export const slotText = m => fmtTime(hhmm(Math.floor(m / 60), m % 60));

// A long appointment (3 hours or more, like a work shift) is counted once. Tasks inside it are
// work done during it, so they add no hours and are not overlaps. The same appointment twice counts once.
export const loadOf = (tasks, events, d) => {
  const seen = {};
  const evs = events.filter(e => {
    if (e.event_date !== d || !e.start_time) return false;
    const k = (e.title || '').trim().toLowerCase() + '|' + e.start_time + '|' + e.duration_min;
    if (seen[k]) return false;
    seen[k] = true;
    return true;
  }).map(e => ({ s: mins(e.start_time), e: mins(e.start_time) + (e.duration_min || 60), long: (e.duration_min || 0) >= 180 }));
  const frames = evs.filter(x => x.long);
  const inFrame = x => frames.some(f => f !== x && x.s >= f.s && x.e <= f.e);
  const sp = tasks
    .filter(t => t.due_date === d && t.start_time && !t.done)
    .map(t => ({ s: mins(t.start_time), e: mins(t.start_time) + (t.duration_min || 60) }))
    .concat(evs)
    .filter(x => !inFrame(x))
    .sort((a, b) => a.s - b.s);
  let tot = 0;
  let over = 0;
  let maxE = -1;
  sp.forEach(x => {
    tot += x.e - x.s;
    if (x.s < maxE) over++;
    maxE = Math.max(maxE, x.e);
  });
  return { hours: tot / 60, over };
};

// Reads a time range out of typed words, like "5am to 4pm", "from 5 to 4:30pm" or "9-11:30am".
// Gives { start: 'HH:MM', dur: minutes } or null. Used so "starts 5am, goes to 4pm" is 11 hours
// even if the AI guesses a shorter length.
export const spanFromText = text => {
  const t = String(text || '').toLowerCase().replace(/\./g, '');
  const re = /(?:^|[^\d:])(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\s*(?:-|–|to|until|till|til|through|thru|and goes to|goes to|ends at|ending at)\s*(?:about\s*|around\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?\b/;
  const m = t.match(re);
  if (!m) return null;
  let [, h1, m1, ap1, h2, m2, ap2] = m;
  h1 = +h1; h2 = +h2; m1 = +(m1 || 0); m2 = +(m2 || 0);
  if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59) return null;
  const big = h1 > 12 || h2 > 12;
  if (!ap1 && !ap2 && !big) return null; // "2 to 3 boxes" is not a time
  const to24 = (h, ap) => (ap ? (h % 12) + (ap[0] === 'p' ? 12 : 0) : h);
  let s, e;
  if (big) { s = h1 * 60 + m1; e = h2 * 60 + m2; }
  else if (ap1 && ap2) { s = to24(h1, ap1) * 60 + m1; e = to24(h2, ap2) * 60 + m2; }
  else if (ap2) {
    e = to24(h2, ap2) * 60 + m2;
    s = to24(h1, ap2) * 60 + m1;
    if (s >= e) s = to24(h1, ap2[0] === 'p' ? 'am' : 'pm') * 60 + m1;
  } else {
    s = to24(h1, ap1) * 60 + m1;
    e = to24(h2, ap1) * 60 + m2;
    if (e <= s) e = to24(h2, ap1[0] === 'p' ? 'am' : 'pm') * 60 + m2;
  }
  let dur = e - s;
  if (dur <= 0) dur += 1440;
  const pad = n => String(n).padStart(2, '0');
  return { start: pad(Math.floor(s / 60)) + ':' + pad(s % 60) + ':00', dur };
};
