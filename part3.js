  const today = toStr(new Date());
  const quad = sel ? qOf(sel) : null;
  const inQuad = qid => tasks.filter(t => t.quadrant === qid);
  const openCount = tasks.filter(t => !t.done).length;
  const showCapture = tab === 'Matrix' || tab === 'Today';
  const otherArea = a => (a === 'Work' ? 'Personal' : 'Work');
  const feedUrl = feedToken ? SUPABASE_URL + '/functions/v1/calendar-feed?t=' + feedToken : '';
  const siriUrl = SUPABASE_URL + '/functions/v1/siri-capture';
  const nextHour = () => clamp(new Date().getHours() + 1, 6, 22);

  const topFor = d => tasks.filter(t => t.top_date === d);
  const toggleTop = t => {
    if (t.top_date === today) return run(supabase.from('life_tasks').update({ top_date: null }).eq('id', t.id));
    if (topFor(today).length >= 3) return setErr('Top 3 is full. Remove one first.');
    return run(supabase.from('life_tasks').update({ top_date: today }).eq('id', t.id));
  };
  const moveTasks = async (list, d) => {
    const ids = list.map(t => t.id);
    if (!ids.length) return;
    const r = await supabase.from('life_tasks').update({ due_date: d, start_time: null, duration_min: null }).in('id', ids);
    if (r.error) return setErr(r.error.message);
    await load();
  };

  const openTaskTime = t => {
    setTimeEdit({
      key: 't' + t.id,
      kind: 'task',
      id: t.id,
      date: t.due_date || (tab === 'Calendar' ? calSel : today),
      title: t.title,
      h: t.start_time ? Number(t.start_time.slice(0, 2)) : nextHour(),
      m: t.start_time ? Number(t.start_time.slice(3, 5)) : 0,
      dur: t.duration_min || 60,
      allDay: false,
      hadTime: !!t.start_time,
      isNew: false,
    });
  };
  const openNewEvent = (h, d) => {
    setTimeEdit({ key: 'new', kind: 'event', id: null, date: d || calSel, title: '', h: h == null ? nextHour() : h, m: 0, dur: 60, allDay: false, hadTime: false, isNew: true });
  };
  const openEditEvent = e => {
    setTimeEdit({
      key: 'e' + e.id,
      kind: 'event',
      id: e.id,
      date: e.event_date,
      title: e.title,
      h: e.start_time ? Number(e.start_time.slice(0, 2)) : nextHour(),
      m: e.start_time ? Number(e.start_time.slice(3, 5)) : 0,
      dur: e.duration_min || 60,
      allDay: !e.start_time,
      hadTime: !!e.start_time,
      isNew: false,
    });
  };
  const saveTimeEdit = async () => {
    const te = timeEdit;
    if (!te) return;
    const start = te.allDay ? null : hhmm(te.h, te.m);
    let r;
    if (te.kind === 'task') {
      r = await supabase.from('life_tasks').update({ start_time: start, duration_min: start ? te.dur : null, due_date: te.date }).eq('id', te.id);
    } else {
      if (!te.title.trim()) return setErr('Give the appointment a title.');
      const row = { title: te.title.trim(), event_date: te.date, start_time: start, duration_min: te.dur };
      r = te.isNew ? await supabase.from('life_events').insert(row) : await supabase.from('life_events').update(row).eq('id', te.id);
    }
    if (r.error) return setErr(r.error.message);
    setTimeEdit(null);
    await load();
  };
  const clearTaskTime = async () => {
    const te = timeEdit;
    if (!te) return;
    setTimeEdit(null);
    await run(supabase.from('life_tasks').update({ start_time: null, duration_min: null }).eq('id', te.id));
  };
  const deleteEvent = async () => {
    const te = timeEdit;
    if (!te || !te.id) return;
    setTimeEdit(null);
    await run(supabase.from('life_events').delete().eq('id', te.id));
  };

  const renderTimeEditor = () => {
    const te = timeEdit;
    const upd = p => setTimeEdit(c => ({ ...c, ...p }));
    return (
      <View style={s.editor}>
        <Text style={s.small}>{(te.kind === 'event' ? (te.isNew ? 'New appointment' : 'Edit appointment') : 'Set time') + ' - ' + niceDate(te.date)}</Text>
        {te.kind === 'event' && (
          <Input style={[s.input, { marginTop: 8 }]} placeholder='Appointment (for example, Dentist)' placeholderTextColor='#8693a8' value={te.title} onChangeText={v => upd({ title: v })} />
        )}
        {te.kind === 'event' && (
          <View style={s.row}>
            <Btn label='Specific time' color='#b8c5d8' solid={!te.allDay} onPress={() => upd({ allDay: false })} />
            <Btn label='All day' color='#b8c5d8' solid={te.allDay} onPress={() => upd({ allDay: true })} />
          </View>
        )}
        {!te.allDay && (
          <View>
            <Text style={[s.small, { marginTop: 6, marginBottom: 6 }]}>Hour</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {HOURS_ALL.map(h => (
                <Btn key={h} label={fmtHour(h)} color='#ffd180' solid={te.h === h} onPress={() => upd({ h })} />
              ))}
            </ScrollView>
            <Text style={[s.small, { marginBottom: 6 }]}>Minute</Text>
            <View style={s.row}>
              {[0, 15, 30, 45].map(m => (
                <Btn key={m} label={':' + pad(m)} color='#ffd180' solid={te.m === m} onPress={() => upd({ m })} />
              ))}
            </View>
            <Text style={[s.small, { marginBottom: 6 }]}>Length</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {DURS.map(d => (
                <Btn key={d} label={durLabel(d)} color='#7ab8ff' solid={te.dur === d} onPress={() => upd({ dur: d })} />
              ))}
            </ScrollView>
            <Text style={[s.body, { marginTop: 4 }]}>{rangeStr(hhmm(te.h, te.m), te.dur)}</Text>
          </View>
        )}
        <View style={s.row}>
          <Btn solid label='Save' onPress={saveTimeEdit} />
          <Btn label='Cancel' color='#b8c5d8' onPress={() => setTimeEdit(null)} />
          {te.kind === 'task' && te.hadTime && <Btn label='Clear time' color='#ff6b6b' onPress={clearTaskTime} />}
          {te.kind === 'event' && !te.isNew && <Btn label='Delete' color='#ff6b6b' onPress={deleteEvent} />}
        </View>
      </View>
    );
  };

  const dateOptions = onPick => (
    <View style={s.row}>
      <Btn label='Today' color='#ffd180' onPress={() => onPick(today)} />
      <Btn label='Tomorrow' color='#ffd180' onPress={() => onPick(addDays(today, 1))} />
      <Btn label='Next week' color='#ffd180' onPress={() => onPick(addDays(today, 7))} />
      <Btn label='No date' color='#b8c5d8' onPress={() => onPick(null)} />
    </View>
  );

  const taskCard = (t, showMove) => {
    const overdue = t.due_date && t.due_date < today && !t.done;
    const q = qOf(t.quadrant);
    return (
      <View key={t.id} style={[s.task, { marginTop: 10, borderLeftWidth: t.start_time ? 4 : 0, borderLeftColor: q.color }]}>
        <Text style={s.body}>{t.title}</Text>
        <Text style={[s.small, overdue && { color: '#ff9797' }]}>{t.area + (t.start_time ? ' - ' + rangeStr(t.start_time, t.duration_min) : '') + (t.due_date ? ' - due ' + niceDate(t.due_date) + (overdue ? ' (overdue)' : '') : '') + (t.ai_quadrant ? ' - placed by AI' : '')}</Text>
        <View style={s.row}>
          <Btn solid label='Done' onPress={() => toggle(t)} />
          <Btn label='Time' color='#7ab8ff' onPress={() => openTaskTime(t)} />
          <Btn label='Date' color='#ffd180' onPress={() => setDateFor(dateFor === t.id ? null : t.id)} />
          {showMove && Q.filter(x => x.id !== t.quadrant).map(x => (
            <Btn key={x.id} label={'Move: ' + x.action} color={x.color} onPress={() => adjust(t, x.id, t.area)} />
          ))}
          {showMove && <Btn label={'Make ' + otherArea(t.area)} color='#b8c5d8' onPress={() => adjust(t, t.quadrant, otherArea(t.area))} />}
          <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
        </View>
        {dateFor === t.id && dateOptions(str => setDue(t.id, str))}
        {timeEdit && timeEdit.key === 't' + t.id && renderTimeEditor()}
      </View>
    );
  };

  const eventCard = e => (
    <View key={e.id} style={s.event}>
      <Text style={s.body}>{e.title}</Text>
      <Text style={s.small}>{'Appointment - ' + (e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day')}</Text>
      <View style={s.row}>
        <Btn label='Edit' color='#7ab8ff' onPress={() => openEditEvent(e)} />
      </View>
      {timeEdit && timeEdit.key === 'e' + e.id && renderTimeEditor()}
    </View>
  );

  const miniRow = (t, tag, actions) => (
    <View key={t.id} style={s.task}>
      <Text style={s.body}>{t.title}</Text>
      {!!tag && <Text style={[s.small, { color: '#ff9797' }]}>{tag}</Text>}
      <View style={s.row}>
        {actions.map((a, i) => (
          <Btn key={i} solid={a.solid} label={a.label} color={a.color} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );

  const renderToday = () => {
    const nowH = new Date().getHours();
    const dayTasks = tasks.filter(t => t.due_date === today);
    const dayOpen = dayTasks.filter(t => !t.done);
    const dayDone = dayTasks.filter(t => t.done);
    const dayEvents = events.filter(e => e.event_date === today);
    const unsched = dayOpen.filter(t => !t.start_time);
    const allDayEv = dayEvents.filter(e => !e.start_time);
    const items = dayOpen
      .filter(t => t.start_time)
      .map(t => ({ kind: 'task', start: t.start_time, obj: t }))
      .concat(dayEvents.filter(e => e.start_time).map(e => ({ kind: 'event', start: e.start_time, obj: e })))
      .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    const hourOf = x => clamp(Number(x.start.slice(0, 2)), 6, 22);
    const inHour = h => items.filter(x => hourOf(x) === h);
    const defStart = clamp(nowH - 1, 6, 21);
    const startH = showEarly ? 6 : defStart;
    const hours = HOURS.filter(h => h >= startH);
    const hiddenEarly = items.filter(x => hourOf(x) < defStart).length;
    const doNow = tasks.filter(t => !t.done && t.quadrant === 'do');
    const overdueAll = tasks.filter(t => !t.done && t.due_date && t.due_date < today);
    const overdueL = overdueAll.filter(t => t.quadrant !== 'do');
    const topToday = topFor(today);
    const topLeft = topToday.filter(t => !t.done).length;
    const cands = tasks
      .filter(t => !t.done && (!t.top_date || t.top_date === today || t.top_date < today))
      .sort((a, b) => {
        const qa = Q.findIndex(x => x.id === a.quadrant);
        const qb = Q.findIndex(x => x.id === b.quadrant);
        if (qa !== qb) return qa - qb;
        return (a.due_date || '9999') < (b.due_date || '9999') ? -1 : 1;
      })
      .slice(0, 12);
    const dayLoad = loadOf(tasks, events, today);
    const pct = cap > 0 ? dayLoad.hours / cap : 0;
    const loadColor = pct > 1 ? '#ff9797' : pct >= 0.8 ? '#ffd180' : '#78e2c3';
    return (
      <View>
        <Text style={s.cardTitle}>{WEEKDAYS[new Date().getDay()] + ', ' + niceDate(today)}</Text>

        <View style={{ marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={s.small}>{dayLoad.hours.toFixed(1) + ' of ' + cap + ' h booked'}</Text>
            {dayLoad.over > 0 && <Text style={[s.small, { color: '#ff9797' }]}>{dayLoad.over + (dayLoad.over > 1 ? ' overlaps' : ' overlap')}</Text>}
          </View>
          <View style={s.barTrack}>
            <View style={{ width: Math.min(100, Math.round(pct * 100)) + '%', height: 10, borderRadius: 5, backgroundColor: loadColor }} />
          </View>
          {pct > 1 && <Text style={[s.small, { color: '#ff9797', marginTop: 4 }]}>{'Overbooked by ' + (dayLoad.hours - cap).toFixed(1) + ' h. Move something to tomorrow.'}</Text>}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Keep in mind</Text>
          {pins.length === 0 && <Text style={s.muted}>Nothing pinned. Pin a reminder you want to see every day.</Text>}
          {pins.map(p => (
            <View key={p.id} style={s.mini}>
              <Text style={[s.body, { flex: 1, paddingRight: 8 }]}>{p.body}</Text>
              <Btn label='Clear' color='#b8c5d8' onPress={() => removePin(p.id)} />
            </View>
          ))}
          {pinOpen && (
            <View style={{ marginTop: 8 }}>
              <Input style={s.input} placeholder='A note to keep in mind' placeholderTextColor='#8693a8' value={pinText} onChangeText={setPinText} onSubmitEditing={addPin} returnKeyType='done' autoFocus />
              <View style={s.row}>
                <Btn solid label='Pin note' onPress={addPin} />
                <Btn label='Cancel' color='#b8c5d8' onPress={() => { setPinOpen(false); setPinText(''); }} />
              </View>
            </View>
          )}
          {!pinOpen && (
            <View style={s.row}>
              <Btn label='+ Pin a note' color='#ffd180' onPress={() => setPinOpen(true)} />
            </View>
          )}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Top 3 today</Text>
          {topToday.length === 0 && <Text style={s.muted}>Pick the three things that make today a win.</Text>}
          {topToday.map((t, i) => (
            <View key={t.id} style={s.mini}>
              <Text style={[s.body, { flex: 1, paddingRight: 8 }, t.done && s.done]}>{(i + 1) + '. ' + t.title}</Text>
              {!t.done && <Btn solid label='Done' onPress={() => toggle(t)} />}
            </View>
          ))}
          {topToday.length > 0 && topLeft === 0 && <Text style={[s.small, { color: '#78e2c3' }]}>All of today's top picks are done.</Text>}
          {topPick && (
            <View style={s.editor}>
              <Text style={s.small}>{'Tap to pick (' + topToday.length + ' of 3)'}</Text>
              {cands.map(t => {
                const on = t.top_date === today;
                const q = qOf(t.quadrant);
                return (
                  <View key={t.id} style={s.mini}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={s.body}>{t.title}</Text>
                      <Text style={[s.small, { color: q.color }]}>{q.action + (t.due_date ? ' - due ' + niceDate(t.due_date) : '')}</Text>
                    </View>
                    <Btn solid={on} label={on ? 'Picked' : 'Pick'} color='#ffd180' onPress={() => toggleTop(t)} />
                  </View>
                );
              })}
              {cands.length === 0 && <Text style={s.muted}>No open tasks to pick from.</Text>}
            </View>
          )}
          <View style={s.row}>
            <Btn label={topPick ? 'Done picking' : topToday.length ? 'Change picks' : 'Pick Top 3'} color='#ffd180' onPress={() => setTopPick(v => !v)} />
          </View>
        </View>

        <View style={s.row}>
          <Btn solid color='#7ab8ff' label='Add appointment' onPress={() => openNewEvent(null, today)} />
          {overdueAll.length > 0 && <Btn label={'Move ' + overdueAll.length + ' overdue to today'} color='#ff9797' onPress={() => moveTasks(overdueAll, today)} />}
          {defStart > 6 && (
            <Btn label={showEarly ? 'Hide earlier hours' : 'Show earlier hours' + (hiddenEarly > 0 ? ' (' + hiddenEarly + ')' : '')} color='#b8c5d8' onPress={() => setShowEarly(v => !v)} />
          )}
        </View>
        {timeEdit && timeEdit.key === 'new' && renderTimeEditor()}

        {(unsched.length > 0 || allDayEv.length > 0) && (
          <View>
            <Text style={[s.small, { marginTop: 8 }]}>Today, no time yet</Text>
            {allDayEv.map(e => eventCard(e))}
            {unsched.map(t => taskCard(t, false))}
          </View>
        )}

        <View style={{ marginTop: 10 }}>
          {hours.map(h => {
            const list = inHour(h);
            return (
              <View key={h} style={s.hourRow}>
                <Text style={[s.hourLabel, h === nowH && { color: '#ffd180', fontWeight: '800' }]}>{fmtHour(h)}</Text>
                <View style={s.hourBody}>
                  {list.length === 0 && (
                    <Pressable style={s.hourEmpty} onPress={() => openNewEvent(h, today)}>
                      <Text style={s.hourPlus}>+</Text>
                    </Pressable>
                  )}
                  {list.map(x => (x.kind === 'task' ? taskCard(x.obj, false) : eventCard(x.obj)))}
                </View>
              </View>
            );
          })}
        </View>

        {dayDone.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Done today (' + dayDone.length + ')'}</Text>}
        {dayDone.map(t => (
          <View key={t.id} style={[s.task, { marginTop: 8, opacity: 0.75 }]}>
            <Text style={[s.body, s.done]}>{t.title}</Text>
            <View style={s.row}>
              <Btn label='Reopen' color='#b8c5d8' onPress={() => toggle(t)} />
            </View>
          </View>
        ))}

        {(doNow.length > 0 || overdueL.length > 0) && (
          <View style={s.card}>
            <Text style={s.cardTitle}>On your radar</Text>
            {doNow.length > 0 && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{'Do now (' + doNow.length + ')'}</Text>}
            {doNow.slice(0, 5).map(t => miniRow(t, t.due_date && t.due_date < today ? 'Overdue - due ' + niceDate(t.due_date) : '', [{ solid: true, label: 'Done', onPress: () => toggle(t) }]))}
            {doNow.length > 5 && <Text style={s.small}>{'+' + (doNow.length - 5) + ' more in the Matrix'}</Text>}
            {overdueL.length > 0 && <Text style={[s.small, { color: '#ff9797', marginVertical: 6 }]}>{'Overdue (' + overdueL.length + ')'}</Text>}
            {overdueL.slice(0, 5).map(t => miniRow(t, 'Due ' + niceDate(t.due_date), [{ solid: true, label: 'Done', onPress: () => toggle(t) }, { label: 'Today', color: '#ffd180', onPress: () => moveTasks([t], today) }, { label: 'Tomorrow', color: '#ffd180', onPress: () => moveTasks([t], addDays(today, 1)) }]))}
            {overdueL.length > 5 && <Text style={s.small}>{'+' + (overdueL.length - 5) + ' more in Calendar'}</Text>}
          </View>
        )}

        <View style={s.card}>
          <Text style={s.cardTitle}>Daily capacity</Text>
          <Text style={s.small}>How many hours of scheduled time is a full day for you.</Text>
          <View style={s.row}>
            {CAPS.map(v => (
              <Btn key={v} label={v + ' h'} color='#78e2c3' solid={cap === v} onPress={() => saveCap(v)} />
            ))}
          </View>
        </View>
      </View>
    );
  };

