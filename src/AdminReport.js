import React, { useState, useEffect } from 'react';
import { View, Text } from 'react-native';
import { s } from './styles';
import { Segmented } from './ui';
import { FEATURES } from './track';

const RANGES = [{ id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 90, label: '90 days' }];
const card = { backgroundColor: '#36393f', borderRadius: 14, padding: 14, marginTop: 12 };
// A plain day (2026-12-16) is read as that day here, not as midnight in London.
const when = iso => (iso ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso + 'T12:00:00' : iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
const nameOf = n => FEATURES[n] || n;

// Asks the server for the admin report. Returns the report, or null if this account is not an admin
// (or the report is not set up yet).
export const loadAdmin = async (supabase, days) => {
  try {
    const r = await supabase.rpc('admin_report', { p_days: days });
    if (r.error || !r.data) return null;
    return r.data;
  } catch (e) {
    return null;
  }
};

function Bars({ rows, label, value, color }) {
  const max = Math.max(1, ...rows.map(value));
  return rows.map((r, i) => (
    <View key={i} style={{ marginTop: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[s.body, { flex: 1, marginRight: 8 }]} numberOfLines={1}>{label(r)}</Text>
        <Text style={s.body}>{value(r)}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: '#2b2e33', marginTop: 4 }}>
        <View style={{ width: (value(r) / max) * 100 + '%', height: 6, borderRadius: 3, backgroundColor: color || '#78e2c3' }} />
      </View>
    </View>
  ));
}

const Head = ({ title, note }) => (
  <View>
    <Text style={[s.cardTitle, { marginBottom: 2 }]}>{title}</Text>
    {!!note && <Text style={s.small}>{note}</Text>}
  </View>
);

// For the app owner only: how the app is doing and what gets used, to plan updates from real use.
export default function AdminReport({ supabase, first }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(first && first.days === 30 ? first : null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    setBusy(true);
    loadAdmin(supabase, days).then(d => {
      if (!live) return;
      setBusy(false);
      if (d) setData(d);
    });
    return () => {
      live = false;
    };
  }, [days]);
  if (!data) return <Text style={s.muted}>{busy ? 'Loading...' : 'The admin report is not available.'}</Text>;

  const features = (data.features || []).filter(f => f.name !== 'screen_view' && f.name !== 'error');
  const used = new Set(features.map(f => f.name));
  const unused = Object.keys(FEATURES).filter(k => !used.has(k));
  const errors = data.errors || [];
  const errCount = errors.reduce((a, e) => a + (e.count || 0), 0);
  const byDay = data.active_by_day || [];
  const c = data.content || {};
  const ai = data.ai || [];
  return (
    <View>
      <Segmented items={RANGES} value={days} onChange={setDays} />
      <Text style={[s.small, { marginTop: 8 }]}>{'Last ' + days + ' days' + (busy ? ', updating...' : '') + '. Counts come from the app on each phone. Nothing anyone writes is included.'}</Text>

      <View style={card}>
        <Head title='Health' />
        <Text style={[s.body, { marginTop: 8 }]}>{errCount === 0 ? 'No errors reported.' : errCount + (errCount === 1 ? ' error' : ' errors') + ' reported.'}</Text>
        {errors.slice(0, 8).map((e, i) => (
          <View key={i} style={{ marginTop: 8, borderTopWidth: 1, borderTopColor: '#42464d', paddingTop: 8 }}>
            <Text style={[s.body, { color: '#ff9797' }]} numberOfLines={3}>{e.message}</Text>
            <Text style={s.small}>{[e.count + 'x', e.screen, e.version, 'last ' + when(e.last)].filter(Boolean).join(' \u00b7 ')}</Text>
          </View>
        ))}
        {(data.versions || []).length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Versions in use: ' + data.versions.map(v => v.version + ' (' + v.users + ')').join(', ')}</Text>}
      </View>

      <View style={card}>
        <Head title='People' note={data.users_active + ' active of ' + data.users_total + ' accounts. Bars: actions per day.'} />
        <Bars rows={byDay.slice(-14)} label={r => when(r.day)} value={r => r.events || 0} color='#7ab8ff' />
      </View>

      <View style={card}>
        <Head title='Features used' note='Most used first. Each count is one use.' />
        {features.length === 0 && <Text style={[s.muted, { marginTop: 8 }]}>Nothing counted yet.</Text>}
        <Bars rows={features.slice(0, 25)} label={f => nameOf(f.name)} value={f => f.count || 0} />
      </View>

      <View style={card}>
        <Head title='Not used' note={'Features nobody used in the last ' + days + ' days. Candidates to improve, make easier to find, or remove.'} />
        {unused.length === 0 ? <Text style={[s.muted, { marginTop: 8 }]}>Every feature was used.</Text> : unused.map(k => <Text key={k} style={[s.body, { marginTop: 6 }]}>{'\u2022 ' + FEATURES[k]}</Text>)}
      </View>

      <View style={card}>
        <Head title='Screens' note='How often each screen was opened.' />
        <Bars rows={(data.screens || []).slice(0, 15)} label={r => r.screen} value={r => r.count || 0} color='#ffd180' />
      </View>

      <View style={card}>
        <Head title='AI' note='Requests, and how many hit the free limit.' />
        {ai.length === 0 && <Text style={[s.muted, { marginTop: 8 }]}>No AI requests.</Text>}
        {ai.map((a, i) => <Text key={i} style={[s.body, { marginTop: 6 }]}>{a.feature + ': ' + a.calls + (a.limited ? ' (' + a.limited + ' limited)' : '')}</Text>)}
      </View>

      <View style={card}>
        <Head title='What people made' />
        {[['Tasks added', c.tasks_created], ['Tasks done', c.tasks_done], ['Appointments', c.appointments], ['Notes', c.notes], ['Recordings', c.recordings], ['Photos', c.photos], ['Team items', c.team_items], ['Deleted', c.deleted]].map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={s.body}>{k}</Text>
            <Text style={s.body}>{v == null ? '-' : v}</Text>
          </View>
        ))}
      </View>

      {(data.feedback || []).length > 0 && (
        <View style={card}>
          <Head title='Latest feedback' />
          {data.feedback.slice(0, 10).map((f, i) => (
            <View key={i} style={{ marginTop: 8, borderTopWidth: i ? 1 : 0, borderTopColor: '#42464d', paddingTop: i ? 8 : 0 }}>
              <Text style={s.body}>{f.message || f.text || ''}</Text>
              <Text style={s.small}>{[when(f.created_at || f.at), f.screen, f.app_version || f.version].filter(Boolean).join(' \u00b7 ')}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
