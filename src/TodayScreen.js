import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import DayCard from './DayCard';
import DayRows from './DayRows';
import NotesPage from './NotesPage';
import WeekCard from './WeekCard';
import { availHours } from './Settings';
import { WEEKDAYS, addDays, fromStr, niceDate, loadOf, Q } from './util';

export default function TodayScreen({
  tasks, events, hrs, cap, today, winH, winW,
  page, setPage, viewOff, setViewOff, overdueOpen, setOverdueOpen, backRef,
  moveTasks, toggle, toggleTop, openTaskTime, openNewEvent, openEditEvent, openAiSheet,
  planRef, scrolledRef, notesProps,
  notesView, setNotesView, matrixEl,
}) {
  const [openCard, setOpenCard] = React.useState(null);
  const flipCard = k => setOpenCard(c => (c === k ? null : k));
  const day = addDays(today, viewOff);
  const onPlan = page === 'plan';
  const shown = onPlan ? day : today;
  const dayTasks = tasks.filter(t => t.due_date === day);
  const dayEvents = events.filter(e => e.event_date === day);
  const allDayEv = dayEvents.filter(e => !e.start_time);
  const todoOpen = dayTasks.filter(t => !t.start_time && !t.done);
  const todoAll = tasks.filter(t => t.due_date === today && !t.start_time);
  const doNow = tasks.filter(t => !t.done && t.quadrant === 'do');
  const overdueAll = tasks.filter(t => !t.done && t.due_date && t.due_date < today);
  const topToday = tasks.filter(t => t.top_date === today);
  const cands = tasks
    .filter(t => !t.done && (!t.top_date || t.top_date === today || t.top_date < today))
    .sort((a, b) => {
      const qa = Q.findIndex(x => x.id === a.quadrant);
      const qb = Q.findIndex(x => x.id === b.quadrant);
      if (qa !== qb) return qa - qb;
      return (a.due_date || '9999') < (b.due_date || '9999') ? -1 : 1;
    })
    .slice(0, 12);

  const dayLoad = loadOf(tasks, events, shown);
  const availH = availHours(hrs, shown, cap);
  const pct = availH > 0 ? dayLoad.hours / availH : (dayLoad.hours > 0 ? 2 : 0);
  const loadColor = pct > 1 ? '#ff9797' : pct >= 0.8 ? '#ffd180' : '#78e2c3';
  const dayOff = hrs.on && availH === 0;

  const wd = WEEKDAYS[fromStr(shown).getDay()];
  const heading = shown === today
    ? wd + ', ' + niceDate(shown)
    : (shown < today ? 'Past: ' : 'Future: ') + wd + ', ' + niceDate(shown);

  const miniRow = (t, tag, actions) => (
    <View key={t.id} style={s.task}>
      <Text style={s.body}>{t.title}</Text>
      {!!tag && <Text style={[s.small, { color: '#ff9797' }]}>{tag}</Text>}
      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        {actions.map((a, i) => (
          <Btn key={i} solid={a.solid} label={a.label} color={a.color} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );

  const eventCard = e => (
    <View key={e.id} style={s.event}>
      <Text style={s.body}>{e.title}</Text>
      <Text style={s.small}>Appointment - All day</Text>
      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        <Btn label='Edit' color='#7ab8ff' onPress={() => openEditEvent(e)} />
      </View>
    </View>
  );

  const goPage = p => {
    backRef.current = 'Today';
    setPage(p);
  };

  return (
    <View style={onPlan ? { flex: 1 } : undefined}>
      {overdueAll.length > 0 && (
        <View style={{ backgroundColor: '#ff979722', borderColor: '#ff9797', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 8 }}>
          <Pressable onPress={() => setOverdueOpen(o => !o)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[s.body, { color: '#ff9797', flex: 1 }]}>{overdueAll.length + ' not finished'}</Text>
            <Text style={[s.small, { color: '#ff9797' }]}>{overdueOpen ? 'Hide' : 'Review'}</Text>
          </Pressable>
          {overdueOpen && (
            <View style={{ marginTop: 8 }}>
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn solid color='#ffd180' label='Move all to today' onPress={() => { setOverdueOpen(false); moveTasks(overdueAll, today); }} />
              </View>
              <ScrollView style={{ maxHeight: Math.round(winH * 0.35) }} nestedScrollEnabled>
                {overdueAll.map(t => miniRow(t, 'Due ' + niceDate(t.due_date), [
                  { label: 'Today', color: '#ffd180', onPress: () => moveTasks([t], today) },
                  { label: 'Tomorrow', color: '#ffd180', onPress: () => moveTasks([t], addDays(today, 1)) },
                  { solid: true, label: 'Done', onPress: () => toggle(t) },
                ]))}
              </ScrollView>
            </View>
          )}
        </View>
      )}

      {onPlan && viewOff === 0 && (
        <View style={openCard ? undefined : { flexDirection: 'row' }}>
          <View style={openCard ? undefined : { flex: 1, marginRight: 8 }}>
            <DayCard
              tasks={tasks}
              events={events}
              today={today}
              hour={new Date().getHours()}
              onMoveTomorrow={list => moveTasks(list, addDays(today, 1))}
              onPlan={openAiSheet}
              open={openCard === 'day'}
              onToggle={() => flipCard('day')}
              compact={!openCard}
            />
          </View>
          <View style={openCard ? undefined : { flex: 1 }}>
            <WeekCard
              tasks={tasks}
              events={events}
              today={today}
              winH={winH}
              open={openCard === 'week'}
              onToggle={() => flipCard('week')}
              compact={!openCard}
            />
          </View>
        </View>
      )}

      <Text style={[s.cardTitle, { textAlign: 'center' }]}>{heading}</Text>

      <View style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.small}>
            {dayOff ? 'Day off in your available hours' : dayLoad.hours.toFixed(1) + ' of ' + (availH % 1 === 0 ? availH : availH.toFixed(1)) + ' h ' + (hrs.on ? 'available' : 'booked')}
          </Text>
          {dayLoad.over > 0 && <Text style={[s.small, { color: '#ff9797' }]}>{dayLoad.over + (dayLoad.over > 1 ? ' overlaps' : ' overlap')}</Text>}
        </View>
        <View style={[s.barTrack, { height: 6 }]}>
          <View style={{ width: Math.min(100, Math.round(pct * 100)) + '%', height: 6, borderRadius: 3, backgroundColor: loadColor }} />
        </View>
        {pct > 1 && !dayOff && (
          <Text style={[s.small, { color: '#ff9797', marginTop: 4 }]}>{'Overbooked by ' + (dayLoad.hours - availH).toFixed(1) + ' h. Move something to another day.'}</Text>
        )}
      </View>

      <View style={s.row}>
        <Btn label='Day' color='#78e2c3' solid={onPlan} onPress={() => goPage('plan')} />
        <Btn label='Notes' color='#78e2c3' solid={page === 'notes' && notesView === 'notes'} onPress={() => { setNotesView('notes'); goPage('notes'); }} />
        {onPlan && <Btn label='+ Add' color='#7ab8ff' onPress={() => openNewEvent(null, day)} />}
      </View>

      {onPlan && (
        <DayRows
          ds={day}
          boxStyle={{ flex: 1 }}
          head={allDayEv.map(e => eventCard(e))}
          foot={todoOpen.length > 0 ? (
            <View>
              <Text style={[s.small, { marginTop: 10 }]}>{'No time yet (' + todoOpen.length + ')'}</Text>
              {todoOpen.map(t => miniRow(t, '', [
                { label: 'Set time', color: '#7ab8ff', onPress: () => openTaskTime(t, false) },
                { solid: true, label: 'Done', onPress: () => toggle(t) },
              ]))}
            </View>
          ) : null}
          tasks={tasks}
          events={events}
          hrs={hrs}
          today={today}
          planRef={planRef}
          scrolledRef={scrolledRef}
          onNewEvent={openNewEvent}
          onEditTask={t => openTaskTime(t, true)}
          onEditEvent={openEditEvent}
          onToggle={toggle}
        />
      )}

      {onPlan && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, paddingRight: 84 }}>
          <Btn label='<' onPress={() => setViewOff(v => v - 1)} />
          {viewOff !== 0 ? (
            <Btn label='Back to today' color='#ffd180' onPress={() => setViewOff(0)} />
          ) : (
            <View />
          )}
          <Btn label='>' onPress={() => setViewOff(v => v + 1)} />
        </View>
      )}

      {page === 'notes' && (
        <View style={s.row}>
          <Btn label='Matrix' color='#b8c5d8' solid={notesView === 'matrix'} onPress={() => setNotesView(notesView === 'matrix' ? 'notes' : 'matrix')} />
          <Btn label='Record' color='#ff9797' solid={notesView === 'record'} onPress={() => setNotesView(notesView === 'record' ? 'notes' : 'record')} />
        </View>
      )}

      {page === 'notes' && notesView === 'notes' && (
        <NotesPage
          {...notesProps}
          winW={winW}
          today={today}
          topToday={topToday}
          cands={cands}
          todoAll={todoAll}
          doNow={doNow}
          toggle={toggle}
          toggleTop={toggleTop}
          openTaskTime={openTaskTime}
          cap={cap}
          onRecord={() => setNotesView('record')}
        />
      )}

      {page === 'notes' && notesView === 'matrix' && matrixEl}
    </View>
  );
}
