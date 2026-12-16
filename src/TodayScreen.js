import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import DayCard from './DayCard';
import DayRows from './DayRows';
import NotesPage from './NotesPage';
import WeekCard, { weekInfo } from './WeekCard';
import SwipeRow from './SwipeRow';
import DragGrip from './DragGrip';
import PhotosHost from './PhotosHost';
import { availHours } from './Settings';
import { addDays, niceDate, toStr, loadOf, rangeStr, hhmm } from './util';

export default function TodayScreen({
  tasks, events, hrs, cap, today, winH, winW,
  page, viewOff, overdueOpen, setOverdueOpen,
  moveTasks, toggle, toggleTop, openTaskTime, openNewEvent, openEditEvent, openAiSheet,
  planRef, scrolledRef, refreshEl, notesProps,
  notesView, matrixEl, onSetStatus, quadOpen, onDeleteTask, onDeleteEvent, onSetSlot,
  onDragStart, onDragMove, onDragEnd, dragging,
}) {
  const [openCard, setOpenCard] = React.useState(null);
  const [outcomeOpen, setOutcomeOpen] = React.useState(false);
  const [hotSlot, setHotSlot] = React.useState(null);
  const slotApi = React.useRef({ rows: {}, scrollY: 0, rect: null, wrap: null, y: -1, timer: null, task: null });
  const day = addDays(today, viewOff);
  const onPlan = page === 'plan';
  const shown = onPlan ? day : today;
  const dayTasks = tasks.filter(t => t.due_date === day);
  const dayEvents = events.filter(e => e.event_date === day);
  const allDayEv = dayEvents.filter(e => !e.start_time);
  const todoOpen = dayTasks.filter(t => !t.start_time && !t.done);
  const doNow = tasks.filter(t => !t.done && t.quadrant === 'do');
  const overdueAll = tasks.filter(t => !t.done && t.due_date && t.due_date < today);

  const nowD = new Date();
  const nowMin = nowD.getHours() * 60 + nowD.getMinutes();
  const lookBack = addDays(today, -14);
  const endedEv = e => {
    if (e.event_date < today) return true;
    if (e.event_date > today || !e.start_time) return false;
    return nowMin >= Number(e.start_time.slice(0, 2)) * 60 + Number(e.start_time.slice(3, 5)) + (e.duration_min || 60);
  };
  const needOutcome = events
    .filter(e => !e.status && e.event_date >= lookBack && endedEv(e))
    .sort((a, b) => ((a.event_date + (a.start_time || '')) < (b.event_date + (b.start_time || '')) ? -1 : 1));

  const dayLoad = loadOf(tasks, events, shown);
  const availH = availHours(hrs, shown, cap);
  const pct = availH > 0 ? dayLoad.hours / availH : (dayLoad.hours > 0 ? 2 : 0);
  const loadColor = pct > 1 ? '#ff9797' : pct >= 0.8 ? '#ffd180' : '#78e2c3';
  const dayOff = hrs.on && availH === 0;

  const slotAt = (px, py) => {
    const a = slotApi.current;
    const r = a.rect;
    if (!r || px < r.x || px > r.x + r.w || py < r.y || py > r.y + r.h) return null;
    const cy = py - r.y + a.scrollY;
    const keys = Object.keys(a.rows);
    for (let i = 0; i < keys.length; i++) {
      const row = a.rows[keys[i]];
      if (cy >= row.y && cy < row.y + row.h) return Number(keys[i]);
    }
    return null;
  };
  const measureBox = () => {
    const w = slotApi.current.wrap;
    if (w && w.measureInWindow) {
      w.measureInWindow((x, y, wd, h) => { slotApi.current.rect = { x, y, w: wd, h }; });
    }
  };
  const stopTimer = () => {
    const a = slotApi.current;
    if (a.timer) clearInterval(a.timer);
    a.timer = null;
    a.y = -1;
  };
  const tick = () => {
    const a = slotApi.current;
    if (!a.rect || a.y < 0 || !planRef.current) return;
    const top = a.rect.y + 70;
    const bot = a.rect.y + a.rect.h - 90;
    let d = 0;
    if (a.y > bot) d = Math.min(36, 8 + (a.y - bot) / 3);
    else if (a.y < top) d = -Math.min(36, 8 + (top - a.y) / 3);
    if (!d) return;
    const ny = Math.max(0, a.scrollY + d);
    a.scrollY = ny;
    planRef.current.scrollTo({ y: ny, animated: false });
  };
  const dragStartW = (text, task) => {
    const a = slotApi.current;
    a.task = task || null;
    a.y = -1;
    if (a.task && onPlan) {
      measureBox();
      if (a.timer) clearInterval(a.timer);
      a.timer = setInterval(tick, 40);
    }
    if (onDragStart) onDragStart(text, task);
  };
  const dragMoveW = (x, y) => {
    const a = slotApi.current;
    if (a.task && onPlan) {
      a.y = y;
      measureBox();
      const m = slotAt(x, y);
      setHotSlot(p => (p === m ? p : m));
    }
    if (onDragMove) onDragMove(x, y);
  };
  const dropOnSlot = (task, m) => {
    if (task && onSetSlot) onSetSlot(task, day, hhmm(Math.floor(m / 60), m % 60));
  };
  const dragEndW = (x, y, t) => {
    const a = slotApi.current;
    const task = a.task;
    a.task = null;
    stopTimer();
    setHotSlot(null);
    const onTile = onDragEnd ? onDragEnd(x, y, t) : false;
    if (onTile || !task || !onPlan || x < 0) return;
    const m = slotAt(x, y);
    if (m != null) dropOnSlot(task, m);
  };

  const miniRow = (t, tag, actions) => (
    <SwipeRow key={t.id} onDelete={() => onDeleteTask && onDeleteTask(t)}>
      <View style={s.task}>
        <Text style={s.body}>{t.title}</Text>
        {!!tag && <Text style={[s.small, { color: '#ff9797' }]}>{tag}</Text>}
        <View style={[s.row, { justifyContent: 'flex-end', alignItems: 'center' }]}>
          {!!onDragStart && <DragGrip text={t.title} task={t} onDragStart={dragStartW} onDragMove={dragMoveW} onDragEnd={dragEndW} />}
          {actions.map((a, i) => (
            <Btn key={i} solid={a.solid} label={a.label} color={a.color} onPress={a.onPress} />
          ))}
        </View>
      </View>
    </SwipeRow>
  );

  const eventCard = e => (
    <SwipeRow key={e.id} onDelete={() => onDeleteEvent && onDeleteEvent(e)}>
      <View style={[s.event, e.status === 'completed' && { opacity: 0.7 }, e.status === 'missed' && { borderLeftWidth: 4, borderLeftColor: '#ff6b6b' }]}>
        <Text style={[s.body, e.status === 'completed' && s.done]}>{e.title}</Text>
        <Text style={[s.small, e.status === 'missed' && { color: '#ff9797' }]}>{'Appointment - All day' + (e.status === 'completed' ? ' - Completed' : e.status === 'missed' ? ' - Missed' : '')}</Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Btn label='Edit' color='#7ab8ff' onPress={() => openEditEvent(e)} />
        </View>
      </View>
    </SwipeRow>
  );

  // Small buttons above the hours. Only one is open at a time.
  const openChip = id => {
    setOverdueOpen(o => id === 'late' && !o);
    setOutcomeOpen(o => id === 'outcome' && !o);
    setOpenCard(c => (c === id || (id !== 'day' && id !== 'week') ? null : id));
  };
  const week = weekInfo(tasks, events, today);
  const hour = new Date().getHours();
  const dueLeft = tasks.filter(t => t.due_date === today && !t.done).length;
  const apptsToday = events.filter(e => e.event_date === today).length;
  const doneToday = tasks.filter(t => t.done && t.completed_at && toStr(new Date(t.completed_at)) === today).length;
  const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
  const chips = [
    overdueAll.length > 0 && { id: 'late', title: 'Not finished', sub: many(overdueAll.length, 'task'), color: '#ff9797', open: overdueOpen },
    needOutcome.length > 0 && { id: 'outcome', title: 'Appointments', sub: needOutcome.length + ' to confirm', color: '#ffd180', open: outcomeOpen },
    onPlan && viewOff === 0 && { id: 'day', title: hour >= 17 ? 'Evening recap' : hour < 12 ? 'Good morning' : 'Good afternoon', sub: hour >= 17 ? doneToday + ' done, ' + dueLeft + ' left' : apptsToday + ' appt, ' + many(dueLeft, 'task'), color: '#78e2c3', open: openCard === 'day' },
    onPlan && viewOff === 0 && { id: 'week', title: 'This week', sub: week.items.length + (week.startNow.length > 0 ? ' items, ' + week.startNow.length + ' to prep' : ' in 7 days'), color: week.startNow.length > 0 ? '#ffd180' : '#7ab8ff', open: openCard === 'week' },
  ].filter(Boolean);

  return (
    <View style={onPlan ? { flex: 1 } : { flexGrow: 1 }}>
      {chips.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3, marginBottom: 4 }}>
          {chips.map(c => (
            <Pressable key={c.id} onPress={() => openChip(c.id)} accessibilityRole='button' accessibilityState={{ expanded: c.open }} style={{ width: chips.length === 4 ? '50%' : 100 / chips.length + '%', paddingHorizontal: 3, paddingBottom: 4 }}>
              <View style={{ height: 48, borderRadius: 12, borderWidth: 1, borderColor: c.color, backgroundColor: c.open ? c.color + '44' : c.color + '14', justifyContent: 'center', paddingHorizontal: 9 }}>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: c.color, fontSize: 14, fontWeight: '700' }}>{c.title}</Text>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ color: '#b8c5d8', fontSize: 12, marginTop: 1 }}>{c.sub}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      {overdueAll.length > 0 && overdueOpen && (
        <View style={{ backgroundColor: '#ff979722', borderColor: '#ff9797', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 8 }}>
          {overdueOpen && (
            <View style={{ marginTop: 8 }}>
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn solid color='#ffd180' label='Move all to today' onPress={() => { setOverdueOpen(false); moveTasks(overdueAll, today); }} />
              </View>
              <ScrollView style={{ maxHeight: Math.round(winH * 0.35) }} nestedScrollEnabled scrollEnabled={!dragging}>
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

      {needOutcome.length > 0 && outcomeOpen && (
        <View style={{ backgroundColor: '#ffd18022', borderColor: '#ffd180', borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 8 }}>
          <Text style={[s.small, { color: '#ffd180' }]}>{needOutcome.length === 1 ? 'This appointment needs an outcome' : 'These appointments need an outcome'}</Text>
          {outcomeOpen && (
            <ScrollView style={{ marginTop: 8, maxHeight: Math.round(winH * 0.35) }} nestedScrollEnabled>
              {needOutcome.map(e => (
                <SwipeRow key={e.id} onDelete={() => onDeleteEvent && onDeleteEvent(e)}>
                  <View style={s.task}>
                    <Text style={s.body}>{e.title}</Text>
                    <Text style={s.small}>{niceDate(e.event_date) + ' - ' + (e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day')}</Text>
                    <View style={[s.row, { justifyContent: 'flex-end' }]}>
                      <Btn label='Edit' color='#7ab8ff' onPress={() => openEditEvent(e)} />
                      <Btn label='Missed' color='#ff6b6b' onPress={() => onSetStatus(e, 'missed')} />
                      <Btn solid label='Completed' color='#78e2c3' onPress={() => onSetStatus(e, 'completed')} />
                    </View>
                  </View>
                </SwipeRow>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {onPlan && viewOff === 0 && openCard === 'day' && (
        <DayCard
          tasks={tasks}
          events={events}
          today={today}
          hour={new Date().getHours()}
          onMoveTomorrow={list => moveTasks(list, addDays(today, 1))}
          onPlan={openAiSheet}
          open
          onToggle={() => openChip('day')}
        />
      )}
      {onPlan && viewOff === 0 && openCard === 'week' && (
        <WeekCard
          tasks={tasks}
          events={events}
          today={today}
          winH={winH}
          open
          onToggle={() => openChip('week')}
          onSchedTask={(t, when) => openTaskTime(when === 'today' ? { ...t, due_date: today } : t, false)}
          onOpenEvent={openEditEvent}
        />
      )}

      {onPlan && (
        <View style={{ marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.small}>
              {dayOff ? 'Day off in your available hours' : dayLoad.hours.toFixed(1) + ' of ' + (availH % 1 === 0 ? availH : availH.toFixed(1)) + ' h ' + (hrs.on ? 'available' : 'booked')}
            </Text>
            <View style={[s.barTrack, { height: 6, marginTop: 0, flex: 1, marginLeft: 10 }]}>
              <View style={{ width: Math.min(100, Math.round(pct * 100)) + '%', height: 6, borderRadius: 3, backgroundColor: loadColor }} />
            </View>
            {dayLoad.over > 0 && <Text style={[s.small, { color: '#ff9797', marginLeft: 10 }]}>{dayLoad.over + (dayLoad.over > 1 ? ' overlaps' : ' overlap')}</Text>}
          </View>
          {pct > 1 && !dayOff && (
            <Text style={[s.small, { color: '#ff9797', marginTop: 4 }]}>{'Overbooked by ' + (dayLoad.hours - availH).toFixed(1) + ' h. Move something to another day.'}</Text>
          )}
        </View>
      )}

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
          refreshEl={refreshEl}
          onNewEvent={openNewEvent}
          onEditTask={t => openTaskTime(t, true)}
          onEditEvent={openEditEvent}
          onToggle={toggle}
          onDeleteTask={onDeleteTask}
          onDeleteEvent={onDeleteEvent}
          onDragStart={dragStartW}
          onDragMove={dragMoveW}
          onDragEnd={dragEndW}
          dragging={dragging}
          slotApi={slotApi}
          hotSlot={hotSlot}
        />
      )}

      {page === 'notes' && notesView === 'notes' && (
        <View>
          {matrixEl}
          {!quadOpen && (
            <NotesPage
              {...notesProps}
              winW={winW}
              today={today}
              doNow={doNow}
              toggle={toggle}
              cap={cap}
              onDeleteTask={onDeleteTask}
            />
          )}
        </View>
      )}

      {page === 'notes' && notesView === 'photos' && (
        <PhotosHost
          supabase={notesProps && notesProps.supabase}
          userId={notesProps && notesProps.userId}
          geminiKey={notesProps && notesProps.geminiKey}
          onChanged={notesProps && notesProps.onChanged}
          reloadTick={notesProps && notesProps.reloadTick}
        />
      )}
    </View>
  );
}
