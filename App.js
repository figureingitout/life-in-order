import 'react-native-url-polyfill/auto';
import { setThemeMode as applyMode } from './src/theme';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, Pressable, ScrollView, StatusBar, ActivityIndicator, KeyboardAvoidingView, RefreshControl, Platform, Linking, Modal, AppState, PanResponder, Animated, Alert, Keyboard, Switch, useWindowDimensions, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Q, qOf, WEEKDAYS, MONTHS, toStr, fromStr, addDays, niceDate, shortDate, clamp, hhmm, rangeStr, fmtTime, endOf, durLabel, SLOTS, slotMin, slotText } from './src/util';
import { s } from './src/styles';
import { Input, Btn, Segmented } from './src/ui';
import Report from './src/Report';
import TabBar from './src/TabBar';
import Settings, { mergeHours, dayWin, isAvail } from './src/Settings';
import Recorder from './src/Recorder';
import SwipeSheet from './src/SwipeSheet';
import SwipeRow from './src/SwipeRow';
import DrawEditor from './src/Draw';
import TodayScreen from './src/TodayScreen';
import { TimeWheels, LengthWheel } from './src/Wheel';
import { AIPanel, FeedbackPanel, SiriPanel } from './src/Panels';
import VersionHistory, { VersionList, VERSION } from './src/Changelog';
import PageTabs from './src/PageTabs';
import { useUndo, UndoBar } from './src/undo';
import ErrorBoundary from './src/ErrorBoundary';
import { syncAlerts, endedNoOutcome } from './src/Alerts';
import DatePick from './src/DatePick';
import Search from './src/Search';
import { guessMode, askKind, readFeedback } from './src/ask';
import { REPEATS, kindOf, ruleFor, nextDate, nextAfter, copyTo, lastOf, missing } from './src/repeat';
import RecClock from './src/RecClock';
import { easeLists } from './src/motion';
import { buzzPick, buzzTap, buzzLift, buzzDone } from './src/haptics';
import { isOffline, keepForLater, waitingCount, sendWaiting, saveDraft, clearDraft, readDraft } from './src/outbox';

