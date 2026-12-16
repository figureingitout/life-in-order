import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { s } from './styles';
import { Input } from './ui';
import { niceDate, rangeStr } from './util';

const MAX = 15;
// Characters that have a special meaning in a Supabase filter.
const safe = q => q.replace(/[%_*,()"'\\:]/g, ' ').replace(/\s+/g, ' ').trim();

export default function Search({ supabase, tasks, events, notes, onPick }) {
  const [q, setQ] = useState('');
  const [far, setFar] = useState({ recs: [], photos: [], busy: false, err: '' });
  const turn = useRef(0);
  const term = q.trim().toLowerCase();

  useEffect(() => {
    const mine = ++turn.current;
    const t = safe(term);
    if (t.length < 2) {
      setFar({ recs: [], photos: [], busy: false, err: '' });
      return undefined;
    }
    setFar(c => ({ ...c, busy: true, err: '' }));
    const timer = setTimeout(async () => {
      const any = cols => cols.map(c => c + '.ilike.*' + t + '*').join(',');
      const [r, p] = await Promise.all([
        supabase.from('life_recordings').select('id,title,created_at').or(any(['title', 'summary', 'transcript'])).order('created_at', { ascending: false }).limit(MAX),
        supabase.from('life_photos').select('id,title,note,created_at').eq('secret', false).or(any(['title', 'note', 'extracted_text', 'summary'])).order('created_at', { ascending: false }).limit(MAX),
      ]);
      if (mine !== turn.current) return;
      setFar({ recs: r.data || [], photos: p.data || [], busy: false, err: r.error || p.error ? 'Recordings and photos could not be searched right now.' : '' });
    }, 350);
    return () => clearTimeout(timer);
  }, [term, supabase]);

  const has = (...parts) => parts.some(x => String(x || '').toLowerCase().includes(term));
  const on = term.length >= 2;
  const when = x => niceDate(String(x).slice(0, 10));
  const groups = !on ? [] : [
    { kind: 'task', name: 'Tasks', list: tasks.filter(t => has(t.title, t.client)).sort((a, b) => Number(a.done) - Number(b.done)), title: t => t.title, sub: t => [t.done ? 'Done' : 'Open', t.due_date && niceDate(t.due_date), t.client].filter(Boolean).join(' - ') },
    { kind: 'event', name: 'Appointments', list: events.filter(e => has(e.title, e.client)).sort((a, b) => (a.event_date < b.event_date ? 1 : -1)), title: e => e.title, sub: e => [niceDate(e.event_date), e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day', e.client].filter(Boolean).join(' - ') },
    { kind: 'notes', name: 'Notes', list: notes.filter(n => has(n.body)), title: n => String(n.body).split('\n')[0] || 'Note', sub: n => when(n.updated_at || n.created_at) },
    { kind: 'record', name: 'Recordings', list: far.recs, title: r => r.title, sub: r => when(r.created_at) },
    { kind: 'photos', name: 'Photos', list: far.photos, title: p => p.note || p.title, sub: p => when(p.created_at) },
  ].filter(g => g.list.length > 0);

  return (
    <View style={{ flexShrink: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Input autoFocus autoCorrect={false} clearButtonMode='while-editing' returnKeyType='search' style={[s.input, { marginBottom: 8 }]} placeholder='Search everything' placeholderTextColor='#8693a8' value={q} onChangeText={setQ} />
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, minHeight: 260 }} keyboardShouldPersistTaps='handled' keyboardDismissMode='on-drag'>
        {!on && <Text style={s.muted}>Type at least 2 letters.</Text>}
        {groups.map(g => (
          <View key={g.kind} style={{ marginBottom: 14 }}>
            <Text style={[s.small, { marginBottom: 6, marginLeft: 4 }]}>{g.name + (g.list.length > MAX ? ' (first ' + MAX + ' of ' + g.list.length + ')' : '')}</Text>
            <View style={{ backgroundColor: '#172133', borderRadius: 14, paddingHorizontal: 14 }}>
              {g.list.slice(0, MAX).map((x, i) => (
                <Pressable key={x.id} onPress={() => onPick(g.kind, x)} accessibilityRole='button' style={[{ minHeight: 52, justifyContent: 'center', paddingVertical: 8 }, i > 0 && { borderTopWidth: 1, borderTopColor: '#2a3a52' }]}>
                  <Text style={s.body} numberOfLines={1}>{g.title(x)}</Text>
                  <Text style={s.small} numberOfLines={1}>{g.sub(x)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        {far.busy && <ActivityIndicator color='#78e2c3' />}
        {!!far.err && <Text style={[s.small, { color: '#ff9797' }]}>{far.err}</Text>}
        {on && !far.busy && !far.err && groups.length === 0 && <Text style={s.muted}>Nothing found.</Text>}
      </ScrollView>
    </View>
  );
}
