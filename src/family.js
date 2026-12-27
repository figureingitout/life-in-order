import React, { useState } from 'react';
import { View, Text, Pressable, Share, Alert } from 'react-native';
import { s } from './styles';
import { Btn, Input } from './ui';
import { SwitchRow } from './Group';
import { addDays } from './util';

// Family: people who link their Life In Order accounts. Each one chooses what the other can see,
// and each one picks how the other shows on their own Day planner (a name, a color, shown or hidden).
// Family items are read-only here. They are drawn in that person's color.

export const FAM_COLORS = ['#f2a7ff', '#ffb86b', '#7ab8ff', '#ffe06b', '#ff8a8a', '#9be38a'];
export const LEVELS = [
  { id: 'all', label: 'Everything', note: 'Tasks and appointments' },
  { id: 'events', label: 'Appointments only', note: 'Not your tasks' },
  { id: 'none', label: 'Nothing', note: 'They see nothing of yours' },
];

// people: [{ id, label, color, hidden, level }]; level is what I share with them.
export async function loadFamily(supabase, me) {
  const r = await supabase.from('life_family_shares').select('*');
  if (r.error || !r.data) return { people: [], error: r.error };
  const ids = [...new Set(r.data.map(x => (x.owner_id === me ? x.viewer_id : x.owner_id)).filter(id => id && id !== me))];
  const people = ids.map((id, i) => {
    const show = r.data.find(x => x.owner_id === id && x.viewer_id === me) || {};
    const mine = r.data.find(x => x.owner_id === me && x.viewer_id === id) || {};
    return { id, label: show.viewer_label || 'Family ' + (i + 1), color: show.viewer_color || FAM_COLORS[i % FAM_COLORS.length], hidden: !!show.viewer_hidden, level: mine.level || 'events', canSee: !!show.owner_id };
  });
  return { people, error: null };
}

// Their appointments and tasks from a week ago to two months ahead. The server only lets through
// what they chose to share.
export async function loadFamilyItems(supabase, people, today) {
  const ids = people.map(p => p.id);
  if (!ids.length) return { tasks: [], events: [] };
  const from = addDays(today, -7);
  const to = addDays(today, 62);
  const [ev, tk] = await Promise.all([
    supabase.from('life_events').select('*').in('user_id', ids).is('deleted_at', null).gte('event_date', from).lte('event_date', to).limit(1000),
    supabase.from('life_tasks').select('*').in('user_id', ids).is('deleted_at', null).gte('due_date', from).lte('due_date', to).limit(1000),
  ]);
  return { events: ev.error ? [] : ev.data, tasks: tk.error ? [] : tk.data };
}

// Planner entries for one day, tagged with who they belong to.
export function familyOn(fam, people, ds, pick) {
  const who = {};
  people.forEach(p => { if (!p.hidden && (pick === 'all' || pick === p.id)) who[p.id] = p; });
  const out = [];
  (fam.events || []).forEach(e => { if (e.event_date === ds && who[e.user_id]) out.push({ kind: 'event', obj: e, who: who[e.user_id] }); });
  (fam.tasks || []).forEach(t => { if (t.due_date === ds && !t.done && who[t.user_id]) out.push({ kind: 'task', obj: t, who: who[t.user_id] }); });
  return out;
}

