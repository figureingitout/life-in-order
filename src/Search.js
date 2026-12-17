import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { s } from './styles';
import { Input } from './ui';
import { niceDate, rangeStr } from './util';
import { readSearch } from './ask';

const MAX = 15;
// Characters that have a special meaning in a Supabase filter.
const safe = q => q.replace(/[%_*,()"'\\:]/g, ' ').replace(/\s+/g, ' ').trim();

export default function Search({ supabase, tasks, events, notes, onPick, initial, today }) {
  const [q, setQ] = useState(initial || '');
  const [far, setFar] = useState({ recs: [], photos: [], busy: false, err: '' });
  const turn = useRef(0);
  const term = q.trim().toLowerCase();
  const { words, day } = readSearch(term, today);
  const farWords = day ? '' : words.map(safe).filter(Boolean).join(' ');

  useEffect(() => {
    const mine = ++turn.current;
    if (farWords.length < 2) {
      setFar({ recs: [], photos: [], busy: false, err: '' });
      return undefined;
    }
    setFar(c => ({ ...c, busy: true, err: '' }));
    const timer = setTimeout(async () => {
      // Every word has to appear somewhere in the item.
      const all = (query, cols) => farWords.split(' ').reduce((x, w) => x.or(cols.map(c => c + '.ilike.*' + w + '*').join(',')), query);
      const [r, p] = await Promise.all([
        all(supabase.from('life_recordings').select('id,title,created_at').is('deleted_at', null), ['title', 'summary', 'transcript']).order('created_at', { ascending: false }).limit(MAX),
        all(supabase.from('life_photos').select('id,title,note,created_at').eq('secret', false).is('deleted_at', null), ['title', 'note', 'extracted_text', 'summary']).order('created_at', { ascending: false }).limit(MAX),
      ]);
      if (mine !== turn.current) return;
      setFar({ recs: r.data || [], photos: p.data || [], busy: false, err: r.error || p.error ? 'Recordings and photos could not be searched right now.' : '' });
    }, 350);
    return () => clearTimeout(timer);
  }, [farWords, supabase]);

  const has = (...parts) => {
    const text = parts.map(x => String(x || '').toLowerCase().replace(/['\u2019]/g, '')).join(' ');
    return words.every(w => text.includes(w));
  };
  const on = term.length >= 2;
  const when = x => niceDate(String(x).slice(0, 10));
  const groups = !on ? [] : [
    { kind: 'task', name: 'Tasks', list: tasks.filter(t => (!day || t.due_date === day) && has(t.title, t.client)).sort((a, b) => Number(a.done) - Number(b.done)), title: t => t.title, sub: t => [t.done ? 'Done' : 'Open', t.due_date && niceDate(t.due_date), t.client].filter(Boolean).join(' - ') },
    { kind: 'event', name: 'Appointments', list: events.filter(e => (!day || e.event_date === day) && has(e.title, e.client)).sort((a, b) => (a.event_date < b.event_date ? 1 : -1)), title: e => e.title, sub: e => [niceDate(e.event_date), e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day', e.client].filter(Boolean).join(' - ') },
    { kind: 'notes', name: 'Notes', list: notes.filter(n => !day && has(n.body)), title: n => String(n.body).split('\n')[0] || 'Note', sub: n => when(n.updated_at || n.created_at) },
    { kind: 'record', name: 'Recordings', list: far.recs, title: r => r.title, sub: r => when(r.created_at) },
    { kind: 'photos', name: 'Photos', list: far.photos, title: p => p.note || p.title, sub: p => when(p.created_at) },
  ].filter(g => g.list.length > 0);

  return (
    <View style={{ flexShrink: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Input autoFocus={!initial} autoCorrect={false} clearButtonMode='while-editing' returnKeyType='search' style={[s.input, { marginBottom: 8 }]} placeholder='Search everything' placeholderTextColor='#b2b8c1' value={q} onChangeText={setQ} />
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, minHeight: 260 }} keyboardShouldPersistTaps='handled' keyboardDismissMode='on-drag'>
        {!on && <Text style={s.muted}>Type at least 2 letters.</Text>}
        {on && !!day && <Text style={[s.small, { marginBottom: 10, marginLeft: 4 }]}>{'Showing ' + niceDate(day)}</Text>}
        {groups.map(g => (
          <View key={g.kind} style={{ marginBottom: 14 }}>
            <Text style={[s.small, { marginBottom: 6, marginLeft: 4 }]}>{g.name + (g.list.length > MAX ? ' (first ' + MAX + ' of ' + g.list.length + ')' : '')}</Text>
            <View style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14 }}>
              {g.list.slice(0, MAX).map((x, i) => (
                <Pressable key={x.id} onPress={() => onPick(g.kind, x)} accessibilityRole='button' style={[{ minHeight: 52, justifyContent: 'center', paddingVertical: 8 }, i > 0 && { borderTopWidth: 1, borderTopColor: '#585d66' }]}>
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
