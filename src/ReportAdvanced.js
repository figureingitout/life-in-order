import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Segmented, BarRow } from './ui';
import { Group, Row } from './Group';
import TaskRow from './TaskRow';
import { availHours } from './Settings';
import { PERIODS, advancedStats } from './stats';
import { niceDate, qOf, toStr, WEEKDAYS } from './util';

const hrsText = h => (h % 1 === 0 ? h : h.toFixed(1)) + ' h';
const dayText = n => (n === 1 ? '1 day' : n + ' days');
const pctText = v => (v == null ? '-' : v + '%');

const SOFT = ['life_tasks', 'life_events', 'life_notes', 'life_recordings', 'life_photos', 'life_team_items'];
// Family members can read some of each other's tasks and appointments, so ask for your own only.
const OWN = ['life_tasks', 'life_events'];
const pull = async (supabase, table, cols) => {
  const rows = [];
  let me = null;
  if (OWN.includes(table)) {
    const ss = await supabase.auth.getSession();
    me = ss && ss.data && ss.data.session ? ss.data.session.user.id : null;
  }
  for (let i = 0; ; i += 1000) {
    let q = supabase.from(table).select(cols);
    if (me) q = q.eq('user_id', me);
    if (SOFT.includes(table)) q = q.is('deleted_at', null);
    const r = await q.order('created_at').order('id').range(i, i + 999);
    if (r.error) throw new Error(r.error.message);
    rows.push(...r.data);
    if (r.data.length < 1000) return rows;
  }
};

function Tile({ label, value, note }) {
  return (
    <View accessible accessibilityLabel={label + ', ' + value + (note ? ', ' + note : '')} style={{ width: '48.5%', backgroundColor: '#36393f', borderRadius: 14, padding: 14, marginBottom: 10 }}>
      <Text style={{ color: '#d2d6dc', fontSize: 14 }}>{label}</Text>
      <Text style={{ color: '#f5f7fb', fontSize: 28, fontWeight: '800', marginTop: 2 }}>{value}</Text>
      <Text style={{ color: '#b4bac3', fontSize: 12, minHeight: 16 }}>{note}</Text>
    </View>
  );
}

const Key = ({ color, label }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16 }}>
    <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color, marginRight: 6 }} />
    <Text style={s.small}>{label}</Text>
  </View>
);

