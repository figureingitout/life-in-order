import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, TextInput, Pressable, ScrollView, StyleSheet, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform, Linking, Modal, Animated, PanResponder, AppState, Vibration, Share, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const VERSION = 'v0.0.11';
const KEY_STORE = 'life_in_order_gemini_key';
const SUPABASE_URL = 'https://xysxvehorhzhcdvpwfhq.supabase.co';
const supabase = createClient(
  SUPABASE_URL,
  'sb_publishable_JJzQJmTJjSoTWl4y209OWg_uwmXjYOl',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

const TABS = ['Today', 'Matrix', 'Calendar', 'Routines', 'Report'];
const Q = [
  { id: 'do', label: 'Urgent + Important', action: 'Do now', color: '#ff9797' },
  { id: 'schedule', label: 'Not urgent + Important', action: 'Schedule', color: '#78e2c3' },
  { id: 'limit', label: 'Urgent + Not important', action: 'Delegate / limit', color: '#ffd180' },
  { id: 'drop', label: 'Not urgent + Not important', action: 'Reconsider', color: '#b6afff' },
];
const KINDS = [
  { id: 'idea', label: 'Idea' },
  { id: 'problem', label: 'Problem' },
  { id: 'love', label: 'Love it' },
];
const qOf = id => Q.find(q => q.id === id) || Q[1];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = n => String(n).padStart(2, '0');
const toStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const fromStr = s => {
  const p = s.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
};
const addDays = (s, n) => {
  const d = fromStr(s);
  d.setDate(d.getDate() + n);
  return toStr(d);
};
const niceDate = s => {
  const d = fromStr(s);
  return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate();
};
const dayKey = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
const shortDate = d => (d.getMonth() + 1) + '/' + d.getDate();
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hhmm = (h, m) => pad(h) + ':' + pad(m);
const fmtTime = t => {
  const h = Number(t.slice(0, 2));
  const m = t.slice(3, 5);
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + (m === '00' ? '' : ':' + m) + ' ' + ap;
};
const fmtHour = h => fmtTime(hhmm(h, 0));
const endOf = (t, dur) => {
  const tot = Math.min(Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) + dur, 1439);
  return hhmm(Math.floor(tot / 60), tot % 60);
};
const rangeStr = (t, dur) => fmtTime(t) + ' - ' + fmtTime(endOf(t, dur || 60));
const durLabel = d => (d % 60 === 0 ? d / 60 + 'h' : d < 60 ? d + 'm' : (d / 60).toFixed(1) + 'h');
const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const HOURS_ALL = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const DURS = [15, 30, 45, 60, 90, 120, 180, 240];
const BUB = 56;
const SNAP = 80;

function Input(props) {
  return <TextInput keyboardAppearance='dark' {...props} />;
}

function Btn({ label, onPress, color, solid, disabled }) {
  const c = color || '#78e2c3';
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[s.btn, { borderColor: c }, solid && { backgroundColor: c }, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnText, { color: solid ? '#10241f' : c }]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ label, value }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function BarRow({ label, value, max, color }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={s.small}>{label}</Text>
        <Text style={s.small}>{value}</Text>
      </View>
      <View style={s.barTrack}>
        <View style={{ width: pct + '%', height: 10, borderRadius: 5, backgroundColor: color }} />
      </View>
    </View>
  );
}

