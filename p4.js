  const renderMatrix = () => (
    <View style={s.grid}>
      {Q.map(q => {
        const open = inQuad(q.id).filter(t => !t.done);
        return (
          <Pressable key={q.id} onPress={() => setSel(q.id)} style={[s.tile, { borderTopColor: q.color }]}>
            <Text style={[s.tileAction, { color: q.color }]}>{q.action}</Text>
            <Text style={s.tileLabel}>{q.label}</Text>
            <Text style={s.tileCount}>{open.length}</Text>
            {open.slice(0, 3).map(t => (
              <Text key={t.id} style={s.tileTask} numberOfLines={1}>{'- ' + t.title}</Text>
            ))}
            {open.length > 3 && <Text style={s.tileTask}>{'+' + (open.length - 3) + ' more'}</Text>}
          </Pressable>
        );
      })}
    </View>
  );

  const renderQuadrant = () => {
    const list = inQuad(quad.id);
    const openL = list.filter(t => !t.done);
    const doneL = list.filter(t => t.done);
    return (
      <View>
        <Text style={[s.qTitle, { color: quad.color }]}>{quad.action}</Text>
        <Text style={s.muted}>{quad.label}</Text>
        {doneL.length > 0 && <Text style={[s.small, { marginTop: 14 }]}>{'Completed (' + doneL.length + ')'}</Text>}
        {doneL.map(t => (
          <View key={t.id} style={[s.task, { marginTop: 8, opacity: 0.75 }]}>
            <Text style={[s.body, s.done]}>{t.title}</Text>
            <Text style={s.small}>{t.area + (t.completed_at ? ' - done ' + shortDate(new Date(t.completed_at)) : '')}</Text>
            <View style={s.row}>
              <Btn label='Reopen' color='#b8c5d8' onPress={() => toggle(t)} />
              <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
            </View>
          </View>
        ))}
        {openL.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>{doneL.length > 0 ? 'All done here.' : 'Nothing here yet.'}</Text>}
        {openL.map(t => taskCard(t, true))}
        <View style={s.card}>
          <Input style={s.input} placeholder={'Add to ' + quad.action} placeholderTextColor='#8693a8' value={text} onChangeText={setText} onSubmitEditing={() => add(quad.id)} />
          <View style={s.row}>
            {['Personal', 'Work'].map(a => (
              <Btn key={a} label={a} color='#b8c5d8' solid={area === a} onPress={() => setArea(a)} />
            ))}
            <Btn label='Add' solid color={quad.color} onPress={() => add(quad.id)} />
          </View>
        </View>
        <Pressable onPress={() => setSel(null)} style={s.backBtn}>
          <Text style={s.backText}>{'< Back to matrix'}</Text>
        </Pressable>
      </View>
    );
  };

  const renderCalendar = () => {
    const first = new Date(calM.y, calM.m, 1);
    const lead = first.getDay();
    const dim = new Date(calM.y, calM.m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= dim; d++) cells.push(toStr(new Date(calM.y, calM.m, d)));
    while (cells.length % 7 !== 0) cells.push(null);
    const openDue = tasks.filter(t => !t.done && t.due_date);
    const countOn = ds => openDue.filter(t => t.due_date === ds).length + events.filter(e => e.event_date === ds).length;
    const dayTasks = tasks.filter(t => t.due_date === calSel);
    const dayOpen = dayTasks.filter(t => !t.done);
    const dayDone = dayTasks.filter(t => t.done);
    const dayEvents = events.filter(e => e.event_date === calSel);
    const overdue = openDue.filter(t => t.due_date < today);
    const unsched = dayOpen.filter(t => !t.start_time);
    const allDayEv = dayEvents.filter(e => !e.start_time);
    const items = dayOpen
      .filter(t => t.start_time)
      .map(t => ({ kind: 'task', start: t.start_time, obj: t }))
      .concat(dayEvents.filter(e => e.start_time).map(e => ({ kind: 'event', start: e.start_time, obj: e })))
      .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    const inHour = h => items.filter(x => clamp(Number(x.start.slice(0, 2)), 6, 22) === h);
    const prev = () => setCalM(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
    const next = () => setCalM(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));
    const goToday = () => {
      const n = new Date();
      setCalM({ y: n.getFullYear(), m: n.getMonth() });
      setCalSel(toStr(n));
    };
    const shiftDay = n => {
      const nd = addDays(calSel, n);
      const d = fromStr(nd);
      setCalSel(nd);
      setCalM({ y: d.getFullYear(), m: d.getMonth() });
    };
    return (
      <View>
        <View style={s.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Btn label='<' onPress={prev} />
            <Text style={s.cardTitle}>{MONTHS[calM.m] + ' ' + calM.y}</Text>
            <Btn label='>' onPress={next} />
          </View>
          <View style={{ flexDirection: 'row' }}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
              <Text key={i} style={[s.small, { width: '14.2857%', textAlign: 'center', marginBottom: 6 }]}>{w}</Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((ds, i) => {
              if (!ds) return <View key={'e' + i} style={s.dayCell} />;
              const n = countOn(ds);
              const isSel = ds === calSel;
              const isToday = ds === today;
              return (
                <Pressable key={ds} onPress={() => setCalSel(ds)} style={s.dayCell}>
                  <View style={[s.dayInner, isSel && { backgroundColor: '#243b39', borderColor: '#78e2c3' }, isToday && !isSel && { borderColor: '#ffd180' }]}>
                    <Text style={[s.dayNum, isToday && { color: '#ffd180' }]}>{fromStr(ds).getDate()}</Text>
                    <Text style={[s.dayDots, ds < today && n > 0 && { color: '#ff9797' }]}>{n > 0 ? (n > 3 ? '...' : '\u2022'.repeat(n)) : ' '}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={s.row}>
            <Btn label='Today' color='#ffd180' onPress={goToday} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Btn label='<' onPress={() => shiftDay(-1)} />
          <Text style={s.cardTitle}>{(calSel === today ? 'Today, ' : WEEKDAYS[fromStr(calSel).getDay()] + ', ') + niceDate(calSel)}</Text>
          <Btn label='>' onPress={() => shiftDay(1)} />
        </View>
        <View style={s.row}>
          <Btn solid color='#7ab8ff' label='Add appointment' onPress={() => openNewEvent(null)} />
        </View>
        {timeEdit && timeEdit.key === 'new' && renderTimeEditor()}

        {(unsched.length > 0 || allDayEv.length > 0) && (
          <View>
            <Text style={[s.small, { marginTop: 8 }]}>Unscheduled and all day</Text>
            {allDayEv.map(e => eventCard(e))}
            {unsched.map(t => taskCard(t, false))}
          </View>
        )}

        <View style={{ marginTop: 10 }}>
          {HOURS.map(h => {
            const list = inHour(h);
            return (
              <View key={h} style={s.hourRow}>
                <Text style={s.hourLabel}>{fmtHour(h)}</Text>
                <View style={s.hourBody}>
                  {list.length === 0 && (
                    <Pressable style={s.hourEmpty} onPress={() => openNewEvent(h)}>
                      <Text style={s.hourPlus}>+</Text>
                    </Pressable>
                  )}
                  {list.map(x => (x.kind === 'task' ? taskCard(x.obj, false) : eventCard(x.obj)))}
                </View>
              </View>
            );
          })}
        </View>

        {dayDone.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Done (' + dayDone.length + ')'}</Text>}
        {dayDone.map(t => (
          <View key={t.id} style={[s.task, { marginTop: 8, opacity: 0.75 }]}>
            <Text style={[s.body, s.done]}>{t.title}</Text>
            <View style={s.row}>
              <Btn label='Reopen' color='#b8c5d8' onPress={() => toggle(t)} />
            </View>
          </View>
        ))}

        {overdue.length > 0 && (
          <View>
            <Text style={[s.small, { color: '#ff9797', marginTop: 12 }]}>{'Overdue (' + overdue.length + ')'}</Text>
            {overdue.map(t => taskCard(t, false))}
          </View>
        )}

        <View style={s.card}>
          <Input style={s.input} placeholder={'Add a task for ' + niceDate(calSel) + ' (AI sorts it)'} placeholderTextColor='#8693a8' value={calText} onChangeText={setCalText} onSubmitEditing={submitCalendarAdd} returnKeyType='done' editable={!capBusy} />
          {capBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid label='Add task to this day' onPress={submitCalendarAdd} />}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>See it in your phone calendar</Text>
          <Text style={s.small}>Tasks with a due date and your appointments show up in the Calendar app, at their times when they have one. It is one-way: changes in Calendar do not come back here.</Text>
          {!feedToken && (
            <View style={s.row}>
              <Btn solid label='Create my calendar link' onPress={createFeed} />
            </View>
          )}
          {!!feedToken && (
            <View>
              <View style={s.row}>
                <Btn solid label='Subscribe on this iPhone' onPress={() => Linking.openURL(feedUrl.replace('https://', 'webcal://'))} />
                <Btn label='Reset link' color='#ff6b6b' onPress={resetFeed} />
              </View>
              <Text style={[s.small, { marginTop: 4 }]}>For Google Calendar, add this web address under Other calendars, From URL. Press and hold to copy.</Text>
              <Text selectable style={[s.small, { color: '#78e2c3', marginTop: 6 }]}>{feedUrl}</Text>
              <Text style={[s.small, { marginTop: 6, color: '#ffd180' }]}>Anyone with this link can see your dated task and appointment titles. Reset it if it leaks.</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderReport = () => {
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
  };

