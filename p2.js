  const load = useCallback(async () => {
    const t = await supabase.from('life_tasks').select('*').order('created_at');
    const n = await supabase.from('life_inbox').select('*').order('created_at');
    const r = await supabase.from('life_routines').select('*, life_routine_steps(*)').order('created_at');
    const c = await supabase.from('life_corrections').select('*').order('created_at', { ascending: false }).limit(30);
    const f = await supabase.from('life_feed_tokens').select('token').maybeSingle();
    const sr = await supabase.from('life_siri_tokens').select('token').maybeSingle();
    const pn = await supabase.from('life_notes').select('*').order('created_at');
    const lg = await supabase.from('life_routine_log').select('*').order('completed_at', { ascending: false }).limit(1000);
    const ev = await supabase.from('life_events').select('*').order('event_date');
    const bad = t.error || n.error || r.error || c.error || f.error || sr.error || pn.error || lg.error || ev.error;
    if (bad) setErr(bad.message);
    else {
      setTasks(t.data);
      setNotes(n.data);
      setCorrections(c.data);
      setEvents(ev.data);
      setPins(pn.data);
      setRoutineLog(lg.data);
      setFeedToken(f.data ? f.data.token : null);
      setSiriToken(sr.data ? sr.data.token : null);
      setRoutines(
        r.data.map(x => ({
          ...x,
          steps: (x.life_routine_steps || []).slice().sort((a, b) => a.position - b.position),
        }))
      );
      setErr('');
    }
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active' && session) load();
    });
    return () => sub.remove();
  }, [session, load]);

  const run = async p => {
    const r = await p;
    if (r.error) setErr(r.error.message);
    else await load();
    return r;
  };

  const signIn = async () => {
    setAuthMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setAuthMsg(error.message);
  };
  const signUp = async () => {
    setAuthMsg('');
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) setAuthMsg(error.message);
    else if (!data.session) setAuthMsg('Account created. Check your email to confirm it, then sign in.');
  };

  const add = qid => {
    const title = text.trim();
    if (!title) return;
    setText('');
    run(supabase.from('life_tasks').insert({ title, quadrant: qid, area }));
  };
  const toggle = t => run(supabase.from('life_tasks').update({ done: !t.done }).eq('id', t.id));
  const remove = id => run(supabase.from('life_tasks').delete().eq('id', id));
  const setDue = (id, str) => {
    setDateFor(null);
    return run(supabase.from('life_tasks').update({ due_date: str, ...(str ? {} : { start_time: null, duration_min: null }) }).eq('id', id));
  };

  const addPin = () => {
    const body = pinText.trim();
    if (!body) return;
    setPinText('');
    setPinOpen(false);
    run(supabase.from('life_notes').insert({ body }));
  };
  const removePin = id => run(supabase.from('life_notes').delete().eq('id', id));

  const logCorrection = async (t, q, a) => {
    if (!t.ai_quadrant || (q === t.ai_quadrant && a === t.ai_area)) return;
    await supabase.from('life_corrections').insert({
      title: t.title,
      ai_quadrant: t.ai_quadrant,
      ai_area: t.ai_area || 'Personal',
      final_quadrant: q,
      final_area: a,
    });
  };
  const adjust = async (t, q, a) => {
    await logCorrection(t, q, a);
    await run(supabase.from('life_tasks').update({ quadrant: q, area: a, ai_quadrant: null, ai_area: null }).eq('id', t.id));
  };

  const captureNote = async (raw, silent, forcedDate) => {
    const body = (raw || '').trim();
    if (!body) return false;
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    setPlacedDateOpen(false);
    const now = new Date();
    const opts = {
      body: {
        mode: 'capture',
        text: body,
        today: toStr(now),
        weekday: WEEKDAYS[now.getDay()],
        corrections: corrections.map(c => ({
          title: c.title,
          ai_quadrant: c.ai_quadrant,
          ai_area: c.ai_area,
          final_quadrant: c.final_quadrant,
          final_area: c.final_area,
        })),
      },
    };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await supabase.functions.invoke('ai-sort', opts);
    if (error || !data || data.error || !data.quadrant) {
      setCapBusy(false);
      let msg = 'The AI could not sort that right now.';
      if (data && data.detail) msg = data.detail;
      if (!silent) {
        setPending(body);
        setCapMsg(msg + ' Pick a box yourself.');
      }
      return false;
    }
    const due = forcedDate || data.due_date || null;
    const ins = await supabase
      .from('life_tasks')
      .insert({ title: data.title || body, quadrant: data.quadrant, area: data.area, due_date: due, ai_quadrant: data.quadrant, ai_area: data.area })
      .select()
      .single();
    setCapBusy(false);
    if (ins.error) {
      setErr(ins.error.message);
      return false;
    }
    setPlaced({ id: ins.data.id, title: ins.data.title, q: data.quadrant, a: data.area, aiQ: data.quadrant, aiA: data.area, reason: data.reason || '', corrId: null, due });
    await load();
    return true;
  };

  const submitCapture = () => {
    const v = nText;
    if (!v.trim() || capBusy) return;
    setNText('');
    captureNote(v, false);
  };
  const submitCalendarAdd = () => {
    const v = calText;
    if (!v.trim() || capBusy) return;
    setCalText('');
    captureNote(v, false, calSel);
  };

  const placePending = async qid => {
    const title = pending;
    setPending(null);
    setCapMsg('');
    await run(supabase.from('life_tasks').insert({ title, quadrant: qid, area: 'Personal' }));
  };

  const adjustPlaced = async (q, a) => {
    const p = placed;
    if (!p) return;
    const upd = await supabase.from('life_tasks').update({ quadrant: q, area: a, ai_quadrant: null, ai_area: null }).eq('id', p.id);
    if (upd.error) return setErr(upd.error.message);
    let corrId = p.corrId;
    if (q === p.aiQ && a === p.aiA) {
      if (corrId) await supabase.from('life_corrections').delete().eq('id', corrId);
      corrId = null;
    } else if (corrId) {
      await supabase.from('life_corrections').update({ final_quadrant: q, final_area: a }).eq('id', corrId);
    } else {
      const ins = await supabase
        .from('life_corrections')
        .insert({ title: p.title, ai_quadrant: p.aiQ, ai_area: p.aiA, final_quadrant: q, final_area: a })
        .select()
        .single();
      if (!ins.error) corrId = ins.data.id;
    }
    setPlaced({ ...p, q, a, corrId });
    await load();
  };
  const setPlacedDue = async str => {
    const p = placed;
    if (!p) return;
    setPlacedDateOpen(false);
    setPlaced({ ...p, due: str });
    await run(supabase.from('life_tasks').update({ due_date: str }).eq('id', p.id));
  };
  const undoPlaced = async () => {
    const p = placed;
    if (!p) return;
    if (p.corrId) await supabase.from('life_corrections').delete().eq('id', p.corrId);
    setPlaced(null);
    await run(supabase.from('life_tasks').delete().eq('id', p.id));
  };
  const completePlaced = async () => {
    const p = placed;
    if (!p) return;
    setPlaced(null);
    await run(supabase.from('life_tasks').update({ done: true }).eq('id', p.id));
  };

  useEffect(() => {
    if (!session || legacyRef.current || notes.length === 0) return;
    legacyRef.current = true;
    (async () => {
      for (const n of notes) {
        const ok = await captureNote(n.body, true);
        if (!ok) break;
        await supabase.from('life_inbox').delete().eq('id', n.id);
      }
      await load();
    })();
  }, [session, notes]);

  const createFeed = async () => {
    const r = await supabase.from('life_feed_tokens').insert({}).select('token').single();
    if (r.error) return setErr(r.error.message);
    setFeedToken(r.data.token);
  };
  const resetFeed = async () => {
    const d = await supabase.from('life_feed_tokens').delete().not('token', 'is', null);
    if (d.error) return setErr(d.error.message);
    setFeedToken(null);
    await createFeed();
  };
  const createSiri = async () => {
    const r = await supabase.from('life_siri_tokens').insert({}).select('token').single();
    if (r.error) return setErr(r.error.message);
    setSiriToken(r.data.token);
  };
  const resetSiri = async () => {
    const d = await supabase.from('life_siri_tokens').delete().not('token', 'is', null);
    if (d.error) return setErr(d.error.message);
    setSiriToken(null);
    await createSiri();
  };

  const addRoutine = () => {
    const v = rText.trim();
    if (!v) return;
    setRText('');
    run(supabase.from('life_routines').insert({ title: v }));
  };
  const addStep = r => {
    const v = (drafts[r.id] || '').trim();
    if (!v) return;
    setDrafts(c => ({ ...c, [r.id]: '' }));
    run(supabase.from('life_routine_steps').insert({ routine_id: r.id, title: v, position: r.steps.length }));
  };
  const toggleStep = async (st, r) => {
    if (!st.done) {
      await supabase.from('life_routine_log').insert({ routine_id: r.id, step_id: st.id, routine_title: r.title, step_title: st.title });
    } else {
      const l = await supabase.from('life_routine_log').select('id').eq('step_id', st.id).order('completed_at', { ascending: false }).limit(1);
      if (l.data && l.data[0]) await supabase.from('life_routine_log').delete().eq('id', l.data[0].id);
    }
    run(supabase.from('life_routine_steps').update({ done: !st.done }).eq('id', st.id));
  };
  const removeStep = id => run(supabase.from('life_routine_steps').delete().eq('id', id));
  const resetRoutine = r => run(supabase.from('life_routine_steps').update({ done: false }).eq('routine_id', r.id));
  const removeRoutine = id => run(supabase.from('life_routines').delete().eq('id', id));

  const saveKey = async () => {
    const v = keyDraft.trim();
    if (!v) return;
    await AsyncStorage.setItem(KEY_STORE, v);
    setGeminiKey(v);
    setKeyDraft('');
    setAiErr('');
  };
  const clearKey = async () => {
    await AsyncStorage.removeItem(KEY_STORE);
    setGeminiKey('');
  };
  const saveCap = v => {
    setCap(v);
    AsyncStorage.setItem(CAP_STORE, String(v));
  };

  const askAI = async mode => {
    setAiBusy(true);
    setAiErr('');
    setAiOut([]);
    setAiPlan([]);
    setAiRoutines([]);
    setAiSummary('');
    const now = new Date();
    const todayS = toStr(now);
    const open = tasks.filter(t => !t.done).map(t => ({ task_id: t.id, title: t.title, quadrant: t.quadrant, area: t.area, due_date: t.due_date || null, start_time: t.start_time || null, duration_min: t.duration_min || null }));
    const todayEvents = events.filter(e => e.event_date === todayS).map(e => ({ title: e.title, start_time: e.start_time || null, duration_min: e.duration_min }));
    let body;
    if (mode === 'sort') body = { mode, text: aiText };
    else if (mode === 'review') body = { mode, tasks: open };
    else if (mode === 'plan') body = { mode, text: aiText, tasks: open, events: todayEvents };
    else body = { mode, text: aiText, routines: routines.map(r => ({ title: r.title, steps: r.steps.map(x => x.title) })) };
    body.today = todayS;
    body.weekday = WEEKDAYS[now.getDay()];
    const opts = { body };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await supabase.functions.invoke('ai-sort', opts);
    setAiBusy(false);
    if (error) {
      let msg = error.message;
      try {
        const j = await error.context.json();
        if (j && j.error) msg = j.error + (j.detail ? ': ' + j.detail : '');
      } catch (e) {}
      return setAiErr(msg);
    }
    if (data && data.error) return setAiErr(data.error + (data.detail ? ': ' + data.detail : ''));
    setAiSummary(data.summary || '');
    setAiOut((data.suggestions || []).map((x, i) => ({ ...x, key: 'sg' + i })));
    setAiPlan((data.plan || []).map((x, i) => ({ ...x, key: 'pl' + i })));
    setAiRoutines((data.routines || []).map((x, i) => ({ ...x, key: 'rt' + i })));
  };
  const approve = async sg => {
    if (sg.task_id) await adjust(tasks.find(t => t.id === sg.task_id) || { id: sg.task_id }, sg.quadrant, sg.area);
    else await run(supabase.from('life_tasks').insert({ title: sg.title, quadrant: sg.quadrant, area: sg.area, due_date: sg.due_date || null }));
    setAiOut(c => c.filter(x => x.key !== sg.key));
  };
  const reject = sg => setAiOut(c => c.filter(x => x.key !== sg.key));
  const approvePlan = async p => {
    const r = await supabase.from('life_tasks').update({ start_time: p.start_time, duration_min: p.duration_min, due_date: toStr(new Date()) }).eq('id', p.task_id);
    if (r.error) return setErr(r.error.message);
    setAiPlan(c => c.filter(x => x.key !== p.key));
    await load();
  };
  const approveAllPlan = async () => {
    const day = toStr(new Date());
    for (const p of aiPlan) {
      const r = await supabase.from('life_tasks').update({ start_time: p.start_time, duration_min: p.duration_min, due_date: day }).eq('id', p.task_id);
      if (r.error) {
        setErr(r.error.message);
        break;
      }
    }
    setAiPlan([]);
    await load();
  };
  const approveRoutine = async rt => {
    const r = await supabase.from('life_routines').insert({ title: rt.title }).select().single();
    if (r.error) return setErr(r.error.message);
    const rows = (rt.steps || []).map((title, i) => ({ routine_id: r.data.id, title, position: i }));
    if (rows.length) {
      const st = await supabase.from('life_routine_steps').insert(rows);
      if (st.error) setErr(st.error.message);
    }
    await load();
    setAiRoutines(c => c.filter(x => x.key !== rt.key));
  };
  const rejectRoutine = rt => setAiRoutines(c => c.filter(x => x.key !== rt.key));

  const sendFeedback = async () => {
    const body = fbText.trim();
    if (!body) return;
    setFbBusy(true);
    setFbMsg('');
    const r = await supabase.from('life_feedback').insert({
      kind: fbKind,
      body,
      screen: tab + (sel ? ' / ' + sel : ''),
      app_version: VERSION,
      last_error: err || null,
    });
    setFbBusy(false);
    if (r.error) return setFbMsg('Could not send: ' + r.error.message);
    setFbText('');
    setFbMsg('Thanks, sent.');
  };

  const openSheet = which => {
    setBarOpen(false);
    setFbMsg('');
    setSheet(which);
  };

  if (session === undefined) {
    return (
      <SafeAreaView style={[s.app, { justifyContent: 'center' }]}>
        <ActivityIndicator color='#78e2c3' />
      </SafeAreaView>
    );
  }

  if (!session) {
    return (
      <SafeAreaView style={s.app}>
        <StatusBar barStyle='light-content' />
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.header}>
            <Text style={s.brand}>LIFE / IN ORDER</Text>
            <Text style={s.title}>Sign in</Text>
            <Text style={s.muted}>Your tasks are private to your account.</Text>
          </View>
          <View style={s.inner}>
            <View style={s.card}>
              <Input style={s.input} placeholder='Email' placeholderTextColor='#8693a8' autoCapitalize='none' keyboardType='email-address' value={email} onChangeText={setEmail} />
              <Input style={s.input} placeholder='Password' placeholderTextColor='#8693a8' secureTextEntry autoCapitalize='none' value={password} onChangeText={setPassword} />
              <View style={s.row}>
                <Btn solid label='Sign in' onPress={signIn} />
                <Btn label='Create account' onPress={signUp} />
              </View>
              {!!authMsg && <Text style={[s.small, { marginTop: 8 }]}>{authMsg}</Text>}
            </View>
            <Text style={s.notice}>{VERSION}</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