export default function App() {
  const scrollRef = useRef(null);
  const legacyRef = useRef(false);
  const { width: winW, height: winH } = useWindowDimensions();
  const [session, setSession] = useState(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [tab, setTab] = useState('Today');
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [pins, setPins] = useState([]);
  const [pinText, setPinText] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [showEarly, setShowEarly] = useState(false);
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
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      if (tab === 'Calendar' || tab === 'Today') scrollRef.current.scrollTo({ y: 0, animated: false });
      else scrollRef.current.scrollToEnd({ animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [tab, sel]);

  const load = useCallback(async () => {
    const t = await supabase.from('life_tasks').select('*').order('created_at');
    const n = await supabase.from('life_inbox').select('*').order('created_at');
    const r = await supabase.from('life_routines').select('*, life_routine_steps(*)').order('created_at');
    const c = await supabase.from('life_corrections').select('*').order('created_at', { ascending: false }).limit(30);
    const f = await supabase.from('life_feed_tokens').select('token').maybeSingle();
    const sr = await supabase.from('life_siri_tokens').select('token').maybeSingle();
    const pn = await supabase.from('life_notes').select('*').order('created_at');
    const ev = await supabase.from('life_events').select('*').order('event_date');
    const bad = t.error || n.error || r.error || c.error || f.error || sr.error || pn.error || ev.error;
    if (bad) setErr(bad.message);
    else {
      setTasks(t.data);
      setNotes(n.data);
      setCorrections(c.data);
      setEvents(ev.data);
      setPins(pn.data);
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
  const toggleStep = st => run(supabase.from('life_routine_steps').update({ done: !st.done }).eq('id', st.id));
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
  const nextHour = () => clamp(new Date().getHours() + 1, 6, 22);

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
    const overdueL = tasks.filter(t => !t.done && t.due_date && t.due_date < today && t.quadrant !== 'do');
    const miniRow = (t, tag) => (
      <View key={t.id} style={s.mini}>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text style={s.body}>{t.title}</Text>
          {!!tag && <Text style={[s.small, { color: '#ff9797' }]}>{tag}</Text>}
        </View>
        <Btn solid label='Done' onPress={() => toggle(t)} />
      </View>
    );
    return (
      <View>
        <Text style={s.cardTitle}>{WEEKDAYS[new Date().getDay()] + ', ' + niceDate(today)}</Text>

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

        <View style={s.row}>
          <Btn solid color='#7ab8ff' label='Add appointment' onPress={() => openNewEvent(null, today)} />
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
            {doNow.length > 0 && <Text style={[s.small, { color: '#ff9797' }]}>{'Do now (' + doNow.length + ')'}</Text>}
            {doNow.slice(0, 5).map(t => miniRow(t, t.due_date && t.due_date < today ? 'Overdue - due ' + niceDate(t.due_date) : ''))}
            {doNow.length > 5 && <Text style={s.small}>{'+' + (doNow.length - 5) + ' more in the Matrix'}</Text>}
            {overdueL.length > 0 && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{'Overdue (' + overdueL.length + ')'}</Text>}
            {overdueL.slice(0, 5).map(t => miniRow(t, 'Due ' + niceDate(t.due_date)))}
            {overdueL.length > 5 && <Text style={s.small}>{'+' + (overdueL.length - 5) + ' more in Calendar'}</Text>}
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
              <Text style={[s.small, { marginTop: 6, color: '#ffd180' }]}>Anyone with this link can see your dated task and appointment titles. Reset it if it leaks. Apple Calendar refreshes about hourly and Google Calendar can take many hours.</Text>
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

  const renderAI = () => (
    <View>
      <Text style={s.cardTitle}>Ask AI</Text>
      <Text style={s.muted}>Quick notes from the Matrix screen are sorted by the AI automatically. Here you can sort a longer brain dump, review the matrix, plan your day hour by hour, or get routine ideas. The assistant only suggests, and nothing changes until you approve it. Text you send goes to Google Gemini, so keep sensitive details out.</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Ask the assistant</Text>
        {!!aiErr && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{aiErr}</Text>}
        {aiBusy && <ActivityIndicator color='#78e2c3' style={{ marginBottom: 8 }} />}
        <Input style={[s.input, { minHeight: 100 }]} multiline placeholder='A brain dump to sort, a routine goal, or notes about your day...' placeholderTextColor='#8693a8' value={aiText} onChangeText={setAiText} />
        <View style={s.row}>
          <Btn solid disabled={aiBusy || !aiText.trim()} label='Sort it' onPress={() => askAI('sort')} />
          <Btn disabled={aiBusy || openCount === 0} label='Review my matrix' color='#b8c5d8' onPress={() => askAI('review')} />
          <Btn disabled={aiBusy || openCount === 0} label='Plan my day' color='#ffd180' onPress={() => askAI('plan')} />
          <Btn disabled={aiBusy || !aiText.trim()} label='Suggest a routine' color='#b6afff' onPress={() => askAI('routine')} />
        </View>
      </View>

      {!!aiSummary && <Text style={[s.muted, { marginBottom: 8 }]}>{aiSummary}</Text>}

      {aiOut.map(sg => {
        const q = qOf(sg.quadrant);
        return (
          <View key={sg.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: q.color }]}>
            <Text style={s.body}>{sg.title}</Text>
            <Text style={[s.small, { color: q.color }]}>{q.action + ' - ' + sg.area + (sg.due_date ? ' - due ' + niceDate(sg.due_date) : '') + (sg.task_id ? ' - move existing task' : ' - new task')}</Text>
            <Text style={[s.small, { marginTop: 4 }]}>{sg.reason}</Text>
            <View style={[s.row, { marginTop: 8 }]}>
              <Btn solid color={q.color} label='Approve' onPress={() => approve(sg)} />
              <Btn color='#b8c5d8' label='Reject' onPress={() => reject(sg)} />
            </View>
          </View>
        );
      })}

      {aiPlan.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Suggested schedule for today</Text>
          {aiPlan.map(p => (
            <View key={p.key} style={{ marginBottom: 12 }}>
              <Text style={[s.small, { color: '#ffd180' }]}>{rangeStr(p.start_time, p.duration_min)}</Text>
              <Text style={s.body}>{p.title}</Text>
              <Text style={s.small}>{p.reason}</Text>
              <View style={s.row}>
                <Btn solid label='Add to schedule' onPress={() => approvePlan(p)} />
                <Btn label='Skip' color='#b8c5d8' onPress={() => setAiPlan(c => c.filter(x => x.key !== p.key))} />
              </View>
            </View>
          ))}
          <View style={s.row}>
            <Btn solid color='#ffd180' label='Add all' onPress={approveAllPlan} />
            <Btn label='Clear' color='#b8c5d8' onPress={() => setAiPlan([])} />
          </View>
        </View>
      )}

      {aiRoutines.map(rt => (
        <View key={rt.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: '#b6afff' }]}>
          <Text style={s.body}>{rt.title}</Text>
          {(rt.steps || []).map((st, i2) => (
            <Text key={i2} style={s.small}>{(i2 + 1) + '. ' + st}</Text>
          ))}
          <Text style={[s.small, { marginTop: 4 }]}>{rt.reason}</Text>
          <View style={[s.row, { marginTop: 8 }]}>
            <Btn solid color='#b6afff' label='Add routine' onPress={() => approveRoutine(rt)} />
            <Btn color='#b8c5d8' label='Reject' onPress={() => rejectRoutine(rt)} />
          </View>
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.cardTitle}>Your own Gemini key</Text>
        <Text style={s.small}>{geminiKey ? 'A personal key is saved on this phone and used for your AI requests.' : 'Optional for the owner. Required for everyone else. Get a free key at aistudio.google.com/apikey. It stays on this phone and is never saved on the server.'}</Text>
        {!geminiKey && (
          <Input style={[s.input, { marginTop: 10 }]} placeholder='Paste your Gemini API key' placeholderTextColor='#8693a8' autoCapitalize='none' autoCorrect={false} secureTextEntry value={keyDraft} onChangeText={setKeyDraft} />
        )}
        <View style={s.row}>
          {!geminiKey && <Btn solid disabled={!keyDraft.trim()} label='Save key' onPress={saveKey} />}
          {!!geminiKey && <Btn color='#ff6b6b' label='Remove key' onPress={clearKey} />}
        </View>
      </View>
    </View>
  );

  const renderFeedback = () => (
    <View>
      <Text style={s.cardTitle}>Feedback</Text>
      <Text style={s.small}>Sent with the screen you were on, the app version, and the last error shown, if any.</Text>
      <View style={s.row}>
        {KINDS.map(k => (
          <Btn key={k.id} label={k.label} color='#b8c5d8' solid={fbKind === k.id} onPress={() => setFbKind(k.id)} />
        ))}
      </View>
      <Input style={[s.input, { minHeight: 120, marginTop: 8 }]} multiline placeholder='What would make this better, or what went wrong?' placeholderTextColor='#8693a8' value={fbText} onChangeText={setFbText} />
      {!!fbMsg && <Text style={[s.small, { marginBottom: 8, color: fbMsg.indexOf('Thanks') === 0 ? '#78e2c3' : '#ff9797' }]}>{fbMsg}</Text>}
      {fbBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid disabled={!fbText.trim()} label='Send' onPress={sendFeedback} />}
    </View>
  );

  const renderSiri = () => (
    <View>
      <Text style={s.cardTitle}>Siri and Shortcuts</Text>
      <Text style={s.muted}>Say "Hey Siri, Add to Life In Order", then speak. The AI files it as a task in your matrix, or as an appointment on your calendar if it has a clock time. You set this up once in the Shortcuts app.</Text>

      {!siriToken && (
        <View style={s.row}>
          <Btn solid label='Create my Siri key' onPress={createSiri} />
        </View>
      )}

      {!!siriToken && (
        <View style={s.card}>
          <Text style={s.small}>Web address (for the Shortcut)</Text>
          <Text selectable style={[s.small, { color: '#78e2c3', marginTop: 4, marginBottom: 8 }]}>{siriUrl}</Text>
          <Text style={s.small}>Your Siri key</Text>
          <Text selectable style={[s.small, { color: '#ffd180', marginTop: 4 }]}>{siriToken}</Text>
          <View style={s.row}>
            <Btn label='Copy address' color='#78e2c3' onPress={() => Share.share({ message: siriUrl })} />
            <Btn label='Copy key' color='#ffd180' onPress={() => Share.share({ message: siriToken })} />
            <Btn label='Open Shortcuts' color='#7ab8ff' onPress={() => Linking.openURL('shortcuts://')} />
            <Btn label='Reset key' color='#ff6b6b' onPress={resetSiri} />
          </View>
          <Text style={[s.small, { marginTop: 6, color: '#ffd180' }]}>The key can only add items. It cannot read, edit or delete anything. Keep it private, and reset it if it leaks.</Text>
        </View>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Set it up (about 3 minutes)</Text>
        <Text style={s.body}>1. Open Shortcuts, tap +, and name the shortcut Add to Life In Order. That name is what you say to Siri.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>2. Add the action Dictate Text.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>3. Add Get Contents of URL. Paste the web address above. Tap Show More, set Method to POST, add the header x-siri-token with your key as the value, set Request Body to JSON, and add a Text field named text whose value is the Dictated Text variable.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>4. Add Get Dictionary Value, set to get the value for message from Contents of URL.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>5. Add Speak Text (or Show Result) with that value so Siri tells you what it added.</Text>
        <Text style={[s.small, { marginTop: 10 }]}>Tip: you can also put this shortcut on your Action Button or Lock Screen. Items added by Siri show up here the next time you open the app. Times are read in Central time unless you add a Date field to the JSON. If you use someone else's account, also add the header x-gemini-key with that account's own Gemini key.</Text>
      </View>
    </View>
  );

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

          {tab === 'Report' && renderReport()}

          {tab === 'Routines' && (
            <View>
              <Text style={s.muted}>Routines are saved to your account. Tap a step to check it off.</Text>
              {routines.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No routines yet. Create one below, or ask the AI bubble to suggest some.</Text>}
              {routines.map(r => (
                <View key={r.id} style={s.card}>
                  <Text style={s.cardTitle}>{r.title}</Text>
                  {r.steps.map(x => (
                    <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Pressable onPress={() => toggleStep(x)} style={{ paddingVertical: 12, flex: 1 }}>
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
                {sheet === 'ai' ? renderAI() : sheet === 'siri' ? renderSiri() : renderFeedback()}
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

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#0c1220' },
  header: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8 },
  titleRow: { marginTop: 12, marginBottom: 6 },
  brand: { color: '#78e2c3', fontSize: 11, fontWeight: '800', letterSpacing: 3, marginBottom: 6 },
  title: { color: '#f5f7fb', fontSize: 28, fontWeight: '800', marginBottom: 4 },
  inner: { paddingHorizontal: 20, paddingBottom: 12, width: '100%', maxWidth: 700, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  tile: { width: '48%', minHeight: 190, backgroundColor: '#172133', borderRadius: 16, borderTopWidth: 5, padding: 12, marginBottom: 14 },
  tileAction: { fontSize: 18, fontWeight: '800' },
  tileLabel: { color: '#b8c5d8', fontSize: 12, marginTop: 3 },
  tileCount: { color: '#f5f7fb', fontSize: 30, fontWeight: '800', marginVertical: 8 },
  tileTask: { color: '#d8e2f1', fontSize: 13, lineHeight: 19 },
  backBtn: { paddingVertical: 14 },
  backText: { color: '#78e2c3', fontWeight: '700', fontSize: 16 },
  qTitle: { fontSize: 28, fontWeight: '800' },
  card: { backgroundColor: '#172133', borderRadius: 18, padding: 16, marginVertical: 10 },
  cardTitle: { color: '#f5f7fb', fontSize: 19, fontWeight: '700', marginBottom: 8 },
  input: { backgroundColor: '#0c1423', color: '#f5f7fb', padding: 16, borderRadius: 14, fontSize: 17, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 6 },
  mini: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  btn: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, marginRight: 8, marginBottom: 8, minHeight: 44, justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '700' },
  task: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginBottom: 10 },
  event: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginTop: 10, borderLeftWidth: 4, borderLeftColor: '#7ab8ff' },
  editor: { backgroundColor: '#0f1828', borderRadius: 14, padding: 12, marginTop: 10 },
  hourRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1d2a40', minHeight: 48 },
  hourLabel: { width: 64, color: '#7e8ca1', fontSize: 12, paddingTop: 10 },
  hourBody: { flex: 1 },
  hourEmpty: { height: 48, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 12 },
  hourPlus: { color: '#2a3a52', fontSize: 22 },
  banner: { backgroundColor: '#172133', marginHorizontal: 12, marginTop: 6, borderRadius: 16, padding: 14 },
  body: { color: '#edf1f8', fontSize: 17, lineHeight: 24 },
  done: { textDecorationLine: 'line-through', color: '#7e8ca1' },
  muted: { color: '#a7b5c8', fontSize: 15, lineHeight: 22 },
  small: { color: '#95a5bc', fontSize: 13 },
  notice: { color: '#7e8ca1', fontSize: 12, textAlign: 'center', marginTop: 20 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  stat: { width: '31.5%', backgroundColor: '#172133', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center' },
  statValue: { color: '#78e2c3', fontSize: 28, fontWeight: '800' },
  statLabel: { color: '#a7b5c8', fontSize: 11, marginTop: 4, textAlign: 'center' },
  barTrack: { height: 10, borderRadius: 5, backgroundColor: '#2a3a52', marginTop: 4, overflow: 'hidden' },
  barNum: { color: '#a7b5c8', fontSize: 10, marginBottom: 2 },
  dayCell: { width: '14.2857%', height: 56, padding: 2 },
  dayInner: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dayNum: { color: '#edf1f8', fontSize: 16, fontWeight: '600' },
  dayDots: { color: '#78e2c3', fontSize: 12, lineHeight: 14 },
  capture: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, backgroundColor: '#0c1220' },
  nav: { flexDirection: 'row', padding: 8, backgroundColor: '#111a2b' },
  navItem: { flex: 1, paddingVertical: 18, borderRadius: 14 },
  navActive: { backgroundColor: '#243b39' },
  navText: { color: '#92a2b9', textAlign: 'center', fontSize: 14, fontWeight: '600' },
  bubble: { position: 'absolute', left: 0, top: 0, width: BUB, height: BUB, borderRadius: BUB / 2, backgroundColor: '#78e2c3', alignItems: 'center', justifyContent: 'center', zIndex: 50, elevation: 8, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  bubbleText: { color: '#10241f', fontSize: 17, fontWeight: '900' },
  bubbleBar: { position: 'absolute', right: 12, backgroundColor: '#172133', borderRadius: 24, paddingTop: 12, paddingLeft: 12, paddingRight: 4, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', zIndex: 40, elevation: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: '#0f1828', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  sheetSwitch: { flexDirection: 'row', padding: 8, paddingBottom: 24, backgroundColor: '#111a2b' },
  switchBtn: { flex: 1, paddingVertical: 18, borderRadius: 14 },
});