// Settings > Family
export function FamilySettings({ supabase, me, people, reload }) {
  const [code, setCode] = useState(null);
  const [myName, setMyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(null);

  const invite = async () => {
    setBusy('invite');
    setMsg('');
    const r = await supabase.from('life_family_invites').insert({ owner_label: myName.trim() || null }).select('code').single();
    setBusy('');
    if (r.error) return setMsg('Could not make a code: ' + r.error.message);
    setCode(r.data.code);
  };
  const sendCode = () => Share.share({ message: 'Join me on Life In Order so we can see each other\'s plans. In the app, go to Settings > Family > Join with a code, and type: ' + code + ' (it works for 7 days).' });
  const join = async () => {
    const c = joinCode.trim().toUpperCase();
    if (c.length < 6) return setMsg('Type the code you were sent.');
    setBusy('join');
    setMsg('');
    const r = await supabase.rpc('redeem_family_invite', { p_code: c, p_my_label: joinName.trim() || null });
    setBusy('');
    if (r.error) return setMsg('That code did not work: ' + r.error.message);
    setJoinCode('');
    setMsg('Linked. You can now choose what they see.');
    reload();
  };
  const level = async (p, lv) => {
    const r = await supabase.rpc('set_family_share_level', { p_viewer: p.id, p_level: lv });
    if (r.error) return setMsg(r.error.message);
    reload();
  };
  const display = async (p, patch) => {
    const n = { ...p, ...patch };
    const r = await supabase.rpc('set_family_display', { p_owner: p.id, p_label: n.label, p_color: n.color, p_hidden: n.hidden });
    if (r.error) return setMsg(r.error.message);
    reload();
  };
  const unlink = p => Alert.alert('Unlink ' + p.label + '?', 'You will stop seeing each other\'s plans. You can link again with a new code.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Unlink',
      style: 'destructive',
      onPress: async () => {
        const a = await supabase.from('life_family_shares').delete().eq('owner_id', me).eq('viewer_id', p.id);
        const b = await supabase.from('life_family_shares').delete().eq('owner_id', p.id).eq('viewer_id', me);
        if (a.error || b.error) setMsg((a.error || b.error).message);
        setOpen(null);
        reload();
      },
    },
  ]);

  return (
    <View>
      {!!msg && <Text style={[s.small, { color: '#ffd180', marginBottom: 8 }]}>{msg}</Text>}
      {people.map(p => (
        <View key={p.id} style={[s.card, { borderLeftWidth: 4, borderLeftColor: p.color }]}>
          <Pressable onPress={() => setOpen(open === p.id ? null : p.id)} accessibilityRole='button' accessibilityState={{ expanded: open === p.id }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
            <Text style={[s.cardTitle, { flex: 1, marginBottom: 0, color: p.color }]}>{p.label}</Text>
            <Text style={s.small}>{(p.hidden ? 'Hidden' : 'On your planner') + '  ' + (open === p.id ? '\u25B4' : '\u25BE')}</Text>
          </Pressable>
          {open === p.id && (
            <View>
              <Text style={[s.small, { marginTop: 8 }]}>Their name on your planner</Text>
              <Input style={[s.input, { marginTop: 4 }]} defaultValue={p.label} maxLength={30} returnKeyType='done' onEndEditing={e => { const v = (e.nativeEvent.text || '').trim(); if (v && v !== p.label) display(p, { label: v }); }} />
              <Text style={[s.small, { marginTop: 10 }]}>Their color</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
                {FAM_COLORS.map(c => (
                  <Pressable key={c} onPress={() => display(p, { color: c })} accessibilityRole='button' accessibilityLabel={'Color ' + c} accessibilityState={{ selected: p.color === c }} style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10, marginBottom: 6, backgroundColor: c, borderWidth: 3, borderColor: p.color === c ? '#ffffff' : 'transparent' }} />
                ))}
              </View>
              <SwitchRow label='Show on my planner' value={!p.hidden} onChange={v => display(p, { hidden: !v })} />
              <Text style={[s.small, { marginTop: 10 }]}>What they can see of mine</Text>
              {LEVELS.map(l => (
                <Pressable key={l.id} onPress={() => level(p, l.id)} accessibilityRole='radio' accessibilityState={{ selected: p.level === l.id }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#78e2c3', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                    {p.level === l.id && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: '#78e2c3' }} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.body}>{l.label}</Text>
                    <Text style={s.small}>{l.note}</Text>
                  </View>
                </Pressable>
              ))}
              {!p.canSee && <Text style={[s.small, { marginTop: 6 }]}>They are not sharing anything with you right now.</Text>}
              <View style={s.row}><Btn label='Unlink' color='#ff8a8a' onPress={() => unlink(p)} /></View>
            </View>
          )}
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.cardTitle}>Invite someone</Text>
        <Text style={s.small}>They need their own Life In Order account. Send them the code, and they type it in Settings > Family.</Text>
        {code ? (
          <View>
            <Text selectable style={{ color: '#78e2c3', fontSize: 30, fontWeight: '800', letterSpacing: 4, marginVertical: 10, textAlign: 'center' }}>{code}</Text>
            <Text style={[s.small, { textAlign: 'center' }]}>Works once, for 7 days.</Text>
            <View style={s.row}><Btn solid label='Send the code' onPress={sendCode} /><Btn label='Done' onPress={() => setCode(null)} /></View>
          </View>
        ) : (
          <View>
            <Input style={[s.input, { marginTop: 8 }]} value={myName} onChangeText={setMyName} placeholder='Your name, as they will see it (optional)' placeholderTextColor='#b2b8c1' maxLength={30} returnKeyType='done' />
            <View style={s.row}><Btn solid label={busy === 'invite' ? 'Making a code...' : 'Invite'} disabled={!!busy} onPress={invite} /></View>
          </View>
        )}
      </View>

      <View style={s.card}>
        <Text style={s.cardTitle}>Join with a code</Text>
        <Input style={[s.input, { marginTop: 8 }]} value={joinCode} onChangeText={setJoinCode} placeholder='Code, like 4F7A2C9B' placeholderTextColor='#b2b8c1' autoCapitalize='characters' autoCorrect={false} maxLength={12} returnKeyType='done' />
        <Input style={[s.input, { marginTop: 8 }]} value={joinName} onChangeText={setJoinName} placeholder='Your name, as they will see it (optional)' placeholderTextColor='#b2b8c1' maxLength={30} returnKeyType='done' />
        <View style={s.row}><Btn solid label={busy === 'join' ? 'Linking...' : 'Join'} disabled={!!busy} onPress={join} /></View>
        <Text style={s.small}>To start, they see only your appointments. You can change that for each person.</Text>
      </View>
    </View>
  );
}

// Me / each person / Everyone, above the Day planner.
export function FamilyFilter({ people, pick, onPick }) {
  const shown = people.filter(p => !p.hidden);
  if (!shown.length) return null;
  const chips = [{ id: 'all', label: 'Everyone', color: '#edf1f8' }, { id: 'me', label: 'Me', color: '#78e2c3' }].concat(shown.map(p => ({ id: p.id, label: p.label, color: p.color })));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
      {chips.map(c => {
        const on = pick === c.id;
        return (
          <Pressable key={c.id} onPress={() => onPick(c.id)} accessibilityRole='button' accessibilityState={{ selected: on }} accessibilityLabel={'Show ' + c.label} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, marginRight: 6, marginBottom: 4, borderWidth: 1.5, borderColor: c.color, backgroundColor: on ? c.color + '33' : 'transparent' }}>
            <Text style={{ color: c.color, fontSize: 13, fontWeight: on ? '800' : '600' }}>{c.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