// Added and finished side by side. Tap a pair to read its numbers.
function Trend({ bars, size }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...bars.map(b => Math.max(b.added, b.done)));
  const x = sel == null ? null : bars[sel];
  const name = b => niceDate(b.a) + (size > 1 ? ' to ' + niceDate(b.b) : '');
  const bar = (n, color) => <View style={{ flex: 1, maxWidth: 12, height: n > 0 ? Math.max(4, Math.round((n / max) * 100)) : 2, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: n > 0 ? color : '#585d66', marginHorizontal: 1 }} />;
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>Added and finished</Text>
      <View style={{ flexDirection: 'row', marginBottom: 8 }}>
        <Key color='#b4bac3' label='Added' />
        <Key color='#78e2c3' label='Finished' />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {bars.map((b, i) => (
          <Pressable key={b.a} onPress={() => setSel(sel === i ? null : i)} accessibilityRole='button' accessibilityLabel={name(b) + ', ' + b.added + ' added, ' + b.done + ' finished'} style={{ flex: 1 }}>
            <View style={{ height: 112, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 2, borderRadius: 8, backgroundColor: sel === i ? '#345249' : 'transparent' }}>
              {bar(b.added, '#b4bac3')}
              {bar(b.done, '#78e2c3')}
            </View>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={s.small}>{niceDate(bars[0].a)}</Text>
        <Text style={s.small}>Today</Text>
      </View>
      <Text style={[s.small, { marginTop: 6 }]}>{x ? name(x) + ': ' + x.added + ' added, ' + x.done + ' finished' : 'Tap a bar for its numbers.'}</Text>
    </View>
  );
}

function Busy({ grid }) {
  const max = Math.max(1, ...grid.map(g => Math.max(...g.days)));
  const shade = n => (n === 0 ? '#2c2e33' : '#78e2c3' + (n / max > 0.66 ? '66' : n / max > 0.33 ? '44' : '22'));
  const byDay = WEEKDAYS.map((d, i) => ({ d, n: grid.reduce((a, g) => a + g.days[i], 0) }));
  const top = byDay.reduce((a, b) => (b.n > a.n ? b : a));
  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>When you finish things</Text>
      <Text style={[s.small, { marginBottom: 8 }]}>{top.n > 0 ? 'Most on ' + byDay.filter(x => x.n === top.n).map(x => x.d).slice(0, 2).join(' and ') : 'Nothing finished in this time yet.'}</Text>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 76 }} />
        {WEEKDAYS.map(d => <Text key={d} style={[s.small, { flex: 1, textAlign: 'center' }]}>{d[0]}</Text>)}
      </View>
      {grid.map(g => (
        <View key={g.id} accessible accessibilityLabel={g.label + ': ' + g.days.map((n, i) => WEEKDAYS[i] + ' ' + n).join(', ')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
          <Text style={[s.small, { width: 76 }]}>{g.label}</Text>
          {g.days.map((n, i) => (
            <View key={i} style={{ flex: 1, height: 34, marginHorizontal: 1.5, borderRadius: 6, backgroundColor: shade(n), alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#f5f7fb', fontSize: 13, fontWeight: '600' }}>{n || ''}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export default function ReportAdvanced({ tasks, events, notes, hrs, cap, supabase, reloadTick, onOpenTask }) {
  const [period, setPeriod] = useState('month');
  const [more, setMore] = useState(null);
  const [err, setErr] = useState('');
  const today = toStr(new Date());

  useEffect(() => {
    let live = true;
    Promise.all([
      pull(supabase, 'life_recordings', 'id,created_at,duration_sec'),
      pull(supabase, 'life_photos', 'id,created_at'),
      pull(supabase, 'life_corrections', 'id,created_at,ai_quadrant,final_quadrant'),
    ]).then(([recs, photos, corrections]) => {
      if (!live) return;
      setErr('');
      setMore({ recs, photos, corrections });
    }).catch(() => live && setErr('Recordings, photos and AI numbers could not load. Check your connection, then pull down to refresh.'));
    return () => { live = false; };
  }, [supabase, reloadTick, tasks]);

  const r = useMemo(() => advancedStats({
    tasks, events, notes, today, period,
    recs: more && more.recs, photos: more && more.photos, corrections: more && more.corrections,
    avail: d => availHours(hrs, d, cap),
  }), [tasks, events, notes, today, period, more, hrs, cap]);

  const { now, before } = r;
  const vs = (a, b, unit) => {
    if (!before || a == null || b == null) return '';
    const d = Math.round((a - b) * 10) / 10;
    return d === 0 ? 'Same as before' : (d > 0 ? 'Up ' : 'Down ') + Math.abs(d) + (unit || '') + ' from ' + b + (unit || '');
  };
  const most = list => Math.max(1, ...list.map(x => x.done));
  const wait = v => (more ? v : err ? '-' : '...');

  return (
    <View>
      <Segmented items={PERIODS.map(p => ({ id: p.id, label: p.label }))} value={period} onChange={setPeriod} />
      <Text style={[s.small, { marginTop: 10, marginBottom: 8, marginLeft: 4 }]}>{r.period.text + (before ? ', compared with the ones before' : '')}</Text>
      {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <Tile label='Finished' value={now.done} note={vs(now.done, before && before.done)} />
        <Tile label='Added' value={now.added} note={vs(now.added, before && before.added)} />
        <Tile label='New ones finished' value={pctText(now.rate)} note={vs(now.rate, before && before.rate, '%')} />
        <Tile label='Usual time to finish' value={now.days == null ? '-' : now.days < 1 ? 'Same day' : dayText(now.days)} note={vs(now.days, before && before.days)} />
      </View>

      <Trend key={period} bars={r.bars} size={r.period.size} />
      <Busy grid={r.grid} />

      <Group title='On time'>
        <Row label='Finished by the due date' value={pctText(now.onTime)} />
        <Row label='Late right now' value={r.late} />
        <Row label='Still open' value={r.open} />
      </Group>

      {r.oldest.length > 0 && (
        <View style={{ marginTop: 14 }}>
          <Text style={[s.small, { marginLeft: 14, marginBottom: 6 }]}>Open the longest</Text>
          {r.oldest.map(x => <TaskRow key={x.task.id} title={x.task.title} line={x.days === 0 ? 'Added today' : 'Added ' + dayText(x.days) + ' ago'} color={qOf(x.task.quadrant).color} onPress={() => onOpenTask(x.task)} />)}
        </View>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>By box</Text>
        {r.boxes.map(x => <BarRow key={x.q.id} label={x.q.action} value={x.done} max={most(r.boxes)} color={x.q.color} right={x.done + ' finished, ' + x.open + ' open'} />)}
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Work and Personal</Text>
        {r.areas.map(x => <BarRow key={x.a} label={x.a} value={x.done} max={most(r.areas)} color='#78e2c3' right={x.done + ' finished, ' + x.open + ' open'} />)}
      </View>

      <Group title='Appointments'>
        <Row label='Completed' value={r.appts.kept} />
        <Row label='Missed' value={r.appts.missed} />
        {r.appts.unmarked > 0 && <Row label='Not marked yet' value={r.appts.unmarked} />}
      </Group>

      <Group title='Your time' note='Booked counts tasks with a time, and appointments.'>
        <Row label='Booked' value={hrsText(r.hours.booked)} />
        <Row label='Available' value={hrsText(r.hours.free)} />
        <Row label='Getting ready' value={hrsText(r.hours.prep)} />
      </Group>

      <Group title='Captured'>
        <Row label='Notes' value={r.captured.notes} />
        <Row label='Recordings' value={wait(r.captured.recs + (r.captured.recs > 0 ? ' (' + r.captured.minutes + ' min)' : ''))} />
        <Row label='Photos' value={wait(r.captured.photos)} />
      </Group>

      <Group title='AI sorting' note={more && r.ai.total === 0 ? 'Nothing sorted by the AI in this time yet.' : 'How often you kept the box the AI picked.'}>
        <Row label='Right box' value={wait(r.ai.total === 0 ? '-' : pctText(Math.round((r.ai.right / r.ai.total) * 100)) + ' of ' + r.ai.total)} />
      </Group>

      {(r.clients.length > 0 || r.repeating > 0) && (
        <Group title='Clients and repeats'>
          {r.clients.map(x => <Row key={x.c} label={x.c} value={x.n + ' finished'} />)}
          {r.repeating > 0 && <Row label='Repeating tasks' value={r.repeating} />}
        </Group>
      )}
    </View>
  );
}
