import React from 'react';
import { View, Text } from 'react-native';
import { s } from './styles';
import { Stat, BarRow } from './ui';
import { Q, dayKey, shortDate } from './util';

export default function Report({ tasks, routineLog, openCount }) {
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
  const addedWeek = tasks.filter(t => new Date(t.created_at) >= daysAgo(6)).length;
  const recent = doneT.slice().sort((a, b) => b.when - a.when).slice(0, 8);
  const undated = tasks.filter(t => t.done && !t.completed_at).length;
  const logs = routineLog.map(l => ({ ...l, when: new Date(l.completed_at) }));
  const rToday = logs.filter(l => l.when >= sod).length;
  const r7 = logs.filter(l => l.when >= daysAgo(6)).length;
  const r30 = logs.filter(l => l.when >= daysAgo(29));
  const byR = {};
  r30.forEach(l => {
    byR[l.routine_title] = (byR[l.routine_title] || 0) + 1;
  });
  const rList = Object.keys(byR).map(k => ({ k, n: byR[k] })).sort((a, b) => b.n - a.n).slice(0, 6);
  const maxR = Math.max(1, ...rList.map(x => x.n));
  return (
    <View>
      <Text style={s.muted}>What you have finished. Counts start from when tasks are checked off in this version.</Text>
      <View style={s.statRow}>
        <Stat label='Today' value={todayN} />
        <Stat label='Last 7 days' value={week} />
        <Stat label='This month' value={month} />
      </View>
      <View style={s.statRow}>
        <Stat label='Day streak' value={streak} />
        <Stat label='Avg / day (14d)' value={avg} />
        <Stat label='Open now' value={openCount} />
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Last 14 days</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110 }}>
          {series.map((x, idx) => (
            <View key={idx} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <Text style={s.barNum}>{x.count > 0 ? x.count : ''}</Text>
              <View style={{ width: 12, height: Math.max(3, Math.round((x.count / maxDay) * 80)), borderRadius: 4, backgroundColor: x.count > 0 ? '#78e2c3' : '#2a3a52' }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={s.small}>{series[0].label}</Text>
          <Text style={s.small}>{series[13].label}</Text>
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>By box (last 30 days)</Text>
        {byQ.map(x => (
          <BarRow key={x.q.id} label={x.q.action} value={x.n} max={maxQ} color={x.q.color} />
        ))}
        <Text style={[s.cardTitle, { marginTop: 8 }]}>Work vs Personal (last 30 days)</Text>
        {byA.map(x => (
          <BarRow key={x.a} label={x.a} value={x.n} max={maxA} color={x.a === 'Work' ? '#ffd180' : '#b6afff'} />
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Routine steps</Text>
        <View style={s.statRow}>
          <Stat label='Today' value={rToday} />
          <Stat label='Last 7 days' value={r7} />
          <Stat label='Last 30 days' value={r30.length} />
        </View>
        {rList.length === 0 && <Text style={[s.muted, { marginTop: 10 }]}>Check off a routine step and it will be counted here.</Text>}
        <View style={{ marginTop: 10 }}>
          {rList.map(x => (
            <BarRow key={x.k} label={x.k} value={x.n} max={maxR} color='#b6afff' />
          ))}
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>This week</Text>
        <Text style={s.body}>{'Added ' + addedWeek + ', finished ' + week + '.'}</Text>
        {undated > 0 && <Text style={[s.small, { marginTop: 6 }]}>{undated + ' older done task(s) have no completion date and are not counted above.'}</Text>}
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>Recently finished</Text>
        {recent.length === 0 && <Text style={s.muted}>Nothing finished yet. Tap Done on a task.</Text>}
        {recent.map(t => (
          <Text key={t.id} style={[s.body, { marginBottom: 6 }]}>{shortDate(t.when) + '  ' + t.title}</Text>
        ))}
      </View>
    </View>
  );
}
