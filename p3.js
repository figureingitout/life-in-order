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
  const openNewEvent = (h, d, m) => {
    setTimeEdit({ key: 'new', kind: 'event', id: null, date: d || calSel, title: '', h: h == null ? nextHour() : h, m: m || 0, dur: 60, allDay: false, hadTime: false, isNew: true });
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
  const deleteTaskEdit = async () => {
    const te = timeEdit;
    if (!te || !te.id) return;
    setTimeEdit(null);
    await run(supabase.from('life_tasks').delete().eq('id', te.id));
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
          {te.kind === 'task' && <Btn label='Delete' color='#ff6b6b' onPress={deleteTaskEdit} />}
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

  const slotEntry = x => {
    if (x.kind === 'task') {
      const t = x.obj;
      const q = qOf(t.quadrant);
      return (
        <View key={'t' + t.id}>
          <View style={[s.pEntry, { borderLeftColor: q.color }]}>
            <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t)}>
              <Text style={[s.pText, t.done && s.pDone]}>{t.title}</Text>
              <Text style={s.pSub}>{rangeStr(t.start_time, t.duration_min)}</Text>
            </Pressable>
            <Pressable onPress={() => toggle(t)} style={s.pBox}>
              <Text style={s.pBoxText}>{t.done ? '\u2713' : ''}</Text>
            </Pressable>
          </View>
          {timeEdit && timeEdit.key === 't' + t.id && renderTimeEditor()}
        </View>
      );
    }
    const e = x.obj;
    return (
      <View key={'e' + e.id}>
        <View style={[s.pEntry, { borderLeftColor: '#7ab8ff' }]}>
          <Pressable style={{ flex: 1 }} onPress={() => openEditEvent(e)}>
            <Text style={s.pText}>{e.title}</Text>
            <Text style={s.pSub}>{'Appointment ' + rangeStr(e.start_time, e.duration_min)}</Text>
          </Pressable>
        </View>
        {timeEdit && timeEdit.key === 'e' + e.id && renderTimeEditor()}
      </View>
    );
  };

  const renderToday = () => {
    const nowD = new Date();
    const nowSlot = clamp(Math.floor((nowD.getHours() * 60 + nowD.getMinutes()) / 30) * 30, 420, 1260);
    const dayTasks = tasks.filter(t => t.due_date === today);
    const dayEvents = events.filter(e => e.event_date === today);
    const entries = dayTasks
      .filter(t => t.start_time)
      .map(t => ({ kind: 'task', start: t.start_time, obj: t }))
      .concat(dayEvents.filter(e => e.start_time).map(e => ({ kind: 'event', start: e.start_time, obj: e })));
    const inSlot = m => entries.filter(x => slotMin(x.start) === m);
    const allDayEv = dayEvents.filter(e => !e.start_time);
    const todoAll = dayTasks.filter(t => !t.start_time);
    const doNow = tasks.filter(t => !t.done && t.quadrant === 'do');
    const overdueAll = tasks.filter(t => !t.done && t.due_date && t.due_date < today);
    const overdueL = overdueAll.filter(t => t.quadrant !== 'do');
    const topToday = topFor(today);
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
    const blanks = n => Array.from({ length: Math.max(0, n) }, (_, i) => i);
    return (
      <View>
        <Text style={s.cardTitle}>{WEEKDAYS[nowD.getDay()] + ', ' + niceDate(today)}</Text>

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

        <View style={s.row}>
          <Btn label='Plan' color='#78e2c3' solid={page === 'plan'} onPress={() => setPage('plan')} />
          <Btn label='Notes and lists' color='#78e2c3' solid={page === 'notes'} onPress={() => setPage('notes')} />
        </View>

        {page === 'plan' && (
          <View>
            <View style={s.row}>
              <Btn solid color='#7ab8ff' label='Add appointment' onPress={() => openNewEvent(null, today)} />
              {overdueAll.length > 0 && <Btn label={'Move ' + overdueAll.length + ' overdue to today'} color='#ff9797' onPress={() => moveTasks(overdueAll, today)} />}
            </View>
            {timeEdit && timeEdit.key === 'new' && renderTimeEditor()}

            <View style={s.paper}>
              <View style={s.pHead}>
                <Text style={s.pHeadText}>Daily Plan</Text>
                <Text style={s.pHeadText}>{'\u2713'}</Text>
              </View>
              {allDayEv.map(e => (
                <View key={e.id} style={s.pRow}>
                  <Text style={s.pTime}>all day</Text>
                  <View style={s.pBody}>{slotEntry({ kind: 'event', obj: { ...e, start_time: '00:00' } })}</View>
                </View>
              ))}
              {SLOTS.map(m => {
                const list = inSlot(m);
                return (
                  <View key={m} style={s.pRow}>
                    <Text style={[s.pTime, m === nowSlot && s.pNow]}>{slotLabel(m)}</Text>
                    <View style={s.pBody}>
                      {list.length === 0 && <Pressable style={s.pEmpty} onPress={() => openNewEvent(Math.floor(m / 60), today, m % 60)} />}
                      {list.map(x => slotEntry(x))}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {page === 'notes' && (
          <View>
            <View style={s.paper}>
              <View style={s.pHead}>
                <Text style={s.pHeadText}>Notes</Text>
              </View>
              <View style={{ padding: 12, minHeight: 120 }}>
                {pins.length === 0 && <Text style={s.pSub}>Nothing pinned. Pin anything you want to see every day.</Text>}
                {pins.map(p => (
                  <View key={p.id} style={s.pLineIn}>
                    <Text style={[s.pText, { flex: 1 }]}>{p.body}</Text>
                    <Btn label='Clear' color='#6b6558' onPress={() => removePin(p.id)} />
                  </View>
                ))}
                {pinOpen && (
                  <View style={{ marginTop: 8 }}>
                    <Input style={s.input} placeholder='A note to keep in mind' placeholderTextColor='#8693a8' value={pinText} onChangeText={setPinText} onSubmitEditing={addPin} returnKeyType='done' autoFocus />
                    <View style={s.row}>
                      <Btn solid color='#2f6f5d' label='Pin note' onPress={addPin} />
                      <Btn label='Cancel' color='#6b6558' onPress={() => { setPinOpen(false); setPinText(''); }} />
                    </View>
                  </View>
                )}
                {!pinOpen && (
                  <View style={s.row}>
                    <Btn label='+ Pin a note' color='#8a6200' onPress={() => setPinOpen(true)} />
                  </View>
                )}
              </View>
            </View>

            <View style={s.paper}>
              <View style={s.pHead}>
                <Text style={s.pHeadText}>Goals for Today</Text>
                <Btn label={topPick ? 'Done' : 'Pick'} color='#2b2a26' onPress={() => setTopPick(v => !v)} />
              </View>
              {[0, 1, 2].map(i => {
                const t = topToday[i];
                return (
                  <View key={i} style={s.pLine}>
                    <Text style={s.pNum}>{i + 1}</Text>
                    {t ? (
                      <Pressable style={{ flex: 1 }} onPress={() => toggleTop(t)}>
                        <Text style={[s.pText, t.done && s.pDone]}>{t.title}</Text>
                      </Pressable>
                    ) : (
                      <View style={{ flex: 1 }} />
                    )}
                    {!!t && (
                      <Pressable onPress={() => toggle(t)} style={s.pBox}>
                        <Text style={s.pBoxText}>{t.done ? '\u2713' : ''}</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
              {topPick && (
                <View style={[s.editor, { margin: 10 }]}>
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
            </View>

            <View style={s.paper}>
              <View style={s.pHead}>
                <Text style={s.pHeadText}>To Do List</Text>
              </View>
              {todoAll.map(t => (
                <View key={t.id}>
                  <View style={s.pLine}>
                    <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t)}>
                      <Text style={[s.pText, t.done && s.pDone]}>{t.title}</Text>
                    </Pressable>
                    <Pressable onPress={() => toggle(t)} style={s.pBox}>
                      <Text style={s.pBoxText}>{t.done ? '\u2713' : ''}</Text>
                    </Pressable>
                  </View>
                  {timeEdit && timeEdit.key === 't' + t.id && <View style={{ paddingHorizontal: 10 }}>{renderTimeEditor()}</View>}
                </View>
              ))}
              {blanks(6 - todoAll.length).map(i => (
                <View key={'b' + i} style={s.pLine} />
              ))}
            </View>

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
        )}
      </View>
    );
  };

