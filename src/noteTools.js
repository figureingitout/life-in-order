import { markerOf } from './listTools';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_MS = 86400000;

export const stampOf = p => new Date(p.updated_at || p.created_at);
export const textOf = p => (p.drawing && p.body === 'Drawing' ? '' : p.body || '');
export const stripMark = l => {
  const m = markerOf(l);
  return (m ? l.slice(m.len) : l).trim();
};
export const linesOf = b => String(b || '').split('\n').map(stripMark).filter(Boolean);

// The first line is the title. Everything after it is the note.
export const splitNote = text => {
  const i = text.indexOf('\n');
  return i < 0 ? { title: text, body: '' } : { title: text.slice(0, i), body: text.slice(i + 1) };
};
export const joinNote = (title, body) => (body ? title + '\n' + body : title);

// The selected words, or the line the cursor is on.
export const pickedLines = (text, r) => {
  if (!text) return [];
  const a = Math.min(r.start, r.end);
  const b = Math.max(r.start, r.end);
  if (b > a) return text.slice(a, b).split('\n').map(stripMark).filter(Boolean);
  const from = a === 0 ? 0 : text.lastIndexOf('\n', a - 1) + 1;
  const nl = text.indexOf('\n', a);
  return [stripMark(text.slice(from, nl < 0 ? text.length : nl))].filter(Boolean);
};

const timeText = d => {
  const h = d.getHours();
  const m = d.getMinutes();
  return (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' + m : m) + (h < 12 ? ' AM' : ' PM');
};
const daysAgo = (d, now) => Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / DAY_MS);

export const rowDate = (d, now) => {
  const n = daysAgo(d, now);
  if (n <= 0) return timeText(d);
  if (n === 1) return 'Yesterday';
  if (n < 7) return DAYS[d.getDay()];
  return d.getMonth() + 1 + '/' + d.getDate() + '/' + String(d.getFullYear()).slice(2);
};
export const fullDate = d => MONS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() + ' at ' + timeText(d);

const groupName = (d, now) => {
  const n = daysAgo(d, now);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n <= 7) return 'Previous 7 days';
  if (n <= 30) return 'Previous 30 days';
  return d.getFullYear() === now.getFullYear() ? MONS[d.getMonth()] : String(d.getFullYear());
};

// Pinned notes first, then newest to oldest under a heading for when they were last changed.
export const groupNotes = (list, pinned, now) => {
  const sorted = list.slice().sort((a, b) => stampOf(b) - stampOf(a));
  const groups = [];
  const top = sorted.filter(p => pinned.includes(p.id));
  if (top.length) groups.push({ label: 'Pinned', items: top });
  sorted.filter(p => !pinned.includes(p.id)).forEach(p => {
    const label = groupName(stampOf(p), now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(p);
    else groups.push({ label, items: [p] });
  });
  return groups;
};
