import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Linking } from 'react-native';
import { s } from './styles';

// Google's free limit counts by day in Pacific time.
const pacificDay = () => {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  } catch (e) {
    const d = new Date(Date.now() - 8 * 3600000);
    return d.toISOString().slice(0, 10);
  }
};
// When midnight Pacific is on this phone's clock, like "2 AM".
const resetLocal = () => {
  try {
    const now = new Date();
    const pt = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
    const off = Math.round((now - pt) / 900000) * 15;
    if (!isFinite(off)) return null;
    const m = ((off % 1440) + 1440) % 1440;
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return (h % 12 === 0 ? 12 : h % 12) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + (h < 12 ? ' AM' : ' PM');
  } catch (e) {
    return null;
  }
};
const NAMES = {
  'ai-sort:capture': 'Sorting what you add',
  'ai-sort:team': 'Team list steps',
  'ai-sort:review': 'Reviewing your boxes',
  'ai-sort:plan': 'Planning',
  'ai-ask': 'Questions you ask',
  'process-recording': 'Recordings',
  'process-photo': 'Photos',
};
const nameOf = fn => NAMES[fn] || (fn.startsWith('ai-sort:') ? 'Sorting (' + fn.slice(8) + ')' : fn);

export default function AiUsage({ supabase }) {
  const [rows, setRows] = useState(null);
  const [state, setState] = useState('loading');
  const [open, setOpen] = useState(false);
  const load = async () => {
    const r = await supabase.from('life_ai_usage').select('fn,model,calls,limited').eq('day', pacificDay());
    if (r.error) return setState(/life_ai_usage|does not exist|schema cache|42P01/i.test(r.error.message || '') ? 'missing' : 'error');
    setRows(r.data || []);
    setState('ok');
  };
  useEffect(() => {
    load();
  }, []);
  const by = {};
  (rows || []).forEach(x => {
    const k = nameOf(x.fn || '');
    by[k] = by[k] || { calls: 0, limited: 0 };
    by[k].calls += x.calls || 0;
    by[k].limited += x.limited || 0;
  });
  const total = Object.values(by).reduce((a, x) => a + x.calls, 0);
  const limited = Object.values(by).reduce((a, x) => a + x.limited, 0);
  const at = resetLocal();
  const line = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 };
  return (
    <View>
      <Pressable onPress={() => { setOpen(v => !v); if (!open) load(); }} accessibilityRole='button' accessibilityState={{ expanded: open }} style={line}>
        <Text style={{ color: '#edf1f8', fontSize: 17 }}>AI usage today</Text>
        <Text style={{ color: limited ? '#ff9797' : open ? '#78e2c3' : '#b4bac3', fontSize: 17 }}>{state === 'ok' ? total + (total === 1 ? ' request' : ' requests') : state === 'loading' ? '...' : '\u203a'}</Text>
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 12 }}>
          {state === 'missing' && <Text style={s.small}>Usage counts need a one-time database update.</Text>}
          {state === 'error' && <Text style={s.small}>Could not load the counts right now.</Text>}
          {state === 'ok' && total === 0 && <Text style={s.small}>No AI requests yet today.</Text>}
          {Object.keys(by).sort((a, b) => by[b].calls - by[a].calls).map(k => (
            <View key={k} style={{ flexDirection: 'row', paddingVertical: 4 }}>
              <Text style={[s.body, { flex: 1 }]}>{k}</Text>
              <Text style={[s.body, by[k].limited > 0 && { color: '#ff9797' }]}>{by[k].calls + (by[k].limited ? ' (' + by[k].limited + ' hit the limit)' : '')}</Text>
            </View>
          ))}
          {limited > 0 && <Text style={[s.small, { color: '#ff9797', marginTop: 6 }]}>{'Google said "limit reached" ' + limited + (limited === 1 ? ' time' : ' times') + ' today. AI may not work until the limit resets.'}</Text>}
          <Text style={[s.small, { marginTop: 8 }]}>{"Google doesn't tell apps how much is left, so this counts what Life In Order used. Google's free limit resets at midnight Pacific time" + (at ? ', which is ' + at + ' your time.' : '.') + ' Some features are not counted yet.'}</Text>
          <Pressable onPress={() => Linking.openURL('https://aistudio.google.com/usage').catch(() => {})} accessibilityRole='link' style={{ paddingVertical: 10 }}>
            <Text style={{ color: '#78e2c3', fontSize: 15 }}>See your limits at Google AI Studio</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
