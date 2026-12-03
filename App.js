import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, Pressable, ScrollView, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform, Linking, Modal, Animated, PanResponder, AppState, Vibration, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Q, qOf, WEEKDAYS, MONTHS, pad, toStr, fromStr, addDays, niceDate, shortDate, clamp, hhmm, mins, fmtTime, fmtHour, rangeStr, durLabel, HOURS, HOURS_ALL, DURS, CAPS, BUB, SNAP, SLOTS, slotMin, slotText, loadOf } from './src/util';
import { s } from './src/styles';
import { Input, Btn } from './src/ui';
import Report from './src/Report';
import { AIPanel, FeedbackPanel, SiriPanel } from './src/Panels';

const VERSION = 'v0.0.14';
const KEY_STORE = 'life_in_order_gemini_key';
const CAP_STORE = 'life_in_order_capacity';
const SUPABASE_URL = 'https://xysxvehorhzhcdvpwfhq.supabase.co';
const supabase = createClient(
  SUPABASE_URL,
  'sb_publishable_JJzQJmTJjSoTWl4y209OWg_uwmXjYOl',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

const TABS = ['Today', 'Matrix', 'Calendar', 'Routines', 'Report'];

export default function App() {
  const scrollRef = useRef(null);
  const planRef = useRef(null);
  const scrolledRef = useRef(false);
  const legacyRef = useRef(false);
  const { width: winW, height: winH } = useWindowDimensions();
  const [session, setSession] = useState(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [tab, setTab] = useState('Today');
  const [page, setPage] = useState('plan');
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [pins, setPins] = useState([]);
  const [pinText, setPinText] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [editPin, setEditPin] = useState(null);
  const [topPick, setTopPick] = useState(false);
  const [cap, setCap] = useState(8);
  const [routineLog, setRoutineLog] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [feedToken, setFeedToken] = useState(null);
  const [siriToken, setSiriToken] = useState(null);
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [area, setArea] = useState('Personal');
  const [nText, setNText] = useState('');
  const [rText, setRText] = useState('');
  const [drafts, setDrafts] = useState({});
  const [dateFor, setDateFor] = useState(null);
  const [timeEdit, setTimeEdit] = useState(null);
  const [calText, setCalText] = useState('');
  const [calM, setCalM] = useState(() => {
    const n = new Date();
    return { y: n.getFullYear(), m: n.getMonth() };
  });
  const [calSel, setCalSel] = useState(() => toStr(new Date()));

  const [capBusy, setCapBusy] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [placedDateOpen, setPlacedDateOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [capMsg, setCapMsg] = useState('');

  const [barOpen, setBarOpen] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [fbKind, setFbKind] = useState('idea');
  const [fbText, setFbText] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbMsg, setFbMsg] = useState('');

  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiOut, setAiOut] = useState([]);
  const [aiPlan, setAiPlan] = useState([]);
  const [aiRoutines, setAiRoutines] = useState([]);
  const [geminiKey, setGeminiKey] = useState('');
  const [keyDraft, setKeyDraft] = useState('');

  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const barTop = useRef(pos.y.interpolate({ inputRange: [0, 3000], outputRange: [-72, 2928] })).current;
  const posRef = useRef({ x: 0, y: 0 });
  const homeRef = useRef({ x: 0, y: 0 });
  const dimsRef = useRef({ width: winW, height: winH });
  const movedRef = useRef(false);
  const mountedRef = useRef(false);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, timer: null });
  dimsRef.current = { width: winW, height: winH };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const d = dragRef.current;
        d.active = false;
        d.moved = false;
        d.startX = posRef.current.x;
        d.startY = posRef.current.y;
        d.timer = setTimeout(() => {
          d.active = true;
          Vibration.vibrate(10);
        }, 330);
      },
      onPanResponderMove: (e, g) => {
        const d = dragRef.current;
        if (!d.active) {
          if (Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12) {
            d.moved = true;
            clearTimeout(d.timer);
          }
          return;
        }
        const dims = dimsRef.current;
        pos.setValue({
          x: clamp(d.startX + g.dx, 4, dims.width - BUB - 4),
          y: clamp(d.startY + g.dy, 50, dims.height - BUB - 90),
        });
      },
      onPanResponderRelease: () => {
        const d = dragRef.current;
        clearTimeout(d.timer);
        if (d.active) {
          d.active = false;
          const p = posRef.current;
          const h = homeRef.current;
          const dist = Math.sqrt((p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y));
          if (dist < SNAP) {
            movedRef.current = false;
            Vibration.vibrate(10);
            Animated.spring(pos, { toValue: h, friction: 7, useNativeDriver: false }).start();
          } else {
            movedRef.current = true;
          }
        } else if (!d.moved) {
          setBarOpen(o => !o);
        }
      },
      onPanResponderTerminate: () => {
        const d = dragRef.current;
        clearTimeout(d.timer);
        d.active = false;
      },
    })
  ).current;

  useEffect(() => {
    const id = pos.addListener(v => {
      posRef.current = v;
    });
    return () => pos.removeListener(id);
  }, []);

  useEffect(() => {
    const bottom = tab === 'Matrix' || tab === 'Today' ? 190 : 130;
    const h = { x: winW - BUB - 16, y: winH - bottom - BUB };
    homeRef.current = h;
    if (!mountedRef.current) {
      mountedRef.current = true;
      pos.setValue(h);
    } else if (!movedRef.current) {
      Animated.spring(pos, { toValue: h, friction: 7, useNativeDriver: false }).start();
    }
  }, [winW, winH, tab]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'background') {
        movedRef.current = false;
        pos.setValue(homeRef.current);
        setBarOpen(false);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => setSession(sess || null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY_STORE).then(v => {
      if (v) setGeminiKey(v);
    });
    AsyncStorage.getItem(CAP_STORE).then(v => {
      if (v && CAPS.indexOf(Number(v)) >= 0) setCap(Number(v));
    });
  }, []);

  useEffect(() => {
    scrolledRef.current = false;
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      if (tab === 'Calendar' || tab === 'Today') scrollRef.current.scrollTo({ y: 0, animated: false });
      else scrollRef.current.scrollToEnd({ animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [tab, sel, page]);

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
  const savePin = async () => {
    const ep = editPin;
    if (!ep) return;
    const body = ep.text.trim();
    if (!body) return setErr('A note cannot be empty. Use Clear to remove it.');
    setEditPin(null);
    await run(supabase.from('life_notes').update({ body }).eq('id', ep.id));
  };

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

  const today = toStr(new Date());
  const quad = sel ? qOf(sel) : null;
  const inQuad = qid => tasks.filter(t => t.quadrant === qid);
  const openCount = tasks.filter(t => !t.done).length;
  const showCapture = tab === 'Matrix' || tab === 'Today';
  const otherArea = a => (a === 'Work' ? 'Personal' : 'Work');
  const feedUrl = feedToken ? SUPABASE_URL + '/functions/v1/calendar-feed?t=' + feedToken : '';
  const siriUrl = SUPABASE_URL + '/functions/v1/siri-capture';
  const nextHour = () => clamp(new Date().getHours() + 1, 0, 23);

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

  const openTaskTime = (t, keepNoTime) => {
    setTimeEdit({
      key: 't' + t.id,
      kind: 'task',
      id: t.id,
      date: t.due_date || (tab === 'Calendar' ? calSel : today),
      title: t.title,
      h: t.start_time ? Number(t.start_time.slice(0, 2)) : nextHour(),
      m: t.start_time ? Number(t.start_time.slice(3, 5)) : 0,
      dur: t.duration_min || 60,
      allDay: keepNoTime ? !t.start_time : false,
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
    if (!te.title.trim()) return setErr('Give it a title.');
    const start = te.allDay ? null : hhmm(te.h, te.m);
    let r;
    if (te.kind === 'task') {
      r = await supabase.from('life_tasks').update({ title: te.title.trim(), start_time: start, duration_min: start ? te.dur : null, due_date: te.date }).eq('id', te.id);
    } else {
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
        <Text style={s.small}>{(te.kind === 'event' ? (te.isNew ? 'New appointment' : 'Edit appointment') : 'Edit task') + ' - ' + niceDate(te.date)}</Text>
        <Input style={[s.input, { marginTop: 8 }]} placeholder={te.kind === 'event' ? 'Appointment (for example, Dentist)' : 'Task'} placeholderTextColor='#8693a8' value={te.title} onChangeText={v => upd({ title: v })} />
        <View style={s.row}>
          <Btn label={te.kind === 'event' ? 'Specific time' : 'Set a time'} color='#b8c5d8' solid={!te.allDay} onPress={() => upd({ allDay: false })} />
          <Btn label={te.kind === 'event' ? 'All day' : 'No time'} color='#b8c5d8' solid={te.allDay} onPress={() => upd({ allDay: true })} />
        </View>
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
          <Btn label='Edit / time' color='#7ab8ff' onPress={() => openTaskTime(t, true)} />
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
            <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t, true)}>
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
            <Text style={s.pSub}>{e.allDay ? 'Appointment, all day' : 'Appointment ' + rangeStr(e.start_time, e.duration_min)}</Text>
          </Pressable>
        </View>
        {timeEdit && timeEdit.key === 'e' + e.id && renderTimeEditor()}
      </View>
    );
  };

  const renderToday = () => {
    const nowD = new Date();
    const nowSlot = Math.floor((nowD.getHours() * 60 + nowD.getMinutes()) / 30) * 30;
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
                <Text style={s.pHeadSub}>Scroll for the full 24 hours</Text>
              </View>
              {allDayEv.map(e => (
                <View key={e.id} style={s.pRow}>
                  <Text style={s.pTime}>All day</Text>
                  <View style={s.pBody}>{slotEntry({ kind: 'event', obj: { ...e, allDay: true, start_time: '00:00' } })}</View>
                </View>
              ))}
              <ScrollView ref={planRef} style={s.pScroll} nestedScrollEnabled showsVerticalScrollIndicator>
                {SLOTS.map(m => {
                  const list = inSlot(m);
                  return (
                    <View
                      key={m}
                      style={s.pRow}
                      onLayout={m === nowSlot ? ev => {
                        if (scrolledRef.current) return;
                        scrolledRef.current = true;
                        const y = Math.max(0, ev.nativeEvent.layout.y - 92);
                        setTimeout(() => { if (planRef.current) planRef.current.scrollTo({ y, animated: false }); }, 60);
                      } : undefined}
                    >
                      <Text style={[s.pTime, m === nowSlot && s.pNow]}>{slotText(m)}</Text>
                      <View style={s.pBody}>
                        {list.length === 0 && <Pressable style={s.pEmpty} onPress={() => openNewEvent(Math.floor(m / 60), today, m % 60)} />}
                        {list.map(x => slotEntry(x))}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}

        {page === 'notes' && (
          <View>
            <View style={s.paper}>
              <View style={s.pHead}>
                <Text style={s.pHeadText}>Notes</Text>
                <Text style={s.pHeadSub}>Tap a note to edit</Text>
              </View>
              <View style={{ padding: 12, minHeight: 120 }}>
                {pins.length === 0 && <Text style={s.pSub}>Nothing pinned. Pin anything you want to see every day.</Text>}
                {pins.map(p => (
                  <View key={p.id} style={s.pLineIn}>
                    {editPin && editPin.id === p.id ? (
                      <View style={{ flex: 1 }}>
                        <Input style={s.input} multiline autoFocus value={editPin.text} onChangeText={v => setEditPin({ id: p.id, text: v })} />
                        <View style={s.row}>
                          <Btn solid color='#2f6f5d' label='Save' onPress={savePin} />
                          <Btn label='Cancel' color='#6b6558' onPress={() => setEditPin(null)} />
                          <Btn label='Clear' color='#b03a3a' onPress={() => { setEditPin(null); removePin(p.id); }} />
                        </View>
                      </View>
                    ) : (
                      <Pressable style={{ flex: 1, paddingVertical: 6 }} onPress={() => setEditPin({ id: p.id, text: p.body })}>
                        <Text style={s.pText}>{p.body}</Text>
                      </Pressable>
                    )}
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
                  <View key={i}>
                    <View style={s.pLine}>
                      <Text style={s.pNum}>{i + 1}</Text>
                      {t ? (
                        <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t, true)}>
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
                    {!!t && timeEdit && timeEdit.key === 't' + t.id && <View style={{ paddingHorizontal: 10 }}>{renderTimeEditor()}</View>}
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
                <Text style={s.pHeadSub}>Tap a line to edit</Text>
              </View>
              {todoAll.map(t => (
                <View key={t.id}>
                  <View style={s.pLine}>
                    <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t, true)}>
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

  const aiProps = { aiErr, aiBusy, aiText, setAiText, askAI, openCount, aiSummary, aiOut, approve, reject, aiPlan, setAiPlan, approvePlan, approveAllPlan, aiRoutines, approveRoutine, rejectRoutine, geminiKey, keyDraft, setKeyDraft, saveKey, clearKey };
  const fbProps = { fbKind, setFbKind, fbText, setFbText, fbMsg, fbBusy, sendFeedback };
  const siriProps = { siriToken, siriUrl, createSiri, resetSiri };
  const pq = placed ? qOf(placed.q) : null;

  return (
    <SafeAreaView style={s.app}>
      <StatusBar barStyle='light-content' />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[s.inner, { flexGrow: 1, justifyContent: 'flex-end' }]}
          keyboardShouldPersistTaps='handled'
        >
          <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
            <Btn label={'Sign out ' + (session.user.email || '')} color='#92a2b9' onPress={() => supabase.auth.signOut()} />
          </View>
          {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{err}</Text>}

          {tab === 'Today' && renderToday()}

          {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

          {tab === 'Calendar' && renderCalendar()}

          {tab === 'Report' && <Report tasks={tasks} routineLog={routineLog} openCount={openCount} />}

          {tab === 'Routines' && (
            <View>
              <Text style={s.muted}>Routines are saved to your account. Tap a step to check it off.</Text>
              {routines.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No routines yet. Create one below, or ask the AI bubble to suggest some.</Text>}
              {routines.map(r => (
                <View key={r.id} style={s.card}>
                  <Text style={s.cardTitle}>{r.title}</Text>
                  {r.steps.map(x => (
                    <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Pressable onPress={() => toggleStep(x, r)} style={{ paddingVertical: 12, flex: 1 }}>
                        <Text style={[s.body, x.done && s.done]}>{(x.done ? '[x] ' : '[ ] ') + x.title}</Text>
                      </Pressable>
                      <Pressable onPress={() => removeStep(x.id)}>
                        <Text style={[s.small, { color: '#ff6b6b', padding: 10 }]}>Remove</Text>
                      </Pressable>
                    </View>
                  ))}
                  <Input style={[s.input, { marginTop: 10 }]} placeholder='Add a step' placeholderTextColor='#8693a8' value={drafts[r.id] || ''} onChangeText={v => setDrafts(c => ({ ...c, [r.id]: v }))} onSubmitEditing={() => addStep(r)} />
                  <View style={s.row}>
                    <Btn label='Add step' onPress={() => addStep(r)} />
                    <Btn label='Reset' color='#b8c5d8' onPress={() => resetRoutine(r)} />
                    <Btn label='Delete routine' color='#ff6b6b' onPress={() => removeRoutine(r.id)} />
                  </View>
                </View>
              ))}
              <View style={s.card}>
                <Input style={s.input} placeholder='Name a new routine' placeholderTextColor='#8693a8' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
                <Btn solid label='Create routine' onPress={addRoutine} />
              </View>
            </View>
          )}

          <View style={s.titleRow}>
            <Text style={s.brand}>{'LIFE / IN ORDER  ' + VERSION}</Text>
            <Text style={s.title}>{tab}</Text>
            {tab === 'Matrix' && !quad && <Text style={s.muted}>{openCount + ' open tasks. Tap a box to open it.'}</Text>}
          </View>
        </ScrollView>

        {!!pending && (
          <View style={s.banner}>
            <Text style={s.body}>{pending}</Text>
            {!!capMsg && <Text style={[s.small, { color: '#ffd180', marginTop: 4 }]}>{capMsg}</Text>}
            <View style={s.row}>
              {Q.map(x => (
                <Btn key={x.id} label={x.action} color={x.color} onPress={() => placePending(x.id)} />
              ))}
              <Btn label='Cancel' color='#b8c5d8' onPress={() => { setPending(null); setCapMsg(''); }} />
            </View>
          </View>
        )}

        {!!placed && !pending && (
          <View style={[s.banner, { borderLeftWidth: 5, borderLeftColor: pq.color }]}>
            <Text style={s.body} numberOfLines={2}>{placed.title}</Text>
            <Text style={[s.small, { color: pq.color }]}>{'Added to ' + pq.action + ' - ' + placed.a + (placed.due ? ' - due ' + niceDate(placed.due) : '')}</Text>
            {!!placed.reason && <Text style={s.small}>{placed.reason}</Text>}
            <View style={s.row}>
              {Q.filter(x => x.id !== placed.q).map(x => (
                <Btn key={x.id} label={'Move: ' + x.action} color={x.color} onPress={() => adjustPlaced(x.id, placed.a)} />
              ))}
              <Btn label={'Make ' + otherArea(placed.a)} color='#b8c5d8' onPress={() => adjustPlaced(placed.q, otherArea(placed.a))} />
              <Btn label='Date' color='#ffd180' onPress={() => setPlacedDateOpen(o => !o)} />
              <Btn label='Undo' color='#ff6b6b' onPress={undoPlaced} />
              <Btn label='Already done' color='#78e2c3' onPress={completePlaced} />
              <Btn solid label='OK' onPress={() => setPlaced(null)} />
            </View>
            {placedDateOpen && dateOptions(setPlacedDue)}
          </View>
        )}

        {showCapture && (
          <View style={s.capture}>
            <Input style={[s.input, { flex: 1, marginBottom: 0, marginRight: 8 }]} placeholder={capBusy ? 'Sorting...' : 'Quick capture (AI sorts it)'} placeholderTextColor='#8693a8' value={nText} onChangeText={setNText} onSubmitEditing={submitCapture} returnKeyType='done' editable={!capBusy} />
            {capBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid label='Capture' onPress={submitCapture} />}
          </View>
        )}

        <View style={s.nav}>
          {TABS.map(t => (
            <Pressable key={t} onPress={() => { setTab(t); setSel(null); setTimeEdit(null); }} style={[s.navItem, tab === t && s.navActive]}>
              <Text style={[s.navText, tab === t && { color: '#78e2c3' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </KeyboardAvoidingView>

      {barOpen && (
        <Animated.View style={[s.bubbleBar, { top: barTop }]}>
          <Btn label='Close' color='#b8c5d8' onPress={() => setBarOpen(false)} />
          <Btn label='Feedback' color='#ffd180' onPress={() => openSheet('feedback')} />
          <Btn solid label='Ask AI' onPress={() => openSheet('ai')} />
        </Animated.View>
      )}

      <Animated.View {...pan.panHandlers} style={[s.bubble, { transform: pos.getTranslateTransform() }]}>
        <Text style={s.bubbleText}>{barOpen ? 'X' : 'AI'}</Text>
      </Animated.View>

      <Modal visible={!!sheet} animationType='slide' transparent onRequestClose={() => setSheet(null)}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={s.sheet}>
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps='handled'>
                {sheet === 'ai' ? <AIPanel {...aiProps} /> : sheet === 'siri' ? <SiriPanel {...siriProps} /> : <FeedbackPanel {...fbProps} />}
              </ScrollView>
              <View style={s.sheetSwitch}>
                <Pressable onPress={() => setSheet('ai')} style={[s.switchBtn, sheet === 'ai' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'ai' && { color: '#78e2c3' }]}>Ask AI</Text>
                </Pressable>
                <Pressable onPress={() => setSheet('feedback')} style={[s.switchBtn, sheet === 'feedback' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'feedback' && { color: '#78e2c3' }]}>Feedback</Text>
                </Pressable>
                <Pressable onPress={() => setSheet('siri')} style={[s.switchBtn, sheet === 'siri' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'siri' && { color: '#78e2c3' }]}>Siri</Text>
                </Pressable>
                <Pressable onPress={() => setSheet(null)} style={s.switchBtn}>
                  <Text style={s.navText}>Close</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
