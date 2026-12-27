import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { niceDate, rangeStr } from './util';

// Finds things you added twice: same or nearly the same name, on the same day.
// Done on the phone, so it costs nothing and sends nothing anywhere.

export const normTitle = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|a|an|my|to)\b/g, ' ').replace(/\s+/g, ' ').trim();

// How many single-letter changes turn a into b (stops early once it is clearly different).
const edits = (a, b, max) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
};

export const sameTitle = (x, y) => {
  const a = normTitle(x);
  const b = normTitle(y);
  if (!a || !b) return false;
  if (a === b) return true;
  const short = Math.min(a.length, b.length);
  if (short >= 5 && (a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 6) return true;
  return short >= 6 && edits(a, b, short >= 12 ? 2 : 1) <= (short >= 12 ? 2 : 1);
};

const near = (s1, s2) => {
  if (!s1 || !s2) return true;
  const m = t => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);
  return Math.abs(m(s1) - m(s2)) <= 60;
};

export const pairKey = (a, b) => [a.id, b.id].sort().join('|');

// The first pair that looks the same and was not already answered with Keep both.
export function findDupe(tasks, events, keep) {
  const ok = new Set(keep || []);
  const open = tasks.filter(t => !t.done);
  for (let i = 0; i < open.length; i++) {
    for (let j = i + 1; j < open.length; j++) {
      const a = open[i];
      const b = open[j];
      if ((a.due_date || null) !== (b.due_date || null)) continue;
      if (!sameTitle(a.title, b.title) || !near(a.start_time, b.start_time)) continue;
      if (!ok.has(pairKey(a, b))) return { kind: 'task', a, b };
    }
  }
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      const a = events[i];
      const b = events[j];
      if (a.event_date !== b.event_date) continue;
      if (a.series_id && a.series_id === b.series_id) continue;
      if (!sameTitle(a.title, b.title) || !near(a.start_time, b.start_time)) continue;
      if (!ok.has(pairKey(a, b))) return { kind: 'event', a, b };
    }
  }
  return null;
}

const FILL = ['due_date', 'start_time', 'duration_min', 'importance', 'prep_min', 'client', 'area', 'quadrant', 'status'];
// Merge keeps the one with more filled in (the older one on a tie) and copies anything only the other has.
export function mergePlan(a, b) {
  const score = x => FILL.filter(k => x[k] != null && x[k] !== '').length;
  const [keep, drop] = score(a) > score(b) || (score(a) === score(b) && String(a.created_at) <= String(b.created_at)) ? [a, b] : [b, a];
  const fields = {};
  FILL.forEach(k => {
    if ((keep[k] == null || keep[k] === '') && drop[k] != null && drop[k] !== '' && k in keep) fields[k] = drop[k];
  });
  if (String(drop.title || '').length > String(keep.title || '').length) fields.title = drop.title;
  return { keep, drop, fields };
}

const when = (kind, x) => {
  const d = kind === 'task' ? x.due_date : x.event_date;
  return (d ? niceDate(d) : 'No date') + (x.start_time ? ', ' + rangeStr(x.start_time, x.duration_min || 60) : '');
};
export const dupeLabel = (kind, x) => x.title + ' (' + when(kind, x) + ')';

export function DupeCard({ pair, onMerge, onKeep, onDelete }) {
  const btn = (label, onPress, color) => (
    <Pressable onPress={onPress} accessibilityRole='button' style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 10, marginRight: 8, marginTop: 6, backgroundColor: '#1d1f22', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color, fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ backgroundColor: '#3a3a2c', borderRadius: 14, padding: 12, marginBottom: 8 }}>
      <Text style={{ color: '#ffe06b', fontSize: 13, fontWeight: '800' }}>These look the same</Text>
      <Text style={{ color: '#edf1f8', fontSize: 14, marginTop: 4 }} numberOfLines={2}>{dupeLabel(pair.kind, pair.a)}</Text>
      <Text style={{ color: '#edf1f8', fontSize: 14 }} numberOfLines={2}>{dupeLabel(pair.kind, pair.b)}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {btn('Merge', onMerge, '#78e2c3')}
        {btn('Keep both', onKeep, '#d2d6dc')}
        {btn('Delete one', onDelete, '#ff8a8a')}
      </View>
    </View>
  );
}
