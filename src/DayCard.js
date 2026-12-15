import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import { toStr, rangeStr } from './util';

export default function DayCard({ tasks, events, today, hour, onMoveTomorrow, onPlan, open: openProp, onToggle, compact }) {
  const open = !!openProp;
  const evening = hour >= 17;

  const dueToday = tasks.filter(t => t.due_date === today);
  const appts = events
    .filter(e => e.event_date === today)
    .sort((a, b) => (a.start_time || '').localeCompare(b.start_time || ''));
  const goals = tasks.filter(t => t.top_date === today);
  const doneToday = tasks.filter(
    t => t.done && t.completed_at && toStr(new Date(t.completed_at)) === today
  );
  const left = dueToday.filter(t => !t.done);
  const goalsDone = goals.filter(t => t.done).length;

  const title = evening ? 'Evening recap' : hour < 12 ? 'Good morning' : 'Good afternoon';
  const summary = evening
    ? doneToday.length + ' done, ' + left.length + ' left'
    : appts.length + ' appts, ' + goals.length + ' goals, ' + left.length + ' tasks';

  const shape = compact
    ? { height: 62, marginTop: 0, marginBottom: 6, borderRadius: 12, borderWidth: 1, borderColor: '#2a3a52', paddingVertical: 8, paddingHorizontal: 10, justifyContent: 'center' }
    : { marginTop: 0, marginBottom: 8, borderRadius: 12, borderWidth: 1, borderColor: '#2a3a52', padding: 12 };

  return (
    <View style={[s.card, shape]}>
      <Pressable onPress={onToggle}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={[s.cardTitle, compact && { fontSize: 14, marginBottom: 2 }, { flexShrink: 1, marginRight: 6 }]} numberOfLines={1}>{title}</Text>
          <Text style={[s.small, { color: '#78e2c3', fontSize: 12 }]}>{open ? 'Hide' : 'Show'}</Text>
        </View>
        <Text style={[s.small, compact && { fontSize: 12 }]} numberOfLines={compact ? 1 : undefined}>{summary}</Text>
      </Pressable>

      {open && !evening && (
        <View style={{ marginTop: 8 }}>
          <Text style={s.small}>Appointments</Text>
          {appts.length === 0 && <Text style={s.body}>None today.</Text>}
          {appts.map(e => (
            <Text key={e.id} style={s.body}>
              {(e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day') + '  ' + e.title}
            </Text>
          ))}
          <Text style={[s.small, { marginTop: 8 }]}>Goals for today</Text>
          {goals.length === 0 && <Text style={s.body}>No goals picked. Set up to 3 on Notes.</Text>}
          {goals.map(t => (
            <Text key={t.id} style={s.body}>{'- ' + t.title}</Text>
          ))}
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
            <Btn solid label='Plan my day' onPress={onPlan} />
          </View>
        </View>
      )}

      {open && evening && (
        <View style={{ marginTop: 8 }}>
          <Text style={s.small}>{'Finished (' + doneToday.length + ')'}</Text>
          {doneToday.slice(0, 6).map(t => (
            <Text key={t.id} style={s.body}>{'+ ' + t.title}</Text>
          ))}
          {goals.length > 0 && (
            <Text style={[s.small, { marginTop: 8 }]}>{'Goals: ' + goalsDone + ' of ' + goals.length + ' done'}</Text>
          )}
          {left.length > 0 && <Text style={[s.small, { marginTop: 8 }]}>{'Not finished (' + left.length + ')'}</Text>}
          {left.map(t => (
            <Text key={t.id} style={s.body}>{'- ' + t.title}</Text>
          ))}
          {left.length > 0 && (
            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn solid color='#ffd180' label='Move the rest to tomorrow' onPress={() => onMoveTomorrow(left)} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}
