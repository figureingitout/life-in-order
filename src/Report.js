import React, { useState, useEffect } from 'react';
import { Empty } from './Welcome';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Stat, BarRow, Segmented } from './ui';
import ReportAdvanced from './ReportAdvanced';
import AdminReport, { loadAdmin } from './AdminReport';
import { track } from './track';
import { Q, dayKey, shortDate } from './util';

export default function Report({ tasks, openCount, advanced }) {
  const [page, setPage] = useState('simple');
  // The Admin tab shows only for the app owner's account (the server says no to everyone else).
  const [admin, setAdmin] = useState(null);
  useEffect(() => {
    if (advanced && advanced.supabase) loadAdmin(advanced.supabase, 30).then(setAdmin);
  }, []);
  const pick = v => {
    if (v === 'advanced') track('report_advanced');
    setPage(v);
  };
  return (
    <View>
      <View style={{ marginBottom: 12 }}>
        <Segmented items={[{ id: 'simple', label: 'Simple' }, { id: 'advanced', label: 'Advanced' }].concat(admin ? [{ id: 'admin', label: 'Admin' }] : [])} value={page} onChange={pick} />
      </View>
      {page === 'simple' ? <Simple tasks={tasks} openCount={openCount} /> : page === 'admin' && admin ? <AdminReport supabase={advanced.supabase} first={admin} /> : <ReportAdvanced tasks={tasks} {...advanced} />}
    </View>
  );
}

function Simple({ tasks, openCount }) {
  const [more, setMore] = useState(false);
  const now = new Date();
  const sod = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysAgo = n => new Date(sod.getFullYear(), sod.getMonth(), sod.getDate() - n);
  const doneT = tasks.filter(t => t.done && t.completed_at).map(t => ({ ...t, when: new Date(t.completed_at) }));
  const countSince = d => doneT.filter(t => t.when >= d).length;
  const todayN = countSince(sod);
  const week = countSince(daysAgo(6));
  const month = countSince(new Date(now.getFullYear(), now.getMonth(), 1));
  const series = [];
  for (let i = 13; i >= 0; i--) {
    const start = daysAgo(i);
    const end = daysAgo(i - 1);
    series.push({ label: shortDate(start), count: doneT.filter(t => t.when >= start && t.when < end).length });
  }
  const maxDay = Math.max(1, ...series.map(x => x.count));
  const avg = (series.reduce((a, x) => a + x.count, 0) / 14).toFixed(1);
  const keys = new Set(doneT.map(t => dayKey(t.when)));
  let i = keys.has(dayKey(sod)) ? 0 : 1;
  let streak = 0;
  while (keys.has(dayKey(daysAgo(i)))) {
    streak++;
    i++;
  }
  const last30 = doneT.filter(t => t.when >= daysAgo(29));
  const byQ = Q.map(q => ({ q, n: last30.filter(t => t.quadrant === q.id).length }));
  const maxQ = Math.max(1, ...byQ.map(x => x.n));
  const byA = ['Work', 'Personal'].map(a => ({ a, n: last30.filter(t => t.area === a).length }));
  const maxA = Math.max(1, ...byA.map(x => x.n));
  const recent = doneT.slice().sort((a, b) => b.when - a.when).slice(0, 8);
  if (!tasks.length) return <Empty title='Your report' text='This page shows what you finish each day and week, and where your time goes. Add a task in the bar below and check it off to get started.' />;
  return (
    <View>
      <Text style={s.muted}>What you finished</Text>
      <View style={s.statRow}>
        <Stat label='Today' value={todayN} />
        <Stat label='Last 7 days' value={week} />
        <Stat label='This month' value={month} />
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Last 14 days</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110 }}>
          {series.map((x, idx) => (
            <View key={idx} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={s.barNum}>{x.count > 0 ? x.count : ''}</Text>
              <View style={{ width: 12, height: Math.max(3, Math.round((x.count / maxDay) * 80)), borderRadius: 4, backgroundColor: x.count > 0 ? '#78e2c3' : '#585d66' }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={s.small}>{series[0].label}</Text>
          <Text style={s.small}>{series[13].label}</Text>
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Recently finished</Text>
        {recent.length === 0 && <Text style={s.muted}>Nothing finished yet. Tap Done on a task.</Text>}
        {recent.map(t => (
          <Text key={t.id} style={[s.body, { marginBottom: 6 }]}>{shortDate(t.when) + '  ' + t.title}</Text>
        ))}
      </View>
      <Pressable onPress={() => setMore(v => !v)} accessibilityRole='button' accessibilityState={{ expanded: more }} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#78e2c3', fontSize: 16, fontWeight: '600' }}>{more ? 'Show less' : 'Show more'}</Text>
      </Pressable>
      {more && (
        <View>
          <View style={s.statRow}>
            <Stat label='Day streak' value={streak} />
            <Stat label='A day, on average' value={avg} />
            <Stat label='Still open' value={openCount} />
          </View>
          <View style={s.card}>
            <Text style={s.cardTitle}>Last 30 days</Text>
            {byQ.map(x => (
              <BarRow key={x.q.id} label={x.q.action} value={x.n} max={maxQ} color={x.q.color} />
            ))}
            {byA.map(x => (
              <BarRow key={x.a} label={x.a} value={x.n} max={maxA} color='#78e2c3' />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
