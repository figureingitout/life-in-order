import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { s } from './styles';
import TaskRow from './TaskRow';
import { holdTask, holdEvent } from './HoldMenu';
import DragGrip from './DragGrip';
import { qOf, rangeStr, SLOTS, slotMin, slotText, mins } from './util';
import { dayWin, isAvail } from './Settings';
import { WORK_TINT } from './Work';

export default function DayRows({
  ds, head, foot, boxStyle, tasks, events, hrs, today, planRef, scrolledRef,
  onNewEvent, onEditTask, onEditEvent, onToggle, onDeleteTask, onDeleteEvent,
  onDragStart, onDragMove, onDragEnd, dragging, slotApi, hotSlot, refreshEl, ww,
  fam = [], mine = true,
}) {
  // Viewing only a family member's day: leave your own items out.
  if (!mine) {
    tasks = [];
    events = [];
    foot = null;
  }
  const nowD = new Date();
  const nowSlot = Math.floor((nowD.getHours() * 60 + nowD.getMinutes()) / 30) * 30;
  const w = dayWin(hrs, ds);
  // Long appointments (a work shift, for example) are a band down the side of the slots, so the
  // half hours beside them stay free for tasks.
  const LONG = 180;
  const isLong = e => (e.duration_min || 0) >= LONG;
  const seen = {};
  const bands = events
    .filter(e => e.event_date === ds && e.start_time && isLong(e))
    .filter(e => {
      const k = (e.title || '').trim().toLowerCase() + '|' + e.start_time + '|' + e.duration_min;
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    })
    .map(e => ({ e, from: slotMin(e.start_time), to: mins(e.start_time) + e.duration_min }));
  const bandAt = m => bands.find(b => m >= b.from && m < b.to);
  const entries = tasks
    .filter(t => t.due_date === ds && t.start_time)
    .map(t => ({ kind: 'task', start: t.start_time, obj: t }))
    .concat(events.filter(e => e.event_date === ds && e.start_time && !isLong(e)).map(e => ({ kind: 'event', start: e.start_time, obj: e })));
  // Family items: read-only, in that person's color, at their time.
  fam.filter(x => x.obj.start_time).forEach(x => entries.push({ kind: 'fam', start: x.obj.start_time, obj: x.obj, who: x.who, isEvent: x.kind === 'event' }));
  const famNoTime = fam.filter(x => !x.obj.start_time);
  const inSlot = m => entries.filter(x => slotMin(x.start) === m);
  const hideOn = hrs.on && hrs.hide && w && !w.off;
  const rows = hideOn ? SLOTS.filter(m => isAvail(hrs, ds, m) || inSlot(m).length > 0 || !!bandAt(m)) : SLOTS;
  const want = ds === today ? nowSlot : (w && !w.off ? Math.floor(w.start / 60) * 60 : 480);
  const hit = rows.find(m => m >= want);
  const tgt = hit == null ? rows[rows.length - 1] : hit;

  const rowEntry = x => {
    if (x.kind === 'fam') {
      const o = x.obj;
      return (
        <View key={'f' + o.id} accessible accessibilityLabel={x.who.label + ': ' + o.title + ', ' + rangeStr(o.start_time, o.duration_min || 60)} style={[s.event, { marginBottom: 6, borderLeftWidth: 4, borderLeftColor: x.who.color, backgroundColor: x.who.color + '1f' }]}>
          <Text style={s.body}>{o.title}</Text>
          <Text style={[s.small, { color: x.who.color }]}>{x.who.label + '  ' + rangeStr(o.start_time, o.duration_min || 60)}</Text>
        </View>
      );
    }
    if (x.kind === 'task') {
      const t = x.obj;
      const q = qOf(t.quadrant);
      return (
          <TaskRow key={'t' + t.id} drag={!t.done && onDragStart ? { task: t, start: onDragStart, move: onDragMove, end: onDragEnd } : null} onHold={() => holdTask(t, { onEdit: () => onEditTask(t), onToggle: () => onToggle(t), onDelete: () => onDeleteTask(t) })} title={t.title} line={rangeStr(t.start_time, t.duration_min)} color={q.color} done={t.done} onPress={() => onEditTask(t)} onToggle={() => onToggle(t)}>
            {!t.done && !!onDragStart && <DragGrip text={t.title} task={t} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} />}
          </TaskRow>
      );
    }
    const e = x.obj;
    const st = e.status;
    return (
        <Pressable key={'e' + e.id} onLongPress={() => holdEvent(e, { onEdit: () => onEditEvent(e), onDelete: () => onDeleteEvent(e) })} delayLongPress={400} onPress={() => onEditEvent(e)} style={[s.event, { marginBottom: 6 }, st === 'completed' && { opacity: 0.7 }, st === 'missed' && { borderLeftWidth: 4, borderLeftColor: '#ff8a8a' }]}>
          <Text style={[s.body, st === 'completed' && s.done]}>{e.title}</Text>
          <Text style={[s.small, st === 'missed' && { color: '#ff9797' }]}>{rangeStr(e.start_time, e.duration_min) + (st === 'completed' ? ' - Completed' : st === 'missed' ? ' - Missed' : '')}</Text>
        </Pressable>
    );
  };

  return (
    <View ref={r => { if (slotApi) slotApi.current.wrap = r; }} collapsable={false} style={boxStyle}>
      <ScrollView
        ref={planRef}
        refreshControl={refreshEl}
        style={{ flex: 1 }}
        nestedScrollEnabled
        showsVerticalScrollIndicator
        scrollEnabled={!dragging}
        scrollEventThrottle={16}
        onScroll={e => { if (slotApi) slotApi.current.scrollY = e.nativeEvent.contentOffset.y; }}
      >
        {head}
        {famNoTime.map(x => (
          <View key={'fn' + x.obj.id} accessible style={[s.event, { marginBottom: 6, borderLeftWidth: 4, borderLeftColor: x.who.color, backgroundColor: x.who.color + '1f' }]}>
            <Text style={s.body}>{x.obj.title}</Text>
            <Text style={[s.small, { color: x.who.color }]}>{x.who.label + (x.kind === 'event' ? '  All day' : '  No set time')}</Text>
          </View>
        ))}
        {rows.map(m => {
          const list = inSlot(m);
          const av = isAvail(hrs, ds, m);
          const atWork = !!ww && m + 30 > ww.start && m < ww.end;
          return (
            <View
              key={ds + '-' + m}
              style={[s.hourRow, { height: undefined, minHeight: 56 }, atWork && { backgroundColor: WORK_TINT, borderLeftWidth: 3, borderLeftColor: '#7ab8ff' }, !av && { opacity: 0.4 }, hotSlot === m && { backgroundColor: '#345249' }]}
              onLayout={ev => {
                if (slotApi) slotApi.current.rows[m] = { y: ev.nativeEvent.layout.y, h: ev.nativeEvent.layout.height };
                if (m !== tgt || scrolledRef.current || !ev.nativeEvent.layout.height) return;
                scrolledRef.current = true;
                const y = Math.max(0, ev.nativeEvent.layout.y - 60);
                setTimeout(() => { if (planRef.current) planRef.current.scrollTo({ y, animated: false }); }, 60);
              }}
            >
              <View style={{ width: 64 }}>
                <Text style={[s.hourLabel, atWork && { paddingLeft: 6 }, ds === today && m === nowSlot && { color: '#78e2c3' }]}>{slotText(m)}</Text>
                {atWork && m <= ww.start && <Text style={{ color: '#7ab8ff', fontSize: 11, fontWeight: '700', paddingLeft: 6 }}>Work</Text>}
              </View>
              {(() => {
                const b = bandAt(m);
                if (!b) return <View style={{ width: 12 }} />;
                const first = m === b.from;
                const last = m + 30 >= b.to;
                return <View style={{ width: 8, marginRight: 4, backgroundColor: '#7ab8ff', marginTop: first ? 10 : -1, marginBottom: last ? 10 : -1, borderTopLeftRadius: first ? 4 : 0, borderTopRightRadius: first ? 4 : 0, borderBottomLeftRadius: last ? 4 : 0, borderBottomRightRadius: last ? 4 : 0, opacity: b.e.status === 'completed' ? 0.5 : 1 }} />;
              })()}
              <View style={s.hourBody}>
                {bands.filter(b => b.from === m).map(b => (
                  <Pressable key={'b' + b.e.id} onLongPress={() => holdEvent(b.e, { onEdit: () => onEditEvent(b.e), onDelete: () => onDeleteEvent(b.e) })} delayLongPress={400} onPress={() => onEditEvent(b.e)} accessibilityRole='button' accessibilityLabel={b.e.title + ', ' + rangeStr(b.e.start_time, b.e.duration_min)} hitSlop={6} style={list.length === 0 ? { position: 'absolute', left: 0, top: 6, right: 56, zIndex: 1 } : { alignSelf: 'flex-start', paddingTop: 6 }}>
                    <Text style={{ color: '#7ab8ff', fontSize: 13, fontWeight: '800' }} numberOfLines={1}>{b.e.title}</Text>
                    <Text style={{ color: '#b3b9c2', fontSize: 12 }}>{rangeStr(b.e.start_time, b.e.duration_min)}</Text>
                  </Pressable>
                ))}
                {list.length === 0 && (
                  <Pressable style={s.hourEmpty} accessibilityRole='button' accessibilityLabel={'Add at ' + slotText(m)} onPress={() => onNewEvent(Math.floor(m / 60), ds, m % 60)}>
                    <Text style={s.hourPlus}>+</Text>
                  </Pressable>
                )}
                {list.map(x => rowEntry(x))}
              </View>
            </View>
          );
        })}
        {foot}
      </ScrollView>
    </View>
  );
}