const KEY_STORE = 'life_in_order_gemini_key';
const CAP_STORE = 'life_in_order_capacity';
const HRS_STORE = 'life_in_order_hours';
const THEME_STORE = 'life_in_order_theme';
const SUPABASE_URL = 'https://xysxvehorhzhcdvpwfhq.supabase.co';
const supabase = createClient(
  SUPABASE_URL,
  'sb_publishable_JJzQJmTJjSoTWl4y209OWg_uwmXjYOl',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

const IMPS = [['normal', 'Normal', '#b8c5d8'], ['important', 'Important', '#ffd180'], ['critical', 'Critical', '#ff6b6b']];
const PREPS = [[0, 'None'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [240, 'Half day'], [480, 'Full day']];
const PREP_SHORT = [[0, 'None'], [30, '30m'], [60, '1h'], [120, '2h'], [240, '4h'], [480, '8h']];
const prepText = m => (PREPS.find(p => p[0] === m) || [m, m + ' min'])[1];
const impText = v => (v === 'critical' ? 'Critical' : v === 'important' ? 'Important' : '');
const statusTag = v => (v === 'completed' ? ' - Completed' : v === 'missed' ? ' - Missed' : '');

// Supabase sends at most 1,000 rows at a time, so ask for the next batch until there are no more.
const PAGE = 1000;
const fetchAll = async query => {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const r = await query().range(from, from + PAGE - 1);
    if (r.error) return r;
    rows.push(...r.data);
    if (r.data.length < PAGE) return { data: rows, error: null };
  }
};

const BAR_MODES = [
  { id: 'add', label: 'Add', go: 'Add' },
  { id: 'find', label: 'Search', go: 'Search' },
  { id: 'ask', label: 'Ask AI', go: 'Ask' },
  { id: 'feedback', label: 'Feedback', go: 'Send' },
];
// The one bar for adding, searching, asking and sending feedback. It guesses which one, and the choices above it change that.
function CaptureBar({ busy, draft, onSubmit, nav }) {
  const [text, setText] = useState(draft.current);
  const [picked, setPicked] = useState(null);
  const [focus, setFocus] = useState(false);
  const blurT = useRef(null);
  useEffect(() => () => clearTimeout(blurT.current), []);
  const has = !!text.trim();
  const mode = picked || guessMode(text);
  const change = v => {
    draft.current = v;
    setText(v);
    if (!v.trim()) setPicked(null);
  };
  const submit = () => {
    const v = text;
    if (busy || (!v.trim() && !picked) || (!v.trim() && mode === 'add')) return;
    draft.current = '';
    setText('');
    setPicked(null);
    onSubmit(v.trim(), mode);
  };
  const pick = id => {
    // With nothing typed, Search and Ask AI open straight away.
    if (!has && id !== 'add') {
      setPicked(null);
      return onSubmit('', id);
    }
    return setPicked(id);
  };
  return (
    <View>
      {(focus || has) && !busy && (
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, backgroundColor: '#0c1220' }}>
          {BAR_MODES.map(m => (
            <Pressable key={m.id} onPress={() => pick(m.id)} accessibilityRole='button' accessibilityState={{ selected: mode === m.id }} style={{ flex: 1, marginRight: m.id === 'feedback' ? 0 : 6 }}>
              <View style={{ minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: mode === m.id ? '#78e2c3' : '#172133' }}>
                <Text style={{ color: mode === m.id ? '#10241f' : '#b8c5d8', fontSize: 14, fontWeight: '700' }}>{m.label}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <View style={s.capture}>
        <Input
          style={[s.input, { flex: 1, minWidth: 0, marginBottom: 0, marginRight: busy || has || nav ? 8 : 0 }]}
          placeholder={busy ? 'Sorting...' : 'Add, search or ask'}
          placeholderTextColor='#8693a8'
          value={text}
          onChangeText={change}
          onFocus={() => { clearTimeout(blurT.current); setFocus(true); }}
          onBlur={() => { blurT.current = setTimeout(() => setFocus(false), 250); }}
          onSubmitEditing={submit}
          returnKeyType={mode === 'find' ? 'search' : 'done'}
          editable={!busy}
        />
        {busy ? <ActivityIndicator color='#78e2c3' style={{ marginRight: 8 }} /> : has ? <Btn solid label={BAR_MODES.find(m => m.id === mode).go} onPress={submit} /> : null}
        {!busy && !has && nav}
      </View>
    </View>
  );
}

function AppMain() {
  const scrollRef = useRef(null);
  const recScrollRef = useRef(null);
  const planRef = useRef(null);
  const scrolledRef = useRef(false);
  const legacyRef = useRef(false);
  const { height: winH, width: winW } = useWindowDimensions();
  const [session, setSession] = useState(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [tab, setTab] = useState('Today');
  const [page, setPage] = useState('plan');
  const [notesView, setNotesView] = useState('notes');
  const [viewOff, setViewOff] = useState(0);
  const [overdueOpen, setOverdueOpen] = useState(false);
  const [themeMode, setThemeModeState] = useState('dark');
  const sysScheme = useColorScheme();
  const effMode = themeMode === 'system' ? (sysScheme === 'light' ? 'light' : 'dark') : themeMode;
  applyMode(effMode);
  const tabRef = useRef('Today');
  const pageRef = useRef('plan');
  const recRef = useRef(false);
  const recLive = useRef(false);
  const viewRef = useRef('notes');
  const dragRef = useRef(false);
  const editRef = useRef(false);
  tabRef.current = tab;
  pageRef.current = page;
  recRef.current = tab === 'Today' && page === 'notes' && notesView === 'record';
  viewRef.current = notesView;
  const slideX = useRef(new Animated.Value(0)).current;
  const winWRef = useRef(winW);
  winWRef.current = winW;
  const dirOf = dx => {
    const t = tabRef.current;
    if (t !== 'Today') return null;
    if (dx < 0) {
      if (pageRef.current === 'plan') return 'toNotes';
      if (pageRef.current === 'notes' && viewRef.current === 'notes' && !editRef.current) return 'toRecord';
      if (pageRef.current === 'notes' && viewRef.current === 'record') return 'toPhotos';
      return null;
    }
    if (pageRef.current === 'notes') return viewRef.current === 'photos' ? 'toRecordView' : viewRef.current === 'record' ? 'toNotesView' : 'toPlan';
    return null;
  };
  const doSwipe = kind => {
    if (kind === 'toNotes') {
      setNotesView('notes');
      setPage('notes');
    } else if (kind === 'toRecord') {
      setNotesView('record');
    } else if (kind === 'toPhotos') {
      setNotesView('photos');
    } else if (kind === 'toRecordView') {
      setNotesView('record');
    } else if (kind === 'toNotesView') {
      setNotesView('notes');
    } else if (kind === 'toPlan') {
      setPage('plan');
    }
  };
  const swipe = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => !dragRef.current && Math.abs(g.dx) > 30 && Math.abs(g.dx) > Math.abs(g.dy) * 2 && !!dirOf(g.dx),
      onPanResponderMove: (_e, g) => {
        if (dragRef.current) return;
        if (dirOf(g.dx)) slideX.setValue(g.dx * 0.85);
      },
      onPanResponderRelease: (_e, g) => {
        const kind = dragRef.current ? null : dirOf(g.dx);
        if (!kind || Math.abs(g.dx) < 70) {
          Animated.spring(slideX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
          return;
        }
        const out = g.dx < 0 ? -winWRef.current : winWRef.current;
        Animated.timing(slideX, { toValue: out, duration: 120, useNativeDriver: true }).start(() => {
          doSwipe(kind);
          slideX.setValue(-out);
          Animated.timing(slideX, { toValue: 0, duration: 170, useNativeDriver: true }).start();
        });
      },
      onPanResponderTerminate: () => {
        Animated.spring(slideX, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      },
    })
  ).current;
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [pins, setPins] = useState([]);
  const [pinText, setPinText] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
  const [editPin, setEditPin] = useState(null);
  const [drawFor, setDrawFor] = useState(null);
  const [topPick, setTopPick] = useState(false);
  const [noteTick, setNoteTick] = useState(0);
  const [noteEditing, setNoteEditing] = useState(false);
  const [recTick, setRecTick] = useState(0);
  const [stopTick, setStopTick] = useState(0);
  const [recState, setRecState] = useState({ rec: false });
  const recClock = useRef({ secs: 0, show: null });
  const onRecState = useCallback(({ rec, secs }) => {
    recClock.current.secs = secs;
    if (recClock.current.show) recClock.current.show(secs);
    setRecState(c => (c.rec === rec ? c : { rec }));
  }, []);
  recLive.current = recState.rec;
  const [drag, setDrag] = useState(null);
  const dragPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  dragRef.current = !!drag;
  editRef.current = noteEditing;
  const [dropMsg, setDropMsg] = useState('');
  const tileRefs = useRef({});
  const tileRects = useRef({});
  const dragTask = useRef(null);
  const measureAt = useRef(0);
  const alertedRef = useRef(false);
  const [cap, setCap] = useState(8);
  const [hrs, setHrsState] = useState(() => mergeHours(null));
  const [routineLog, setRoutineLog] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [feedToken, setFeedToken] = useState(null);
  const [siriToken, setSiriToken] = useState(null);
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [area, setArea] = useState('Personal');
  const capDraft = useRef('');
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

  const [sheet, setSheet] = useState(null);
  const [verOpen, setVerOpen] = useState(false);
  const [fbKind, setFbKind] = useState('idea');
  const [fbText, setFbText] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbMsg, setFbMsg] = useState('');

  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiAnswer, setAiAnswer] = useState(null);
  const [aiOut, setAiOut] = useState([]);
  const [aiPlan, setAiPlan] = useState([]);
  const [aiRoutines, setAiRoutines] = useState([]);
  const [geminiKey, setGeminiKey] = useState('');
  const [keyDraft, setKeyDraft] = useState('');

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
      const n = Number(v);
      if (v && n >= 0.5 && n <= 24) setCap(n);
    });
    AsyncStorage.getItem(HRS_STORE).then(v => {
      if (!v) return;
      try {
        setHrsState(mergeHours(JSON.parse(v)));
      } catch (e) {}
    });
    AsyncStorage.getItem(THEME_STORE).then(v => {
      if (v === 'light' || v === 'dark' || v === 'system') setThemeModeState(v);
    });
  }, []);

  useEffect(() => {
    scrolledRef.current = false;
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      scrollRef.current.scrollTo({ y: 0, animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [tab, sel, page, notesView, calSel, viewOff]);

  // Background saves. A change shows on screen first, then saves in order. A failed save is put back.
  const pendRef = useRef(0);
  const seqRef = useRef(0);
  const staleRef = useRef(false);
  const queueRef = useRef(Promise.resolve());
  const loadRef = useRef(null);
  const savingRef = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const overRef = useRef(null);
  const pendDate = useRef(null);
  const [extra, setExtra] = useState({ repeat: false, client: false });
  const toppingUp = useRef(false);
  const [waiting, setWaiting] = useState(0);

  const load = useCallback(async () => {
    const seq = seqRef.current;
    const [t, n, r, c, f, sr, pn, lg, ev] = await Promise.all([
      fetchAll(() => supabase.from('life_tasks').select('*').order('created_at').order('id')),
      supabase.from('life_inbox').select('*').order('created_at'),
      supabase.from('life_routines').select('*, life_routine_steps(*)').order('created_at'),
      supabase.from('life_corrections').select('*').order('created_at', { ascending: false }).limit(30),
      supabase.from('life_feed_tokens').select('token').maybeSingle(),
      supabase.from('life_siri_tokens').select('token').maybeSingle(),
      fetchAll(() => supabase.from('life_notes').select('*').order('created_at').order('id')),
      supabase.from('life_routine_log').select('*').order('completed_at', { ascending: false }).limit(1000),
      fetchAll(() => supabase.from('life_events').select('*').order('event_date').order('id')),
    ]);
    if (pendRef.current > 0 || seq !== seqRef.current) {
      // Something was changed while this was loading, so these lists are already out of date.
      if (pendRef.current > 0) staleRef.current = true;
      else return loadRef.current();
      return undefined;
    }
    const bad = t.error || n.error || r.error || c.error || f.error || sr.error || pn.error || lg.error || ev.error;
    if (!t.error) setTasks(t.data);
    if (!n.error) setNotes(n.data);
    if (!c.error) setCorrections(c.data);
    if (!ev.error) setEvents(ev.data);
    if (!pn.error) setPins(pn.data);
    if (!lg.error) setRoutineLog(lg.data);
    if (!f.error) setFeedToken(f.data ? f.data.token : null);
    if (!sr.error) setSiriToken(sr.data ? sr.data.token : null);
    if (!r.error) {
      setRoutines(
        r.data.map(x => ({
          ...x,
          steps: (x.life_routine_steps || []).slice().sort((a, b) => a.position - b.position),
        }))
      );
    }
    setErr(bad ? bad.message : '');
    return undefined;
  }, []);
  loadRef.current = load;

  const quick = async (apply, save, putBack) => {
    seqRef.current += 1;
    pendRef.current += 1;
    setErr('');
    easeLists();
    apply();
    const job = queueRef.current.then(save).catch(e => ({ error: { message: String((e && e.message) || e) } }));
    queueRef.current = job;
    const r = await job;
    pendRef.current -= 1;
    if (r && r.error) {
      easeLists();
      putBack();
    }
    if (pendRef.current === 0 && staleRef.current) {
      staleRef.current = false;
      await load();
    }
    if (r && r.error) setErr('Could not save: ' + r.error.message);
    return r || {};
  };
  // Change some fields on rows we already have. extra shows on screen only, until the saved rows come back.
  const patchRows = (table, setList, list, ids, fields, extra) => {
    const before = list.filter(x => ids.includes(x.id));
    const keys = Object.keys({ ...fields, ...extra });
    return quick(
      () => setList(c => c.map(x => (ids.includes(x.id) ? { ...x, ...fields, ...extra } : x))),
      async () => {
        const r = await supabase.from(table).update(fields).in('id', ids).select();
        if (!r.error && r.data && pendRef.current === 1) setList(c => c.map(x => r.data.find(y => y.id === x.id) || x));
        return r;
      },
      () => setList(c => c.map(x => {
        const old = before.find(y => y.id === x.id);
        if (!old) return x;
        const out = { ...x };
        keys.forEach(k => { out[k] = old[k]; });
        return out;
      }))
    );
  };
  const dropRow = (table, setList, list, id) => {
    const old = list.find(x => x.id === id);
    buzzTap();
    return quick(
      () => setList(c => c.filter(x => x.id !== id)),
      () => supabase.from(table).delete().eq('id', id),
      () => { if (old) setList(c => (c.some(x => x.id === id) ? c : c.concat(old))); }
    );
  };
  const addRow = (setList, row) => {
    easeLists();
    setList(c => (c.some(x => x.id === row.id) ? c : c.concat(row)));
  };
  const patchTask = (id, fields, extra) => patchRows('life_tasks', setTasks, tasks, [id], fields, extra);
  const patchEvent = (id, fields) => patchRows('life_events', setEvents, events, [id], fields);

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
    try {
      const r = await p;
      if (r.error) setErr(r.error.message);
      else await load();
      return r;
    } catch (e) {
      setErr(String((e && e.message) || e));
      return { error: e };
    }
  };

  const undo = useUndo({ supabase, load, settle: () => queueRef.current, setErr, setDropMsg, recLive });

  useEffect(() => {
    if (!session) return undefined;
    const t = setTimeout(() => {
      syncAlerts(events, tasks);
    }, 1500);
    return () => clearTimeout(t);
  }, [session, events, tasks]);

  useEffect(() => {
    if (!session || alertedRef.current || events.length === 0) return;
    alertedRef.current = true;
    const missed = endedNoOutcome(events);
    if (missed.length === 0) return;
    Alert.alert(
      missed.length === 1 ? '1 appointment needs an outcome' : missed.length + ' appointments need an outcome',
      missed.slice(0, 3).map(e => e.title).join('\n') + (missed.length > 3 ? '\n...' : '') + '\n\nOpen Today and tap Review to mark each one Completed or Missed.'
    );
  }, [session, events]);

  const uid = session ? session.user.id : null;
  const insertTask = row => supabase.from('life_tasks').insert(row).select().single();
  // Adds one task. With no connection it is kept on this phone and sent later.
  const safeAddTask = async row => {
    let r;
    try {
      r = await insertTask(row);
    } catch (e) {
      r = { error: { message: String((e && e.message) || e) } };
    }
    if (!r.error) {
      addRow(setTasks, r.data);
      return true;
    }
    if (!isOffline(r.error)) {
      setErr(r.error.message);
      return false;
    }
    await keepForLater(uid, row);
    setWaiting(await waitingCount(uid));
    return true;
  };
  const flushRef = useRef(null);
  flushRef.current = async () => {
    if (!uid || !(await waitingCount(uid))) return setWaiting(0);
    const r = await sendWaiting(uid, insertTask);
    r.saved.forEach(row => addRow(setTasks, row));
    if (r.refused) setErr('A saved task could not be sent: ' + r.refused);
    setWaiting(await waitingCount(uid));
  };
  useEffect(() => {
    if (!uid) return undefined;
    flushRef.current();
    const t = setInterval(() => flushRef.current(), 30000);
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') flushRef.current();
    });
    readDraft(uid).then(d => {
      if (!d) return;
      pendDate.current = d.date;
      setPending(c => c || d.text);
      setCapMsg('This was not saved last time. Pick a box to keep it.');
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [uid]);

  const refresh = async () => {
    setRefreshing(true);
    setReloadTick(n => n + 1);
    await load();
    if (flushRef.current) await flushRef.current();
    setRefreshing(false);
  };
  const refreshEl = <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor='#78e2c3' />;

  // Repeating items and client labels need extra columns. Hide them until those exist.
  useEffect(() => {
    if (!uid) return;
    const has = async (table, cols) => !(await supabase.from(table).select(cols).limit(1)).error;
    (async () => {
      const r = await Promise.all([has('life_tasks', 'repeat'), has('life_events', 'repeat,series_id'), has('life_tasks', 'client'), has('life_events', 'client')]);
      setExtra({ repeat: r[0] && r[1], client: r[2] && r[3] });
    })().catch(() => {});
  }, [uid]);

  // Keep repeating appointments on the calendar for the coming weeks.
  useEffect(() => {
    if (!extra.repeat || toppingUp.current || pendRef.current > 0) return;
    const rows = missing(events, toStr(new Date()));
    if (rows.length === 0) return;
    toppingUp.current = true;
    (async () => {
      const r = await supabase.from('life_events').insert(rows).select();
      if (r.error) return setErr('Could not add the repeating appointments: ' + r.error.message);
      setEvents(c => c.concat(r.data.filter(x => !c.some(y => y.id === x.id))));
      toppingUp.current = false;
      return undefined;
    })().catch(() => {});
  }, [events, extra.repeat]);

  // Ends a repeating appointment. Later ones that have no outcome are removed, past ones stay.
  const endSeries = (e, withThis) => {
    const later = events.filter(x => x.series_id === e.series_id && !x.status && x.id !== e.id && x.event_date > e.event_date);
    const gone = later.map(x => x.id).concat(withThis ? [e.id] : []);
    const before = events.filter(x => x.series_id === e.series_id);
    return quick(
      () => setEvents(c => c.filter(x => !gone.includes(x.id)).map(x => (x.series_id === e.series_id ? { ...x, repeat: null } : x))),
      async () => {
        const u = await supabase.from('life_events').update({ repeat: null }).eq('series_id', e.series_id);
        if (u.error || gone.length === 0) return u;
        return supabase.from('life_events').delete().in('id', gone);
      },
      () => setEvents(c => c.filter(x => x.series_id !== e.series_id).concat(before))
    );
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
    safeAddTask({ title, quadrant: qid, area }).then(ok => { if (!ok) setText(c => c || title); });
  };
  const toggle = t => {
    if (t.done) buzzTap();
    else buzzDone();
    const next = !t.done && t.repeat && t.due_date ? nextAfter(t.due_date, t.repeat, toStr(new Date())) : null;
    const saved = patchTask(t.id, { done: !t.done, ...(next ? { repeat: null } : {}) }, { completed_at: t.done ? null : new Date().toISOString() });
    if (next) {
      saved.then(r => {
        if (r.error) return;
        const row = { due_date: next };
        ['title', 'quadrant', 'area', 'start_time', 'duration_min', 'importance', 'prep_min', 'client', 'repeat'].forEach(k => { if (t[k] != null) row[k] = t[k]; });
        safeAddTask(row);
      });
    }
    return saved;
  };
  const remove = id => {
    undo.stash('task', tasks.find(t => t.id === id));
    return dropRow('life_tasks', setTasks, tasks, id);
  };
  const removeOne = async e => {
    if (e.repeat && e.series_id) {
      const tail = lastOf(events, e.series_id);
      // Deleting the last one on the calendar: add the one after it first, so the repeat carries on and skips this date.
      if (tail && tail.id === e.id) {
        const r = await supabase.from('life_events').insert(copyTo(e, nextDate(e.event_date, e.repeat))).select().single();
        if (r.error) return setErr('Could not delete it: ' + r.error.message);
        addRow(setEvents, r.data);
      }
    }
    undo.stash('event', e);
    return dropRow('life_events', setEvents, events, e.id);
  };
  const removeEvent = id => {
    const e = events.find(x => x.id === id);
    if (!e) return undefined;
    if (!e.repeat || !e.series_id) return removeOne(e);
    Alert.alert('Delete repeating appointment?', e.title, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Only this one', onPress: () => removeOne(e) },
      { text: 'This and all later ones', style: 'destructive', onPress: () => endSeries(e, true) },
    ]);
    return undefined;
  };
  const setDue = (id, str) => {
    setDateFor(null);
    return patchTask(id, { due_date: str, ...(str ? {} : { start_time: null, duration_min: null }) });
  };

  const addPin = () => {
    const body = pinText.trim();
    if (!body) return;
    setPinText('');
    setPinOpen(false);
    run(supabase.from('life_notes').insert({ body }));
  };
  const removePin = id => dropRow('life_notes', setPins, pins, id);
  const savePin = async () => {
    const ep = editPin;
    if (!ep) return;
    const body = ep.text.trim();
    if (!body) return setErr('A note cannot be empty. Use Clear to remove it.');
    setEditPin(null);
    await run(supabase.from('life_notes').update({ body }).eq('id', ep.id));
  };
  const saveDrawing = async str => {
    const d = drawFor;
    setDrawFor(null);
    if (!d) return;
    if (!str) {
      if (d.id) await removePin(d.id);
      return;
    }
    if (d.id) await run(supabase.from('life_notes').update({ drawing: str }).eq('id', d.id));
    else await run(supabase.from('life_notes').insert({ body: 'Drawing', drawing: str }));
  };
  const saveTheme = v => {
    setThemeModeState(v);
    AsyncStorage.setItem(THEME_STORE, v);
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
    const r = await patchTask(t.id, { quadrant: q, area: a, ai_quadrant: null, ai_area: null });
    if (!r.error) await logCorrection(t, q, a);
  };

  const notSaved = (body, silent, error) => {
    if (silent) setErr(error.message);
    else {
      setPending(body);
      setCapMsg('Could not save it: ' + error.message + ' Pick a box to try again.');
    }
    return false;
  };
  const captureList = async (body, count, silent, forcedDate) => {
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    setPlacedDateOpen(false);
    if (!silent) {
      pendDate.current = forcedDate || null;
      await saveDraft(uid, body, forcedDate);
    }
    const now = new Date();
    const opts = { body: { mode: 'sort', text: body, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await supabase.functions.invoke('ai-sort', opts);
    const list = data && Array.isArray(data.suggestions) ? data.suggestions.filter(x => x && x.title && x.quadrant) : [];
    if (error || !data || data.error || list.length === 0) {
      setCapBusy(false);
      if (!silent) {
        setPending(body);
        setCapMsg((data && data.detail ? data.detail : 'The AI could not sort that list right now.') + ' Pick a box yourself.');
      }
      return false;
    }
    const rows = list.map(x => ({
      title: x.title,
      quadrant: x.quadrant,
      area: x.area || 'Personal',
      due_date: forcedDate || x.due_date || null,
      ai_quadrant: x.quadrant,
      ai_area: x.area || 'Personal',
    }));
    const ins = await supabase.from('life_tasks').insert(rows);
    setCapBusy(false);
    if (ins.error) return notSaved(body, silent, ins.error);
    if (!silent) clearDraft();
    setPlaced(null);
    setDropMsg('Added ' + rows.length + (rows.length === 1 ? ' task' : ' tasks') + (rows.length < count ? ' from ' + count + ' lines' : ''));
    setTimeout(() => setDropMsg(''), 3500);
    await load();
    return true;
  };

  const captureNote = async (raw, silent, forcedDate) => {
    const body = (raw || '').trim();
    if (!body) return false;
    const itemCount = body.split('\n').map(l => l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/, '').trim()).filter(Boolean).length;
    if (itemCount > 1) return captureList(body, itemCount, silent, forcedDate);
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    setPlacedDateOpen(false);
    if (!silent) {
      pendDate.current = forcedDate || null;
      await saveDraft(uid, body, forcedDate);
    }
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
    if (data.kind === 'appointment' && due) {
      const imp = data.importance === 'critical' || data.importance === 'important' ? data.importance : null;
      const evIns = await supabase.from('life_events').insert({
        title: data.title || body,
        event_date: due,
        start_time: data.start_time || null,
        duration_min: data.duration_min || 60,
        importance: imp,
        prep_min: imp && data.prep_min > 0 ? data.prep_min : null,
      });
      setCapBusy(false);
      if (evIns.error) return notSaved(body, silent, evIns.error);
      if (!silent) clearDraft();
      setPlaced(null);
      setDropMsg('Added appointment: ' + (data.title || body) + ' - ' + niceDate(due) + (data.start_time ? ' at ' + rangeStr(data.start_time, data.duration_min || 60) : ''));
      setTimeout(() => setDropMsg(''), 4500);
      await load();
      return true;
    }
    const ins = await supabase
      .from('life_tasks')
      .insert({ title: data.title || body, quadrant: data.quadrant, area: data.area, due_date: due, ai_quadrant: data.quadrant, ai_area: data.area })
      .select()
      .single();
    setCapBusy(false);
    if (ins.error) return notSaved(body, silent, ins.error);
    if (!silent) clearDraft();
    setPlaced({ id: ins.data.id, title: ins.data.title, q: data.quadrant, a: data.area, aiQ: data.quadrant, aiA: data.area, reason: data.reason || '', corrId: null, due });
    addRow(setTasks, ins.data);
    load();
    return true;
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
    const ok = await safeAddTask({ title, quadrant: qid, area: 'Personal', due_date: pendDate.current });
    if (ok) clearDraft();
    else setPending(title);
  };

  const adjustPlaced = async (q, a) => {
    const p = placed;
    if (!p) return;
    setPlaced({ ...p, q, a });
    const upd = await patchTask(p.id, { quadrant: q, area: a, ai_quadrant: null, ai_area: null });
    if (upd.error) return setPlaced(p);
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
    setPlaced(c => (c && c.id === p.id ? { ...c, corrId } : c));
  };
  const setPlacedDue = async str => {
    const p = placed;
    if (!p) return;
    setPlacedDateOpen(false);
    setPlaced({ ...p, due: str });
    await patchTask(p.id, { due_date: str });
  };
  const undoPlaced = async () => {
    const p = placed;
    if (!p) return;
    setPlaced(null);
    await dropRow('life_tasks', setTasks, tasks, p.id);
    if (p.corrId) await supabase.from('life_corrections').delete().eq('id', p.corrId);
  };
  const completePlaced = async () => {
    const p = placed;
    if (!p) return;
    setPlaced(null);
    await patchTask(p.id, { done: true }, { completed_at: new Date().toISOString() });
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
  const markStep = (id, done) => setRoutines(c => c.map(r => ({ ...r, steps: r.steps.map(x => (x.id === id ? { ...x, done } : x)) })));
  const toggleStep = (st, r) => quick(() => markStep(st.id, !st.done), () => saveStep(st, r), () => markStep(st.id, st.done));
  const saveStep = async (st, r) => {
    if (!st.done) {
      await supabase.from('life_routine_log').insert({ routine_id: r.id, step_id: st.id, routine_title: r.title, step_title: st.title });
    } else {
      const l = await supabase.from('life_routine_log').select('id').eq('step_id', st.id).order('completed_at', { ascending: false }).limit(1);
      if (l.data && l.data[0]) await supabase.from('life_routine_log').delete().eq('id', l.data[0].id);
    }
    const res = await supabase.from('life_routine_steps').update({ done: !st.done }).eq('id', st.id);
    staleRef.current = true;
    return res;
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
  const setHrs = v => {
    setHrsState(v);
    AsyncStorage.setItem(HRS_STORE, JSON.stringify(v));
  };

  const measureTiles = () => {
    Q.forEach(q => {
      const r = tileRefs.current[q.id];
      if (r && r.measureInWindow) {
        r.measureInWindow((x, y, w, h) => {
          tileRects.current[q.id] = { x, y, w, h };
        });
      }
    });
  };
  const hitTile = (px, py) => {
    for (let i = 0; i < Q.length; i++) {
      const r = tileRects.current[Q[i].id];
      if (r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return Q[i].id;
    }
    return null;
  };
  const makeTask = (t, qid) => {
    if (!t || !qid) return;
    setDropMsg('Added to ' + qOf(qid).action);
    setTimeout(() => setDropMsg(''), 2500);
    safeAddTask({ title: t, quadrant: qid, area: 'Personal' });
  };
  const onDragStart = (t, task) => {
    buzzLift();
    overRef.current = null;
    dragTask.current = task || null;
    setDrag({ text: t, moved: false, over: null });
    const sc = recRef.current ? recScrollRef : scrollRef;
    if (sc.current) sc.current.scrollTo({ y: 0, animated: false });
    setTimeout(measureTiles, 150);
  };
  const onDragMove = (x, y) => {
    const over = hitTile(x, y);
    if (over !== overRef.current) {
      overRef.current = over;
      if (over) buzzPick();
    }
    dragPos.setValue({ x: Math.max(8, Math.min(winW - 188, x - 90)), y: Math.max(8, y - 70) });
    setDrag(d => (!d || (d.moved && d.over === over) ? d : { ...d, moved: true, over }));
    const nowMs = Date.now();
    if (nowMs - measureAt.current > 200) {
      measureAt.current = nowMs;
      measureTiles();
    }
  };
  const onDragEndCore = (x, y, t) => {
    const over = x >= 0 ? hitTile(x, y) : null;
    const tk = dragTask.current;
    dragTask.current = null;
    setDrag(null);
    if (!over) return;
    if (tk) {
      if (over !== tk.quadrant) {
        adjust(tk, over, tk.area);
        setDropMsg('Moved to ' + qOf(over).action);
        setTimeout(() => setDropMsg(''), 2500);
      }
      return;
    }
    if (!t) return;
    makeTask(t, over);
  };

  const onDragEnd = (x, y, t) => {
    const hitNow = x >= 0 ? hitTile(x, y) : null;
    onDragEndCore(x, y, t);
    return !!hitNow;
  };

  // Asks a question about everything in the app. The answer is only text, nothing is changed.
  const askAnswer = async text => {
    const q = text.trim();
    if (!q) return undefined;
    setAiBusy(true);
    setAiErr('');
    setAiAnswer(null);
    setAiOut([]);
    setAiPlan([]);
    setAiRoutines([]);
    setAiSummary('');
    const now = new Date();
    const opts = { body: { text: q, today: toStr(now), weekday: WEEKDAYS[now.getDay()], time: hhmm(now.getHours(), now.getMinutes()), tz: now.getTimezoneOffset() } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await supabase.functions.invoke('ai-ask', opts);
    setAiBusy(false);
    if (data && data.answer) return setAiAnswer({ q, text: data.answer, items: Array.isArray(data.items) ? data.items : [] });
    let j = data;
    if (error && error.context && error.context.json) {
      try { j = await error.context.json(); } catch (e) {}
    }
    if (j && j.error) return setAiErr(j.error + (j.detail ? ': ' + j.detail : ''));
    return setAiErr('Could not reach the AI. Check your connection and tap Ask to try again.');
  };
  const askAI = async (mode, said) => {
    const askText = said == null ? aiText : said;
    setAiBusy(true);
    setAiErr('');
    setAiAnswer(null);
    setAiOut([]);
    setAiPlan([]);
    setAiRoutines([]);
    setAiSummary('');
    const now = new Date();
    const todayS = toStr(now);
    const open = tasks.filter(t => !t.done).map(t => ({ task_id: t.id, title: t.title, quadrant: t.quadrant, area: t.area, due_date: t.due_date || null, start_time: t.start_time || null, duration_min: t.duration_min || null }));
    const todayEvents = events.filter(e => e.event_date === todayS).map(e => ({ title: e.title, start_time: e.start_time || null, duration_min: e.duration_min }));
    let body;
    if (mode === 'sort') body = { mode, text: askText };
    else if (mode === 'review') body = { mode, tasks: open };
    else if (mode === 'plan') {
      const w = dayWin(hrs, todayS);
      const hm = m => hhmm(Math.floor(m / 60), m % 60);
      const av = !w ? null : w.off ? { off: true } : { start: hm(w.start), end: hm(w.end), break_start: hrs.breaks ? hm(hrs.breakStart) : null, break_minutes: hrs.breaks ? hrs.breakLen : null };
      body = { mode, text: askText, tasks: open, events: todayEvents, available: av };
    } else body = { mode, text: askText, routines: routines.map(r => ({ title: r.title, steps: r.steps.map(x => x.title) })) };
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
    setFbMsg('');
    setSheet(which);
  };

  const tabSelect = key => {
    if (key === 'Today') return goToday();
    setTab(key);
    setSel(null);
    setTimeEdit(null);
    setNotesView('notes');
    setPage('plan');
  };
  const goToday = () => {
    setTab('Today');
    setSel(null);
    setTimeEdit(null);
    setNotesView('notes');
    setPage('plan');
    setViewOff(0);
  };

  const barStyle = 'light-content';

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
        <StatusBar barStyle={barStyle} />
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
  const otherArea = a => (a === 'Work' ? 'Personal' : 'Work');
  const feedUrl = feedToken ? SUPABASE_URL + '/functions/v1/calendar-feed?t=' + feedToken : '';
  const siriUrl = SUPABASE_URL + '/functions/v1/siri-capture';
  const nextHour = () => clamp(new Date().getHours() + 1, 0, 23);
  const pageLocked = tab === 'Today' && page === 'plan';
  const recVisible = tab === 'Recordings' || (tab === 'Today' && page === 'notes' && notesView === 'record');

  const shownDay = page === 'plan' ? addDays(today, viewOff) : today;
  const weekday = WEEKDAYS[fromStr(shownDay).getDay()];
  const dayHeading = (Math.abs(viewOff) > 1 && page === 'plan' ? '' : weekday.slice(0, 3) + ', ') + niceDate(shownDay);
  const dayTitle = shownDay === today ? 'Today' : shownDay === addDays(today, 1) ? 'Tomorrow' : shownDay === addDays(today, -1) ? 'Yesterday' : weekday;

  // Day / Notes / Audio / Photos row under the title
  const goTodayView = v => {
    setTab('Today');
    setSel(null);
    if (v === 'plan') {
      setPage('plan');
    } else {
      setPage('notes');
      setNotesView(v);
    }
  };
  const pickFound = (kind, x) => {
    setSearchOpen(false);
    if (kind !== 'task' && kind !== 'event') return goTodayView(kind);
    // Let search close first, so the next sheet can open.
    setTimeout(() => (kind === 'task' ? openTaskTime(x, true) : openEditEvent(x)), 450);
    return undefined;
  };
  // Opens something listed under an Ask AI answer.
  const pickAnswer = it => {
    const row = it.kind === 'task' ? tasks.find(t => t.id === it.id) : it.kind === 'event' ? events.find(e => e.id === it.id) : null;
    if ((it.kind === 'task' || it.kind === 'event') && !row) return setAiErr('That item is no longer in the app.');
    setSheet(null);
    return pickFound({ note: 'notes', recording: 'record', photo: 'photos' }[it.kind] || it.kind, row);
  };
  // Everything typed in the bar at the bottom comes through here.
  const barFeedback = async text => {
    if (!text) return openSheet('feedback');
    const fb = readFeedback(text);
    setDropMsg('Sending feedback...');
    const r = await supabase.from('life_feedback').insert({ kind: fb.kind, body: fb.body, screen: tab + (sel ? ' / ' + sel : ''), app_version: VERSION, last_error: err || null });
    if (r.error) {
      // Nothing typed is lost: it opens in the Feedback sheet, ready to send again.
      setDropMsg('');
      setFbKind(fb.kind);
      setFbText(fb.body);
      openSheet('feedback');
      return setFbMsg('Could not send: ' + r.error.message);
    }
    setDropMsg('Feedback sent. Thanks!');
    return setTimeout(() => setDropMsg(''), 3000);
  };
  const barSubmit = (text, mode) => {
    if (mode === 'add') return captureNote(text, false);
    Keyboard.dismiss();
    if (mode === 'feedback') return barFeedback(text);
    if (mode === 'find') {
      setSearchQ(text);
      return setSearchOpen(true);
    }
    setAiText(text);
    openSheet('ai');
    if (!text) return undefined;
    const kind = askKind(text);
    if (kind === 'answer') return askAnswer(text);
    if (openCount === 0) return setAiErr('You have no open tasks to plan or review yet.');
    return askAI(kind, text);
  };
  const micTap = () => {
    buzzLift();
    if (recState.rec) setStopTick(n => n + 1);
    else setRecTick(n => n + 1);
  };
  const micInk = recState.rec ? '#ffffff' : '#10241f';

  const topFor = d => tasks.filter(t => t.top_date === d);
  const toggleTop = t => {
    if (t.top_date === today) return patchTask(t.id, { top_date: null });
    if (topFor(today).length >= 3) return setErr('Top 3 is full. Remove one first.');
    return patchTask(t.id, { top_date: today });
  };
  const moveTasks = async (list, d) => {
    const ids = list.map(t => t.id);
    if (!ids.length) return;
    await patchRows('life_tasks', setTasks, tasks, ids, { due_date: d, start_time: null, duration_min: null });
  };

  const openTaskTime = (t, keepNoTime) => {
    setErr('');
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
      open: keepNoTime || t.start_time ? null : 'time',
      isNew: false,
      imp: t.importance || null,
      prep: t.prep_min || 0,
      repeat: kindOf(t.repeat),
      client: t.client || '',
    });
  };
  const openNewEvent = (h, d, m) => {
    setErr('');
    setTimeEdit({ key: 'new', kind: 'event', id: null, date: d || calSel, title: '', h: h == null ? nextHour() : h, m: m || 0, dur: 60, allDay: false, hadTime: false, isNew: true, imp: null, prep: 0, status: null, statusAt: null, repeat: 'none', client: '' });
  };
  const openEditEvent = e => {
    setErr('');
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
      imp: e.importance || null,
      prep: e.prep_min || 0,
      repeat: kindOf(e.repeat),
      client: e.client || '',
      status: e.status || null,
      statusAt: e.status_at || null,
    });
  };
  const saveTimeEdit = async () => {
    const te = timeEdit;
    if (!te) return;
    setErr('');
    if (!te.title.trim()) return setErr('Give it a title.');
    const start = te.allDay ? null : hhmm(te.h, te.m);
    const imp = te.imp && te.imp !== 'normal' ? te.imp : null;
    const prep = te.prep > 0 ? te.prep : null;
    const more = { ...(extra.repeat ? { repeat: ruleFor(te.repeat, te.date) } : {}), ...(extra.client ? { client: te.client.trim() || null } : {}) };
    if (te.kind === 'task') {
      setTimeEdit(null);
      const r = await patchTask(te.id, { title: te.title.trim(), start_time: start, duration_min: start ? te.dur : null, due_date: te.date, importance: imp, prep_min: prep, ...more });
      if (r.error) setTimeEdit(te);
    } else {
      const row = { title: te.title.trim(), event_date: te.date, start_time: start, duration_min: te.dur, importance: imp, prep_min: prep, status: te.status || null, status_at: te.status ? (te.statusAt || new Date().toISOString()) : null, ...more };
      const old = te.isNew ? null : events.find(x => x.id === te.id);
      if (extra.repeat) {
        const changed = kindOf(old && old.repeat) !== te.repeat;
        if (!changed && old) row.repeat = old.repeat;
        if (changed) row.series_id = te.repeat === 'none' ? null : 's' + Date.now() + Math.random().toString(36).slice(2, 8);
        if (changed && old && old.repeat && old.series_id) {
          setTimeEdit(null);
          const ended = await endSeries(old, false);
          if (ended.error) return setTimeEdit(te);
        }
      }
      if (!te.isNew) {
        setTimeEdit(null);
        const r = await patchEvent(te.id, row);
        if (r.error) setTimeEdit(te);
        return;
      }
      if (savingRef.current) return;
      savingRef.current = true;
      const r = await supabase.from('life_events').insert(row).select().single();
      savingRef.current = false;
      if (r.error) return setErr(r.error.message);
      setTimeEdit(null);
      addRow(setEvents, r.data);
    }
  };
  const clearTaskTime = async () => {
    const te = timeEdit;
    if (!te) return;
    setTimeEdit(null);
    await patchTask(te.id, { start_time: null, duration_min: null });
  };
  const deleteEvent = async () => {
    const te = timeEdit;
    if (!te || !te.id) return;
    setTimeEdit(null);
    // Let the sheet close first, so the question can show.
    setTimeout(() => removeEvent(te.id), 450);
  };
  const deleteTaskEdit = async () => {
    const te = timeEdit;
    if (!te || !te.id) return;
    setTimeEdit(null);
    undo.stash('task', tasks.find(t => t.id === te.id));
    await dropRow('life_tasks', setTasks, tasks, te.id);
  };
  const setEventStatus = (e, v) => patchEvent(e.id, { status: v, status_at: new Date().toISOString() });

  const renderTimeHeader = () => {
    const te = timeEdit;
    const ready = !!te.title.trim();
    const side = { minWidth: 76, minHeight: 44, justifyContent: 'center' };
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 16, marginTop: 4 }}>
        <Pressable onPress={() => setTimeEdit(null)} accessibilityRole='button' style={side}>
          <Text style={{ color: '#7ab8ff', fontSize: 17 }}>Cancel</Text>
        </Pressable>
        <Text numberOfLines={1} style={{ flex: 1, textAlign: 'center', color: '#f5f7fb', fontSize: 17, fontWeight: '700' }}>
          {te.kind === 'event' ? (te.isNew ? 'New appointment' : 'Edit appointment') : 'Edit task'}
        </Text>
        <Pressable onPress={saveTimeEdit} disabled={!ready} accessibilityRole='button' accessibilityState={{ disabled: !ready }} style={[side, { alignItems: 'flex-end', opacity: ready ? 1 : 0.4 }]}>
          <Text style={{ color: '#78e2c3', fontSize: 17, fontWeight: '700' }}>{te.isNew ? 'Add' : 'Save'}</Text>
        </Pressable>
      </View>
    );
  };

  const renderTimeEditor = () => {
    const te = timeEdit;
    const upd = p => setTimeEdit(c => ({ ...c, ...p }));
    const clients = extra.client ? [...new Set(tasks.concat(events).map(x => x.client).filter(Boolean))].sort().slice(0, 20) : [];
    const flip = k => {
      Keyboard.dismiss();
      easeLists();
      upd({ open: te.open === k ? null : k });
    };
    const group = { backgroundColor: '#172133', borderRadius: 14, paddingHorizontal: 14, marginBottom: 14 };
    const line = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 };
    const rule = { borderTopWidth: 1, borderTopColor: '#2a3a52' };
    const label = { color: '#edf1f8', fontSize: 17 };
    const head = [s.small, { marginBottom: 6, marginLeft: 4 }];
    const pickRow = (k, name, value, top) => (
      <Pressable onPress={() => flip(k)} accessibilityRole='button' accessibilityState={{ expanded: te.open === k }} style={[line, top && rule]}>
        <Text style={label}>{name}</Text>
        <Text style={{ color: te.open === k ? '#78e2c3' : '#7ab8ff', fontSize: 17, fontWeight: '600' }}>{value}</Text>
      </Pressable>
    );
    const pickStatus = v => upd(te.status === v ? { status: null, statusAt: null } : { status: v, statusAt: new Date().toISOString() });
    const dayName = te.date === today ? 'Today' : te.date === addDays(today, 1) ? 'Tomorrow' : WEEKDAYS[fromStr(te.date).getDay()].slice(0, 3);
    return (
      <View>
        {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
        <Input style={[s.input, { marginBottom: 14 }]} placeholder={te.kind === 'event' ? 'What is it? (for example, Dentist)' : 'Task'} placeholderTextColor='#8693a8' value={te.title} onChangeText={v => upd({ title: v })} returnKeyType='done' />

        <View style={group}>
          {pickRow('date', 'Date', dayName + ', ' + niceDate(te.date), false)}
          {te.open === 'date' && (
            <View style={{ paddingBottom: 10 }}>
              <DatePick calendarOnly today={today} current={te.date} onPick={d => upd({ date: d, open: null })} />
            </View>
          )}
          <View style={[line, rule]}>
            <Text style={label}>{te.kind === 'event' ? 'All day' : 'No set time'}</Text>
            <Switch value={te.allDay} onValueChange={v => upd({ allDay: v, open: null })} trackColor={{ true: '#34c759' }} />
          </View>
          {!te.allDay && pickRow('time', 'Starts', fmtTime(hhmm(te.h, te.m)), true)}
          {!te.allDay && te.open === 'time' && <View style={{ paddingBottom: 10 }}><TimeWheels h={te.h} m={te.m} onChange={p => upd(p)} /></View>}
          {!te.allDay && pickRow('len', 'Length', durLabel(te.dur), true)}
          {!te.allDay && te.open === 'len' && <View style={{ paddingBottom: 10 }}><LengthWheel dur={te.dur} onChange={d => upd({ dur: d })} /></View>}
          {!te.allDay && (
            <View style={[line, rule]}>
              <Text style={label}>Ends</Text>
              <Text style={{ color: '#95a5bc', fontSize: 17 }}>{fmtTime(endOf(hhmm(te.h, te.m), te.dur))}</Text>
            </View>
          )}
        </View>

        <Text style={head}>Importance</Text>
        <View style={{ marginBottom: 14 }}>
          <Segmented items={IMPS.map(x => ({ id: x[0], label: x[1], color: x[2] }))} value={te.imp || 'normal'} onChange={v => upd({ imp: v === 'normal' ? null : v })} />
        </View>
        <Text style={head}>Time to get ready</Text>
        <View style={{ marginBottom: 14 }}>
          <Segmented items={PREP_SHORT.map(x => ({ id: x[0], label: x[1], color: '#7ab8ff' }))} value={te.prep || 0} onChange={v => upd({ prep: v })} />
        </View>

        {extra.client && (
          <View style={{ marginBottom: clients.length > 0 ? 6 : 0 }}>
            <Input style={[s.input, { marginBottom: 8 }]} placeholder='Client or job (optional)' placeholderTextColor='#8693a8' value={te.client} onChangeText={v => upd({ client: v })} maxLength={60} returnKeyType='done' />
            {clients.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled'>
                {clients.map(c => <Btn key={c} label={c} color='#b6afff' solid={te.client.trim() === c} onPress={() => upd({ client: te.client.trim() === c ? '' : c })} />)}
              </ScrollView>
            )}
          </View>
        )}
        {extra.repeat && (
          <View style={{ marginBottom: 14 }}>
            <Text style={head}>Repeats</Text>
            <Segmented items={REPEATS} value={te.repeat} onChange={v => upd({ repeat: v })} />
          </View>
        )}
        {te.kind === 'event' && !te.isNew && (
          <View style={{ marginBottom: 14 }}>
            <Text style={head}>How did it go? (tap again to clear)</Text>
            <Segmented items={[{ id: 'completed', label: 'Completed', color: '#78e2c3' }, { id: 'missed', label: 'Missed', color: '#ff6b6b' }]} value={te.status} onChange={pickStatus} />
          </View>
        )}

        {!te.isNew && (
          <View style={group}>
            {te.kind === 'task' && te.hadTime && (
              <Pressable onPress={clearTaskTime} accessibilityRole='button' style={[line, { justifyContent: 'center' }]}>
                <Text style={{ color: '#7ab8ff', fontSize: 17 }}>Clear time</Text>
              </Pressable>
            )}
            <Pressable onPress={te.kind === 'task' ? deleteTaskEdit : deleteEvent} accessibilityRole='button' style={[line, { justifyContent: 'center' }, te.kind === 'task' && te.hadTime && rule]}>
              <Text style={{ color: '#ff6b6b', fontSize: 17 }}>{te.kind === 'task' ? 'Delete task' : 'Delete appointment'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  const dateOptions = (onPick, current) => <DatePick onPick={onPick} today={today} current={current} />;

  const taskCard = (t, showMove) => {
    const overdue = t.due_date && t.due_date < today && !t.done;
    const q = qOf(t.quadrant);
    return (
      <SwipeRow key={t.id} onDelete={() => remove(t.id)}>
        <View style={[s.task, { marginTop: 10, borderLeftWidth: t.start_time ? 4 : 0, borderLeftColor: q.color }]}>
          <Text style={s.body}>{t.title}</Text>
          <Text style={[s.small, overdue && { color: '#ff9797' }]}>{t.area + (t.start_time ? ' - ' + rangeStr(t.start_time, t.duration_min) : '') + (t.due_date ? ' - due ' + niceDate(t.due_date) + (overdue ? ' (overdue)' : '') : '') + (impText(t.importance) ? ' - ' + impText(t.importance) : '') + (t.prep_min ? ' - prep ' + prepText(t.prep_min) : '') + (t.client ? ' - ' + t.client : '') + (t.repeat ? ' - repeats' : '') + (t.ai_quadrant ? ' - placed by AI' : '')}</Text>
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
            <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
            {showMove && <Btn label={'Make ' + otherArea(t.area)} color='#b8c5d8' onPress={() => adjust(t, t.quadrant, otherArea(t.area))} />}
            {showMove && Q.filter(x => x.id !== t.quadrant).map(x => (
              <Btn key={x.id} label={'Move: ' + x.action} color={x.color} onPress={() => adjust(t, x.id, t.area)} />
            ))}
            <Btn label='Date' color='#ffd180' onPress={() => setDateFor(dateFor === t.id ? null : t.id)} />
            <Btn label='Edit / time' color='#7ab8ff' onPress={() => openTaskTime(t, true)} />
            <Btn solid label='Done' onPress={() => toggle(t)} />
          </View>
          {dateFor === t.id && dateOptions(str => setDue(t.id, str), t.due_date)}
        </View>
      </SwipeRow>
    );
  };

  const eventCard = e => (
    <SwipeRow key={e.id} onDelete={() => removeEvent(e.id)}>
      <View style={[s.event, e.status === 'completed' && { opacity: 0.7 }, e.status === 'missed' && { borderLeftWidth: 4, borderLeftColor: '#ff6b6b' }]}>
        <Text style={[s.body, e.status === 'completed' && s.done]}>{e.title}</Text>
        <Text style={[s.small, e.status === 'missed' && { color: '#ff9797' }]}>{'Appointment - ' + (e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day') + (impText(e.importance) ? ' - ' + impText(e.importance) : '') + (e.prep_min ? ' - prep ' + prepText(e.prep_min) : '') + (e.client ? ' - ' + e.client : '') + (e.repeat ? ' - repeats' : '') + statusTag(e.status)}</Text>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Btn label='Edit' color='#7ab8ff' onPress={() => openEditEvent(e)} />
        </View>
      </View>
    </SwipeRow>
  );

  const rowEntry = x => {
    if (x.kind === 'task') {
      const t = x.obj;
      const q = qOf(t.quadrant);
      return (
        <SwipeRow key={'t' + t.id} onDelete={() => remove(t.id)}>
          <View style={[s.task, { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 4, borderLeftColor: q.color, marginBottom: 6 }]}>
            <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t, true)}>
              <Text style={[s.body, t.done && s.done]}>{t.title}</Text>
              <Text style={s.small}>{rangeStr(t.start_time, t.duration_min)}</Text>
            </Pressable>
            <Btn solid={!t.done} label={t.done ? 'Undo' : 'Done'} onPress={() => toggle(t)} />
          </View>
        </SwipeRow>
      );
    }
    const e = x.obj;
    return (
      <SwipeRow key={'e' + e.id} onDelete={() => removeEvent(e.id)}>
        <Pressable onPress={() => openEditEvent(e)} style={[s.event, { marginBottom: 6 }, e.status === 'completed' && { opacity: 0.7 }, e.status === 'missed' && { borderLeftWidth: 4, borderLeftColor: '#ff6b6b' }]}>
          <Text style={[s.body, e.status === 'completed' && s.done]}>{e.title}</Text>
          <Text style={[s.small, e.status === 'missed' && { color: '#ff9797' }]}>{'Appointment - ' + rangeStr(e.start_time, e.duration_min) + statusTag(e.status)}</Text>
        </Pressable>
      </SwipeRow>
    );
  };

  const renderRows = (ds, head, foot, frac) => {
    const nowD = new Date();
    const nowSlot = Math.floor((nowD.getHours() * 60 + nowD.getMinutes()) / 30) * 30;
    const w = dayWin(hrs, ds);
    const entries = tasks
      .filter(t => t.due_date === ds && t.start_time)
      .map(t => ({ kind: 'task', start: t.start_time, obj: t }))
      .concat(events.filter(e => e.event_date === ds && e.start_time).map(e => ({ kind: 'event', start: e.start_time, obj: e })));
    const inSlot = m => entries.filter(x => slotMin(x.start) === m);
    const hideOn = hrs.on && hrs.hide && w && !w.off;
    const rows = hideOn ? SLOTS.filter(m => isAvail(hrs, ds, m) || inSlot(m).length > 0) : SLOTS;
    const want = ds === today ? nowSlot : (w && !w.off ? Math.floor(w.start / 60) * 60 : 480);
    const hit = rows.find(m => m >= want);
    const tgt = hit == null ? rows[rows.length - 1] : hit;
    const boxStyle = frac === 'fill' ? { flex: 1 } : { height: Math.round(winH * (frac || 0.56)) };
    return (
      <ScrollView ref={planRef} style={boxStyle} nestedScrollEnabled showsVerticalScrollIndicator>
        {head}
        {rows.map(m => {
          const list = inSlot(m);
          const av = isAvail(hrs, ds, m);
          return (
            <View
              key={ds + '-' + m}
              style={[s.hourRow, !av && { opacity: 0.4 }]}
              onLayout={m === tgt ? ev => {
                if (scrolledRef.current) return;
                scrolledRef.current = true;
                const y = Math.max(0, ev.nativeEvent.layout.y - 60);
                setTimeout(() => { if (planRef.current) planRef.current.scrollTo({ y, animated: false }); }, 60);
              } : undefined}
            >
              <Text style={[s.hourLabel, ds === today && m === nowSlot && { color: '#78e2c3' }]}>{slotText(m)}</Text>
              <View style={s.hourBody}>
                {list.length === 0 && (
                  <Pressable style={s.hourEmpty} accessibilityRole='button' accessibilityLabel={'Add at ' + slotText(m)} onPress={() => openNewEvent(Math.floor(m / 60), ds, m % 60)}>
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
    );
  };

  const renderMatrix = () => (
    <View style={s.grid}>
      {Q.map(q => {
        const open = inQuad(q.id).filter(t => !t.done);
        const hot = !!drag && drag.over === q.id;
        return (
          <Pressable key={q.id} ref={r => { tileRefs.current[q.id] = r; }} onPress={() => setSel(q.id)} accessibilityRole='button' accessibilityLabel={q.action + ', ' + q.label + ', ' + open.length + ' open'} style={[s.tile, { borderTopColor: q.color, minHeight: 0, padding: 8, marginBottom: 8, borderRadius: 12 }, hot && { borderWidth: 2, borderColor: q.color, backgroundColor: q.color + '33' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={[s.tileAction, { color: q.color, fontSize: 16 }]}>{q.action}</Text>
              <Text style={[s.tileCount, { fontSize: 20, marginVertical: 0 }]}>{open.length}</Text>
            </View>
            <Text style={[s.tileLabel, { marginTop: 0, fontSize: 11 }]} numberOfLines={1}>{q.label}</Text>
            {open.slice(0, 1).map(t => (
              <Text key={t.id} style={[s.tileTask, { fontSize: 12, lineHeight: 16 }]} numberOfLines={1}>{'- ' + t.title}</Text>
            ))}
            {open.length > 1 && <Text style={[s.tileTask, { fontSize: 12, lineHeight: 16 }]}>{'+' + (open.length - 1) + ' more'}</Text>}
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
          <SwipeRow key={t.id} onDelete={() => remove(t.id)}>
            <View style={[s.task, { marginTop: 8, opacity: 0.75 }]}>
              <Text style={[s.body, s.done]}>{t.title}</Text>
              <Text style={s.small}>{t.area + (t.completed_at ? ' - done ' + shortDate(new Date(t.completed_at)) : '')}</Text>
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
                <Btn label='Reopen' color='#b8c5d8' onPress={() => toggle(t)} />
              </View>
            </View>
          </SwipeRow>
        ))}
        {openL.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>{doneL.length > 0 ? 'All done here.' : 'Nothing here yet.'}</Text>}
        {openL.map(t => taskCard(t, true))}
        <View style={s.card}>
          <Input style={s.input} placeholder={'Add to ' + quad.action} placeholderTextColor='#8693a8' value={text} onChangeText={setText} onSubmitEditing={() => add(quad.id)} />
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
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
    const unsched = dayTasks.filter(t => !t.done && !t.start_time);
    const dayDone = dayTasks.filter(t => t.done && !t.start_time);
    const allDayEv = events.filter(e => e.event_date === calSel && !e.start_time);
    const overdue = openDue.filter(t => t.due_date < today);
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
            <Btn label='<' a11y='Previous month' onPress={prev} />
            <Text style={s.cardTitle}>{MONTHS[calM.m] + ' ' + calM.y}</Text>
            <Btn label='>' a11y='Next month' onPress={next} />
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
                <Pressable key={ds} onPress={() => setCalSel(ds)} accessibilityRole='button' accessibilityState={{ selected: isSel }} accessibilityLabel={niceDate(ds) + (isToday ? ', today' : '') + (n > 0 ? ', ' + n + (n === 1 ? ' item' : ' items') : '')} style={s.dayCell}>
                  <View style={[s.dayInner, isSel && { backgroundColor: '#243b39', borderColor: '#78e2c3' }, isToday && !isSel && { borderColor: '#ffd180' }]}>
                    <Text style={[s.dayNum, isToday && { color: '#ffd180' }]}>{fromStr(ds).getDate()}</Text>
                    <Text style={[s.dayDots, ds < today && n > 0 && { color: '#ff9797' }]}>{n > 0 ? (n > 3 ? '...' : '\u2022'.repeat(n)) : ' '}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
            <Btn label='Today' color='#ffd180' onPress={goToday} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Btn label='<' a11y='Previous day' onPress={() => shiftDay(-1)} />
          <Text style={s.cardTitle}>{(calSel === today ? 'Today, ' : WEEKDAYS[fromStr(calSel).getDay()] + ', ') + niceDate(calSel)}</Text>
          <Btn label='>' a11y='Next day' onPress={() => shiftDay(1)} />
        </View>
        <View style={[s.row, { justifyContent: 'flex-end' }]}>
          <Btn solid color='#7ab8ff' label='Add appointment' onPress={() => openNewEvent(null)} />
        </View>

        {allDayEv.map(e => eventCard(e))}
        {renderRows(calSel)}

        {unsched.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>Unscheduled</Text>}
        {unsched.map(t => taskCard(t, false))}

        {dayDone.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Done (' + dayDone.length + ')'}</Text>}
        {dayDone.map(t => (
          <SwipeRow key={t.id} onDelete={() => remove(t.id)}>
            <View style={[s.task, { marginTop: 8, opacity: 0.75 }]}>
              <Text style={[s.body, s.done]}>{t.title}</Text>
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn label='Reopen' color='#b8c5d8' onPress={() => toggle(t)} />
              </View>
            </View>
          </SwipeRow>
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

  const aiProps = { aiAnswer, askAnswer, pickAnswer, aiErr, aiBusy, aiText, setAiText, askAI, openCount, aiSummary, aiOut, approve, reject, aiPlan, setAiPlan, approvePlan, approveAllPlan, aiRoutines, approveRoutine, rejectRoutine, geminiKey, keyDraft, setKeyDraft, saveKey, clearKey };
  const fbProps = { fbKind, setFbKind, fbText, setFbText, fbMsg, fbBusy, sendFeedback };
  const siriProps = { siriToken, siriUrl, createSiri, resetSiri };
  const pq = placed ? qOf(placed.q) : null;

  const titleEl = (
    <View style={s.titleRow}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 46 }}>
        <Text style={[s.title, { marginBottom: 0 }]} numberOfLines={1}>{tab === 'Today' ? dayTitle : tab}</Text>
        <Text style={[s.small, { fontSize: 14, flex: 1, marginLeft: 8 }]} numberOfLines={1}>{tab === 'Today' ? dayHeading : ''}</Text>
        <Pressable onPress={() => setVerOpen(true)} hitSlop={10} accessibilityRole='button' accessibilityLabel={'Life In Order. Version history. This is ' + VERSION} style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#78e2c3', fontSize: 10, fontWeight: '800', letterSpacing: 1 }}>LIFE / IN ORDER</Text>
          <Text style={{ color: '#78e2c3', fontSize: 12, fontWeight: '700' }}>{VERSION}</Text>
        </Pressable>
      </View>
      {tab === 'Matrix' && !quad && <Text style={s.muted}>{openCount + ' open tasks. Tap a box to open it.'}</Text>}
    </View>
  );

  const content = (
    <>
      {!!err && !timeEdit && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{err}</Text>}

      {waiting > 0 && <Text style={[s.small, { color: '#ffd180', marginBottom: 6 }]}>{waiting + (waiting === 1 ? ' task is' : ' tasks are') + ' saved on this phone and will be sent when you are back online.'}</Text>}

      {tab === 'Today' && (
        <TodayScreen
          tasks={tasks} events={events} hrs={hrs} cap={cap} today={today} winH={winH} winW={winW}
          page={page} viewOff={viewOff}
          overdueOpen={overdueOpen} setOverdueOpen={setOverdueOpen}
          moveTasks={moveTasks} toggle={toggle} toggleTop={toggleTop}
          openTaskTime={openTaskTime} openNewEvent={openNewEvent} openEditEvent={openEditEvent}
          openAiSheet={() => setSheet('ai')}
          onSetStatus={setEventStatus}
          onSetSlot={(t, d, start) => patchTask(t.id, { due_date: d, start_time: start, duration_min: t.duration_min || 60 })}
          onDeleteTask={t => remove(t.id)}
          onDeleteEvent={e => removeEvent(e.id)}
          planRef={planRef} scrolledRef={scrolledRef} refreshEl={refreshEl}
          notesView={notesView} matrixEl={quad ? renderQuadrant() : renderMatrix()}
          quadOpen={!!quad}
          dragging={!!drag} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd}
          notesProps={{ pins, pinOpen, setPinOpen, pinText, setPinText, addPin, editPin, setEditPin, savePin, removePin, setDrawFor, topPick, setTopPick, saveCap, supabase, reload: load, userId: session.user.id, geminiKey, onChanged: load, reloadTick, onNoteDeleted: row => undo.stash('note', row), newTick: noteTick, onEditing: setNoteEditing, onDragStart, onDragMove, onDragEnd }}
        />
      )}

      {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

      {tab === 'Calendar' && renderCalendar()}

      {tab === 'Report' && <Report tasks={tasks} routineLog={routineLog} openCount={openCount} />}

      {tab === 'Settings' && (
        <View>
          <Settings hrs={hrs} setHrs={setHrs} themeMode={themeMode} setThemeMode={saveTheme} cap={cap} saveCap={saveCap} />
          <View style={s.card}>
            <Text style={s.cardTitle}>Help</Text>
            <View style={s.row}>
              <Btn label='Send feedback' color='#ffd180' onPress={() => openSheet('feedback')} />
              <Btn label='Set up Siri' color='#7ab8ff' onPress={() => openSheet('siri')} />
            </View>
          </View>
          <View style={s.card}>
            <Text style={s.cardTitle}>Account</Text>
            <Text style={s.small}>{'Signed in as ' + (session.user.email || '')}</Text>
            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn label='Sign out' color='#ff6b6b' onPress={() => supabase.auth.signOut()} />
            </View>
          </View>
          <VersionHistory />
        </View>
      )}

      {tab === 'Routines' && (
        <View>
          <Text style={s.muted}>Routines are saved to your account. Tap a step to check it off.</Text>
          {routines.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No routines yet. Create one below, or ask the AI to suggest some.</Text>}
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
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn label='Delete routine' color='#ff6b6b' onPress={() => removeRoutine(r.id)} />
                <Btn label='Reset' color='#b8c5d8' onPress={() => resetRoutine(r)} />
                <Btn label='Add step' onPress={() => addStep(r)} />
              </View>
            </View>
          ))}
          <View style={s.card}>
            <Input style={s.input} placeholder='Name a new routine' placeholderTextColor='#8693a8' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
            <Btn solid label='Create routine' onPress={addRoutine} />
          </View>
        </View>
      )}
    </>
  );

  const navEl = (
    <View style={{ flexDirection: 'row' }}>
      {[[-1, '\u2039', 'Previous day'], [1, '\u203a', 'Next day']].map(x => (
        <Pressable key={x[0]} onPress={() => setViewOff(v => v + x[0])} accessibilityRole='button' accessibilityLabel={x[2]} style={({ pressed }) => ({ marginLeft: x[0] === 1 ? 4 : 0, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ width: 44, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#172133' }}>
            <Text style={{ color: '#78e2c3', fontSize: 32, lineHeight: 36, fontWeight: '500' }}>{x[1]}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );

  const micEl = (
    <Pressable onPress={micTap} accessibilityRole='button' accessibilityLabel={recState.rec ? 'Stop recording' : 'Start recording'} hitSlop={8} style={{ alignSelf: 'stretch', alignItems: 'center', marginTop: -12 }}>
      <View style={{ width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: recState.rec ? '#ff4d4d' : '#78e2c3' }}>
        <View style={{ width: 20, height: 24 }}>
          <View style={{ position: 'absolute', top: 0, left: 5, width: 10, height: 15, borderRadius: 5, backgroundColor: micInk }} />
          <View style={{ position: 'absolute', top: 7, left: 1, width: 18, height: 10, borderBottomLeftRadius: 9, borderBottomRightRadius: 9, borderWidth: 2, borderTopWidth: 0, borderColor: micInk }} />
          <View style={{ position: 'absolute', top: 17, left: 9, width: 2, height: 5, backgroundColor: micInk }} />
        </View>
      </View>
      {recState.rec ? <RecClock clock={recClock} style={{ color: '#ff9797', fontSize: 12, fontWeight: '800' }} /> : <Text style={{ color: '#92a2b9', fontSize: 11, fontWeight: '600' }}>Record</Text>}
    </Pressable>
  );

  return (
    <SafeAreaView style={s.app}>
      <StatusBar barStyle={barStyle} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={{ flex: 1, transform: [{ translateX: slideX }] }} {...swipe.panHandlers}>
          <View style={[s.inner, { paddingBottom: 0 }]}>
            {titleEl}
            {(tab === 'Today' || recVisible) && <PageTabs value={recVisible ? 'record' : page === 'plan' ? 'plan' : notesView} onChange={goTodayView} />}
          </View>
          {!recVisible && (pageLocked ? (
            <View style={[s.inner, { flex: 1 }]}>{content}</View>
          ) : (
            <ScrollView
              ref={scrollRef}
              refreshControl={refreshEl}
              style={{ flex: 1 }}
              contentContainerStyle={[s.inner, { flexGrow: 1, justifyContent: 'flex-end', paddingBottom: 96 }]}
              keyboardShouldPersistTaps='handled'
              scrollEnabled={!drag}
            >
              {content}
            </ScrollView>
          ))}
          <View style={recVisible ? { flex: 1 } : { display: 'none' }}>
            <ScrollView ref={recScrollRef} refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled' scrollEnabled={!drag}>
              {recVisible && <View style={{ marginBottom: 12 }}>{quad ? renderQuadrant() : renderMatrix()}</View>}
              <Recorder reloadTick={reloadTick} visible={recVisible} supabase={supabase} userId={session.user.id} geminiKey={geminiKey} onChanged={load} startTick={recTick} stopTick={stopTick} onState={onRecState} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onMakeTask={makeTask} />
            </ScrollView>
          </View>
          {pageLocked && viewOff !== 0 && (
            <Pressable onPress={() => setViewOff(0)} accessibilityRole='button' style={{ position: 'absolute', right: 16, bottom: 6, height: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#ffd180' }}>
              <Text style={{ color: '#10241f', fontWeight: '800', fontSize: 15 }}>Back to today</Text>
            </Pressable>
          )}
          {tab === 'Today' && page === 'notes' && notesView === 'notes' && !noteEditing && (
            <Pressable onPress={() => setNoteTick(n => n + 1)} accessibilityRole='button' style={{ position: 'absolute', right: 16, bottom: 10, height: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: '#78e2c3' }}>
              <Text style={{ color: '#10241f', fontWeight: '800', fontSize: 16 }}>+ New note</Text>
            </Pressable>
          )}
        </Animated.View>

        {!!pending && (
          <View style={s.banner}>
            <Text style={s.body}>{pending}</Text>
            {!!capMsg && <Text style={[s.small, { color: '#ffd180', marginTop: 4 }]}>{capMsg}</Text>}
            <View style={s.row}>
              {Q.map(x => (
                <Btn key={x.id} label={x.action} color={x.color} onPress={() => placePending(x.id)} />
              ))}
              <Btn label='Cancel' color='#b8c5d8' onPress={() => { setPending(null); setCapMsg(''); clearDraft(); }} />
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

        <UndoBar undo={undo} hidden={!!pending || !!placed} />

        <CaptureBar busy={capBusy} draft={capDraft} onSubmit={barSubmit} nav={pageLocked ? navEl : null} />
      </KeyboardAvoidingView>
      <TabBar active={tab === 'Matrix' || tab === 'Recordings' ? 'Today' : tab} onSelect={tabSelect} record={micEl} />

      {!!drag && tab === 'Today' && page === 'plan' && (
        <View pointerEvents='none' style={{ position: 'absolute', top: 70, left: 12, right: 12, padding: 8, borderRadius: 16, backgroundColor: '#0b1220f2', borderWidth: 1, borderColor: '#2a3a52' }}>
          {renderMatrix()}
        </View>
      )}

      {!!drag && drag.moved && (
        <Animated.View pointerEvents='none' style={{ position: 'absolute', left: 0, top: 0, transform: dragPos.getTranslateTransform(), width: 180, padding: 10, borderRadius: 12, backgroundColor: '#78e2c3' }}>
          <Text numberOfLines={3} style={{ color: '#10241f', fontWeight: '700', fontSize: 14 }}>{drag.text}</Text>
        </Animated.View>
      )}

      {!!dropMsg && (
        <View pointerEvents='none' style={{ position: 'absolute', top: 70, left: 16, right: 16, alignItems: 'center' }}>
          <Text style={{ backgroundColor: '#78e2c3', color: '#10241f', fontWeight: '800', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, overflow: 'hidden' }}>{dropMsg}</Text>
        </View>
      )}

      <Modal visible={!!timeEdit} animationType='slide' transparent onRequestClose={() => setTimeEdit(null)}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={{ flex: 1 }} onPress={() => setTimeEdit(null)} />
            <SwipeSheet onClose={() => setTimeEdit(null)} header={timeEdit ? renderTimeHeader() : null}>
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps='handled'>
                {timeEdit ? renderTimeEditor() : null}
              </ScrollView>
            </SwipeSheet>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal visible={!!sheet} animationType='slide' transparent onRequestClose={() => setSheet(null)}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={{ flex: 1 }} onPress={() => setSheet(null)} />
            <SwipeSheet onClose={() => setSheet(null)}>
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
            </SwipeSheet>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal visible={searchOpen} animationType='slide' transparent onRequestClose={() => setSearchOpen(false)}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={{ flex: 1, minHeight: 60 }} onPress={() => setSearchOpen(false)} accessibilityLabel='Close search' />
            <SwipeSheet onClose={() => setSearchOpen(false)} header={<View style={{ height: 8 }} />}>
              <Search key={searchQ} initial={searchQ} today={today} supabase={supabase} tasks={tasks} events={events} notes={pins} onPick={pickFound} />
            </SwipeSheet>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      <Modal visible={verOpen} animationType='slide' transparent onRequestClose={() => setVerOpen(false)}>
        <View style={s.backdrop}>
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable style={{ flex: 1 }} onPress={() => setVerOpen(false)} />
            <SwipeSheet onClose={() => setVerOpen(false)}>
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16 }}>
                <VersionList />
              </ScrollView>
              <View style={s.sheetSwitch}>
                <Pressable onPress={() => setVerOpen(false)} style={s.switchBtn}>
                  <Text style={s.navText}>Close</Text>
                </Pressable>
              </View>
            </SwipeSheet>
          </View>
        </View>
      </Modal>

      <DrawEditor visible={!!drawFor} initial={drawFor ? drawFor.initial : null} onSave={saveDrawing} onCancel={() => setDrawFor(null)} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppMain />
    </ErrorBoundary>
  );
}
