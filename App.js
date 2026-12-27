import 'react-native-url-polyfill/auto';
import { setThemeMode as applyMode } from './src/theme';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, Pressable, ScrollView, StatusBar, ActivityIndicator, KeyboardAvoidingView, RefreshControl, Platform, Modal, AppState, Animated, Alert, Linking, Keyboard, Switch, useWindowDimensions, useColorScheme } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Q, qOf, WEEKDAYS, toStr, fromStr, addDays, niceDate, shortDate, clamp, hhmm, rangeStr, fmtTime, durLabel, spanFromText } from './src/util';
import { s } from './src/styles';
import { Input, Btn, Segmented } from './src/ui';
import Report from './src/Report';
import TabBar from './src/TabBar';
import Settings, { mergeHours, dayWin } from './src/Settings';
import Recorder from './src/Recorder';
import SwipeSheet from './src/SwipeSheet';
import MonthSheet from './src/MonthSheet';
import TeamList from './src/TeamList';
import AiUsage from './src/AiUsage';
import { ReminderList } from './src/Reminders';
import { MenuHost, menuOpen, holdTask, holdEvent, openMenu } from './src/HoldMenu';
import { loadAlarms, setAlarmNotice, setAlarm, cancelAlarm, readAlarm, alarmWhen, syncItemAlarms } from './src/Alarms';
import { WORK_STORE, mergeWork, workWin, setDay, readWork, WorkDaySheet } from './src/Work';
import TaskRow from './src/TaskRow';
import Toast from './src/Toast';
import { Group, Row, Fold, SwitchRow } from './src/Group';
import TodayScreen from './src/TodayScreen';
import { TimeWheels, LengthWheel } from './src/Wheel';
import { AIPanel, KeyCard, PhoneCalendarCard, FeedbackPanel, SiriPanel } from './src/Panels';
import VersionHistory, { VersionList, VERSION, SHOWN, versionWithBuild, updateLine } from './src/Changelog';
import PageTabs from './src/PageTabs';
import { loadSetup, saveSetup, Setup, Tour, TourBanner, Empty, PROFILES, HIDEABLE } from './src/Welcome';
import Pager, { Hold } from './src/Pager';
import NotesHub from './src/NotesHub';
import PhotosHost from './src/PhotosHost';
import { loadFamily, loadFamilyItems, FamilySettings } from './src/family';
import { findDupe, mergePlan, pairKey, dupeLabel, DupeCard } from './src/dupes';
import EdgeBack, { useEdgeBack, useTopBack } from './src/EdgeBack';
import CameraButton from './src/CameraButton';
import ArrangeTabs, { loadTabOrder, saveTabOrder, DEFAULT_TABS } from './src/ArrangeTabs';
import { useUndo, UndoBar } from './src/undo';
import { LaterBar } from './src/later';
import { initTrack, track, trackScreen, trackError } from './src/track';
import RecentlyDeleted, { softDelete, purgeOld } from './src/RecentlyDeleted';
import ErrorBoundary from './src/ErrorBoundary';
import { syncAlerts, endedNoOutcome, loadRemind, shouldOfferRemind, askRemindPerm, markRemindAsked } from './src/Alerts';
import DatePick from './src/DatePick';
import Search from './src/Search';
import { guessMode, askKind, readFeedback, readNote, wantsAdd, readTeam } from './src/ask';
import { REPEATS, kindOf, ruleFor, nextDate, nextAfter, copyTo, lastOf, missing } from './src/repeat';
import { easeLists } from './src/motion';
import { buzzPick, buzzTap, buzzLift, buzzDone } from './src/haptics';
import { callAI, aiMessage, readAiChoice, saveAiChoice, forgetAiChoice } from './src/ai';
import AiConsent from './src/AiConsent';
import DeleteAccount from './src/DeleteAccount';
import { SUPPORT_EMAIL, openPrivacy, openSupport } from './src/links';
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
// Phones pause the app in the background, so the sign-in is refreshed when it comes back.
// Otherwise the first AI request after a while can fail with an expired sign-in.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', st => {
    if (st === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

const IMPS = [['normal', 'Normal'], ['important', 'Important'], ['critical', 'Critical']];
const PREP_SHORT = [[0, 'None'], [30, '30m'], [60, '1h'], [120, '2h'], [240, '4h'], [480, '8h']];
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

// The one bar for everything. It works out what was meant: something to add, find, ask, note down, or tell us about the app.
function CaptureBar({ busy, draft, onSubmit, nav, cam }) {
  const [text, setText] = useState(draft.current);
  const [sent, setSent] = useState('');
  const has = !!text.trim();
  const change = v => {
    draft.current = v;
    setText(v);
  };
  const submit = () => {
    const v = text.trim();
    if (busy || !v) return;
    draft.current = '';
    setText('');
    setSent(v);
    onSubmit(v, guessMode(v));
  };
  return (
    <View style={s.capture}>
      <View style={{ flex: 1, minWidth: 0, marginRight: busy || has || nav ? 8 : 0, justifyContent: 'center' }}>
      <Input
        style={[s.input, { marginBottom: 0, paddingRight: cam && !busy ? 46 : undefined }]}
        placeholder={busy ? 'Working on it...' : 'Ask or add anything'}
        placeholderTextColor='#b2b8c1'
        accessibilityLabel='Ask, add, search or send feedback'
        value={busy && !text ? sent : text}
        onChangeText={change}
        onSubmitEditing={submit}
        returnKeyType='send'
        editable={!busy}
      />
      {!busy && !!cam && <View style={{ position: 'absolute', right: 2, top: 0, bottom: 0, justifyContent: 'center' }}>{cam}</View>}
      </View>
      {busy ? <ActivityIndicator color='#78e2c3' style={{ marginRight: 8 }} /> : has ? <Btn solid label='Send' onPress={submit} /> : null}
      {!busy && !has && nav}
    </View>
  );
}

function AppMain() {
  const scrollRef = useRef(null);
  const recScrollRef = useRef(null);
  const notesScrollRef = useRef(null);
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
  const [tabOrder, setTabOrder] = useState(DEFAULT_TABS);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  useEffect(() => {
    loadTabOrder().then(setTabOrder);
  }, []);
  const changeTabs = o => {
    setTabOrder(o);
    saveTabOrder(o);
    track('settings_change', { key: 'tab_order' });
  };
  const [galleryOpen, setGalleryOpen] = useState(false); // your photos, from the camera in the bar
  const [viewOff, setViewOff] = useState(0);
  const [overdueOpen, setOverdueOpen] = useState(false);
  const [themeMode, setThemeModeState] = useState('dark');
  const sysScheme = useColorScheme();
  const effMode = themeMode === 'system' ? (sysScheme === 'light' ? 'light' : 'dark') : themeMode;
  applyMode(effMode);
  const recLive = useRef(false);
  const dragRef = useRef(false);
  const editRef = useRef(false);
  // How far the Day, Notes, Audio and Photos pages have moved. See src/Pager.js.
  const slideX = useRef(new Animated.Value(0)).current;
  const pagerMoving = useRef(false);
  // Coming back to Today from another tab starts the day fresh, at the current time.
  const visit = useRef({ tab, n: 0 });
  if (visit.current.tab !== tab) visit.current = { tab, n: visit.current.n + 1 };
  const [warm, setWarm] = useState(false); // the pages next door are ready
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [pins, setPins] = useState([]);
  // Family: linked people, their shared items, and whose plans the Day page shows ('all', 'me' or a person).
  const [famPeople, setFamPeople] = useState([]);
  const [famItems, setFamItems] = useState({ tasks: [], events: [] });
  const [famPick, setFamPick] = useState('all');
  // Pairs you said to keep, so the "These look the same" card does not ask again.
  const [dupeOk, setDupeOk] = useState(null);
  const meRef = useRef(null);
  meRef.current = session ? session.user.id : null;
  const [noteReq, setNoteReq] = useState(null);
  const [noteTick, setNoteTick] = useState(0);
  const [noteEditing, setNoteEditing] = useState(false);
  const [recTick, setRecTick] = useState(0);
  const [stopTick, setStopTick] = useState(0);
  const [recState, setRecState] = useState({ rec: false });
  const onRecState = useCallback(({ rec }) => {
    setRecState(c => {
      if (c.rec === rec) return c;
      track(rec ? 'record_start' : 'record_stop');
      return { rec };
    });
  }, []);
  recLive.current = recState.rec;
  const [drag, setDrag] = useState(null);
  const dragPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const dragFade = useRef(new Animated.Value(0)).current;
  dragRef.current = !!drag;
  editRef.current = noteEditing;
  const [dropMsg, setDropMsg] = useState('');
  const tileRefs = useRef({});
  const tileRects = useRef({});
  const dragTask = useRef(null);
  const measureAt = useRef(0);
  const dragFrom = useRef(null);
  const alertedRef = useRef(false);
  const [cap, setCap] = useState(8);
  const [hrs, setHrsState] = useState(() => mergeHours(null));
  const [routineLog, setRoutineLog] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [feedToken, setFeedToken] = useState(null);
  const [siriToken, setSiriToken] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (err) trackError(err);
  }, [err]);
  const [text, setText] = useState('');
  const [area, setArea] = useState('Personal');
  const capDraft = useRef('');
  const [rText, setRText] = useState('');
  const [drafts, setDrafts] = useState({});
  const [timeEdit, setTimeEdit] = useState(null);
  const [monthOpen, setMonthOpen] = useState(false);
  const [teamReq, setTeamReq] = useState(null); // { text } from the bar, opens a new Team item
  const [work, setWorkState] = useState(() => mergeWork(null));
  const [workEdit, setWorkEdit] = useState(null); // { ds, start, end } while changing one day

  const [capBusy, setCapBusy] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [did, setDid] = useState(null); // what the bar just did: { title, sub, color, actions }
  const [barKey, setBarKey] = useState(0); // a new key puts unsaved text back in the bar
  // lifeinorder://record (the Lock Screen and Control Center Record buttons, Shortcuts, the Action button):
  // open Audio and start recording. If the app is still starting, it waits until it is ready.
  const recNow = useRef(null);
  const recWait = useRef(false);
  useEffect(() => {
    const go = url => {
      if (!url || !/(^|[/:])record$/i.test(String(url).split('?')[0].replace(/\/+$/, ''))) return;
      if (recNow.current) setTimeout(() => recNow.current && recNow.current(), 300);
      else recWait.current = true;
    };
    Linking.getInitialURL().then(go).catch(() => {});
    const sub = Linking.addEventListener('url', e => go(e.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!did) return undefined;
    const t = setTimeout(() => setDid(null), 8000);
    return () => clearTimeout(t);
  }, [did]);
  useEffect(() => {
    if (!placed) return undefined;
    const t = setTimeout(() => setPlaced(null), 8000);
    return () => clearTimeout(t);
  }, [placed]);
  const [pending, setPending] = useState(null);
  const [capMsg, setCapMsg] = useState('');

  const [sheet, setSheet] = useState(null);
  const [verOpen, setVerOpen] = useState(false);
  const [binOpen, setBinOpen] = useState(false);
  const micLast = useRef(0);
  const micQuiet = useRef(0);
  const [fbKind, setFbKind] = useState('idea');
  const [fbText, setFbText] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbMsg, setFbMsg] = useState('');

  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [aiUndo, setAiUndo] = useState(null); // { label, run }: puts back what was just approved
  const lastAsk = useRef(null); // repeats the last question to the AI that did not work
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
    loadAlarms();
    loadRemind();
    setAlarmNotice(n => setDid({ title: n.title, sub: n.sub, actions: n.alarm ? [{ label: 'Undo', onPress: () => { cancelAlarm(n.alarm.id); setDid(null); } }] : [] }));
    AsyncStorage.getItem(WORK_STORE).then(v => {
      if (!v) return;
      try {
        setWorkState(mergeWork(JSON.parse(v)));
      } catch (e) {}
    });
    AsyncStorage.getItem(THEME_STORE).then(v => {
      if (v === 'light' || v === 'dark' || v === 'system') setThemeModeState(v);
    });
  }, []);

  useEffect(() => {
    scrolledRef.current = false;
  }, [tab, viewOff]);
  useEffect(() => {
    const t = setTimeout(() => {
      [scrollRef, notesScrollRef, recScrollRef].forEach(r => { if (r.current) r.current.scrollTo({ y: 0, animated: false }); });
    }, 80);
    return () => clearTimeout(t);
  }, [tab, sel]);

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

  // Family members' items, shown on the Day page in their colors. Never mixed into your own lists.
  const loadFam = async () => {
    const me = meRef.current;
    if (!me) {
      setFamPeople([]);
      setFamItems({ tasks: [], events: [] });
      return;
    }
    const f = await loadFamily(supabase, me);
    if (f.error) return;
    setFamPeople(f.people);
    setFamItems(f.people.length ? await loadFamilyItems(supabase, f.people, toStr(new Date())) : { tasks: [], events: [] });
  };
  const loadFamRef = useRef(loadFam);
  loadFamRef.current = loadFam;

  const load = useCallback(async () => {
    const seq = seqRef.current;
    // Only your own tasks and appointments. Family members can now read some of each other's,
    // so every list here must ask for yours alone.
    if (!meRef.current) {
      const ss = await supabase.auth.getSession();
      meRef.current = ss && ss.data && ss.data.session ? ss.data.session.user.id : null;
    }
    const me = meRef.current;
    loadFamRef.current();
    const [t, n, r, c, f, sr, pn, lg, ev] = await Promise.all([
      fetchAll(() => supabase.from('life_tasks').select('*').eq('user_id', me).is('deleted_at', null).order('created_at').order('id')),
      supabase.from('life_inbox').select('*').order('created_at'),
      supabase.from('life_routines').select('*, life_routine_steps(*)').order('created_at'),
      supabase.from('life_corrections').select('*').order('created_at', { ascending: false }).limit(30),
      supabase.from('life_feed_tokens').select('token').maybeSingle(),
      supabase.from('life_siri_tokens').select('token').maybeSingle(),
      fetchAll(() => supabase.from('life_notes').select('*').is('deleted_at', null).order('created_at').order('id')),
      supabase.from('life_routine_log').select('*').order('completed_at', { ascending: false }).limit(1000),
      fetchAll(() => supabase.from('life_events').select('*').eq('user_id', me).is('deleted_at', null).order('event_date').order('id')),
    ]);
    if (pendRef.current > 0 || seq !== seqRef.current) {
      // Something was changed while this was loading, so these lists are already out of date.
      if (pendRef.current > 0) staleRef.current = true;
      else return loadRef.current();
      return undefined;
    }
    const bad = t.error || n.error || r.error || c.error || f.error || sr.error || pn.error || lg.error || ev.error;
    if (!firstRef.current && !t.error && !pn.error && !ev.error) {
      firstRef.current = true;
      setFirstData({ n: t.data.length + pn.data.length + ev.data.length });
    }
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
  // soft: the user deleted it, so it goes to Recently deleted. Otherwise it was an Undo of an add, and goes for good.
  const dropRow = (table, setList, list, id, soft) => {
    const old = list.find(x => x.id === id);
    buzzTap();
    return quick(
      () => setList(c => c.filter(x => x.id !== id)),
      () => (soft ? softDelete(supabase, table, id) : supabase.from(table).delete().eq('id', id)),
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
  // Counts which screens and features are used, for the admin report. No content is sent.
  useEffect(() => {
    if (session) initTrack(supabase, VERSION);
  }, [session && session.user.id]);
  // New versions sent over the air: download in the background, then offer a restart to switch to it.
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__) return undefined;
    let Updates = null;
    try {
      Updates = require('expo-updates');
    } catch (e) {
      return undefined;
    }
    if (!Updates || !Updates.isEnabled) return undefined;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const c = await Updates.checkForUpdateAsync();
        if (c.isAvailable) {
          const f = await Updates.fetchUpdateAsync();
          if (f.isNew) setDid({ title: 'A new version is ready', sub: 'Restart to switch to it. It takes a second.', actions: [{ label: 'Restart', onPress: () => Updates.reloadAsync().catch(() => {}) }] });
        }
      } catch (e) {
        // No connection: try again next time.
      }
      busy = false;
    };
    check();
    const sub = AppState.addEventListener('change', st => { if (st === 'active') check(); });
    return () => sub.remove();
  }, []);
  // Things deleted more than 30 days ago go for good, once each time the app opens.
  useEffect(() => {
    if (session) purgeOld(supabase);
  }, [session && session.user.id]);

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
      syncItemAlarms(tasks, events);
    }, 1500);
    return () => clearTimeout(t);
  }, [session, events, tasks]);
  // Once: say what reminders are before iOS asks to allow notifications.
  useEffect(() => {
    if (!session) return undefined;
    const t = setTimeout(async () => {
      if (menuOpen() || !(await shouldOfferRemind())) return;
      markRemindAsked();
      openMenu('Reminders', [{ label: 'Turn on reminders', onPress: () => askRemindPerm() }, { label: 'Not now', onPress: () => {} }], 'Get a banner and a sound 15 minutes before each appointment and each task with a time. Your iPhone will ask you to allow notifications. You can change this in Settings > Reminders.');
    }, 6000);
    return () => clearTimeout(t);
  }, [session]);

  useEffect(() => {
    if (!session || alertedRef.current || events.length === 0) return;
    alertedRef.current = true;
    const missed = endedNoOutcome(events);
    if (missed.length === 0) return;
    Alert.alert(
      missed.length === 1 ? '1 appointment needs an outcome' : missed.length + ' appointments need an outcome',
      missed.slice(0, 3).map(e => e.title).join('\n') + (missed.length > 3 ? '\n...' : '') + '\n\nOn Today, tap Appointments at the top to mark each one Completed or Missed.'
    );
  }, [session, events]);

  const uid = session ? session.user.id : null;
  const [aiOk, setAiOk] = useState(null);
  // First-time help (src/Welcome.js): setup for a new account, the guide, and which pages show.
  const [setupS, setSetupS] = useState(null);
  const [firstData, setFirstData] = useState(null); // how much the account already had at the first load
  const firstRef = useRef(false);
  const [tourOpen, setTourOpen] = useState(false);
  useEffect(() => {
    setSetupS(null);
    setFirstData(null);
    firstRef.current = false;
    if (uid) loadSetup().then(setSetupS);
  }, [uid]);
  // Someone who already has tasks, notes or appointments skips setup, and is offered the guide once.
  useEffect(() => {
    if (setupS && !setupS.done && firstData && firstData.n > 0) setSetupS(saveSetup({ done: true, profile: 'both' }));
  }, [setupS, firstData]);
  useEffect(() => {
    let live = true;
    setAiOk(null);
    if (uid) {
      readAiChoice(uid).then(v => { if (live) setAiOk(v); });
      return () => { live = false; };
    }
    // Signed out: nothing from the last account stays on screen.
    forgetAiChoice();
    legacyRef.current = false;
    alertedRef.current = false;
    [setTasks, setNotes, setCorrections, setEvents, setPins, setRoutineLog, setRoutines].forEach(f => f([]));
    setFeedToken(null);
    setSiriToken(null);
    setSheet(null);
    setPassword('');
    return () => { live = false; };
  }, [uid]);
  // Today shows first. The pages beside it are made ready a moment later, so the first slide is smooth too.
  useEffect(() => {
    if (!uid || warm) return undefined;
    const t = setTimeout(() => setWarm(true), 900);
    return () => clearTimeout(t);
  }, [uid, warm]);
  const answerAi = v => {
    saveAiChoice(uid, v);
    setAiOk(v);
  };
  // The account is gone, so nothing of it stays on this phone either.
  const accountGone = async () => {
    syncAlerts([], []);
    try {
      const keys = await AsyncStorage.getAllKeys();
      await AsyncStorage.multiRemove(keys.filter(k => k.startsWith('life_in_order_') && k !== THEME_STORE));
    } catch (e) {}
    setGeminiKey('');
    setTab('Today');
    setAuthMsg('Your account and everything in it was deleted.');
    await supabase.auth.signOut({ scope: 'local' });
    setSession(null);
  };
  const insertTask = row => supabase.from('life_tasks').insert(row).select().single();
  // Adds one task. With no connection it is kept on this phone and sent later.
  const safeAddTask = async row => {
    track('task_add');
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
        return softDelete(supabase, 'life_events', gone);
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
    return dropRow('life_tasks', setTasks, tasks, id, true);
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
    return dropRow('life_events', setEvents, events, e.id, true);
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
  // A note saved itself while it was open.
  const noteSaved = row => {
    seqRef.current += 1;
    setPins(c => (c.some(x => x.id === row.id) ? c.map(x => (x.id === row.id ? row : x)) : c.concat(row)));
  };
  useEffect(() => {
    AsyncStorage.getItem('life_dupes_ok').then(v => setDupeOk(v ? JSON.parse(v) : [])).catch(() => setDupeOk([]));
  }, []);
  const dupe = React.useMemo(() => (dupeOk ? findDupe(tasks, events, dupeOk) : null), [tasks, events, dupeOk]);
  const keepBoth = p => {
    const next = (dupeOk || []).concat(pairKey(p.a, p.b)).slice(-300);
    setDupeOk(next);
    AsyncStorage.setItem('life_dupes_ok', JSON.stringify(next));
    track('dupe', { act: 'keep' });
  };
  const mergeDupe = p => {
    const m = mergePlan(p.a, p.b);
    track('dupe', { act: 'merge', kind: p.kind });
    if (Object.keys(m.fields).length) (p.kind === 'task' ? patchTask : patchEvent)(m.keep.id, m.fields);
    if (p.kind === 'task') remove(m.drop.id);
    else removeOne(m.drop);
  };
  const deleteDupe = p => openMenu('Delete which one?', [p.a, p.b].map(x => ({
    label: 'Delete ' + dupeLabel(p.kind, x),
    danger: true,
    onPress: () => {
      track('dupe', { act: 'delete', kind: p.kind });
      if (p.kind === 'task') remove(x.id);
      else removeOne(x);
    },
  })), 'It goes to Recently deleted, and Undo brings it back.');
  const removeNote = id => {
    undo.stash('note', pins.find(p => p.id === id));
    return dropRow('life_notes', setPins, pins, id, true);
  };
  const saveTheme = v => {
    track('settings_change', { key: 'theme' });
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

  const lastCap = useRef(null); // repeats the last request to the AI bar that did not work
  const retryCap = () => {
    const f = lastCap.current;
    lastCap.current = null;
    setPending(null);
    setCapMsg('');
    if (f) f();
  };
  const notSaved = (body, silent, error) => {
    if (silent) setErr(error.message);
    else {
      setPending(body);
      setCapMsg('Could not save it: ' + error.message + ' Pick a box to try again.');
    }
    return false;
  };
  const captureList = async (body, count, silent, forcedDate, dayHint) => {
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    if (!silent) {
      pendDate.current = forcedDate || null;
      await saveDraft(uid, body, forcedDate);
    }
    const now = new Date();
    const opts = { body: { mode: 'sort', text: body, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await callAI(supabase, 'ai-sort', opts);
    const list = data && Array.isArray(data.suggestions) ? data.suggestions.filter(x => x && x.title && x.quadrant) : [];
    if (error || !data || data.error || list.length === 0) {
      setCapBusy(false);
      if (!silent) {
        setPending(body);
        lastCap.current = () => captureList(body, count, false, forcedDate, dayHint);
        setCapMsg(aiMessage(data, 'The AI could not sort that list right now.') + (data && data.aiOff ? '' : ' Tap Try again, or pick a box yourself.'));
      }
      return false;
    }
    const rows = list.map(x => ({
      title: x.title,
      quadrant: x.quadrant,
      area: x.area || 'Personal',
      due_date: forcedDate || x.due_date || dayHint || null,
      ai_quadrant: x.quadrant,
      ai_area: x.area || 'Personal',
    }));
    const ins = await supabase.from('life_tasks').insert(rows).select('id');
    setCapBusy(false);
    if (ins.error) return notSaved(body, silent, ins.error);
    if (!silent) clearDraft();
    setPlaced(null);
    setDid({
      title: 'Added ' + rows.length + (rows.length === 1 ? ' task' : ' tasks') + (rows.length < count ? ' from ' + count + ' lines' : ''),
      sub: rows.map(x => x.title).join(', '),
      actions: [{
        label: 'Undo',
        onPress: async () => {
          const r = await supabase.from('life_tasks').delete().in('id', (ins.data || []).map(x => x.id));
          if (r.error) setErr('Could not undo it: ' + r.error.message);
          await load();
        },
      }],
    });
    await load();
    return true;
  };

  // With route, the AI may also say it was not a task: then it goes where it belongs.
  // dayHint is the day being looked at, used when no day was named.
  const captureNote = async (raw, silent, forcedDate, route, dayHint) => {
    const body = (raw || '').trim();
    if (!body) return false;
    const itemCount = body.split('\n').map(l => l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/, '').trim()).filter(Boolean).length;
    if (itemCount > 1) return captureList(body, itemCount, silent, forcedDate, dayHint);
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    if (!silent) {
      pendDate.current = forcedDate || null;
      await saveDraft(uid, body, forcedDate);
    }
    const now = new Date();
    const opts = {
      body: {
        mode: 'capture',
        route: !!route,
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
    const { data, error } = await callAI(supabase, 'ai-sort', opts);
    if (route && !error && data && data.kind === 'work' && Array.isArray(data.work) && data.work.length) {
      setCapBusy(false);
      clearDraft();
      return barWork(data.work, body);
    }
    if (route && !error && data && ['feedback', 'question', 'search', 'note'].includes(data.kind)) {
      setCapBusy(false);
      clearDraft();
      return barSubmit(body, { question: 'ask', search: 'find' }[data.kind] || data.kind);
    }
    if (error || !data || data.error || !data.quadrant) {
      setCapBusy(false);
      if (!silent) {
        lastCap.current = () => captureNote(body, false, forcedDate, route, dayHint);
        setPending(body);
        setCapMsg(aiMessage(data, 'The AI could not sort that right now.') + (data && data.aiOff ? ' Pick a box yourself.' : ' Tap Try again, or pick a box yourself.'));
      }
      return false;
    }
    const due = forcedDate || data.due_date || dayHint || null;
    // "5am to 4pm" in the words wins over the AI's guess at the length.
    const span = data.kind === 'appointment' ? spanFromText(body) : null;
    if (span) Object.assign(data, { start_time: span.start, duration_min: span.dur });
    if (data.kind === 'appointment' && due) {
      const imp = data.importance === 'critical' || data.importance === 'important' ? data.importance : null;
      const evIns = await supabase.from('life_events').insert({
        title: data.title || body,
        event_date: due,
        start_time: data.start_time || null,
        duration_min: data.duration_min || 60,
        importance: imp,
        prep_min: imp && data.prep_min > 0 ? data.prep_min : null,
      }).select().single();
      setCapBusy(false);
      if (evIns.error) return notSaved(body, silent, evIns.error);
      if (!silent) clearDraft();
      setPlaced(null);
      setDid({
        title: 'Added appointment, ' + niceDate(due) + (data.start_time ? ', ' + rangeStr(data.start_time, data.duration_min || 60) : ''),
        sub: evIns.data.title,
        actions: [
          { label: 'Undo', onPress: () => dropRow('life_events', setEvents, events, evIns.data.id) },
          { label: 'Change', onPress: () => openEditEvent(evIns.data) },
        ],
      });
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
    setPlaced({ id: ins.data.id, title: ins.data.title, q: data.quadrant, due });
    addRow(setTasks, ins.data);
    load();
    return true;
  };

  const placePending = async qid => {
    lastCap.current = null;
    const title = pending;
    setPending(null);
    setCapMsg('');
    const ok = await safeAddTask({ title, quadrant: qid, area: 'Personal', due_date: pendDate.current });
    if (ok) clearDraft();
    else setPending(title);
  };

  const undoPlaced = async () => {
    const p = placed;
    if (!p) return;
    setPlaced(null);
    await dropRow('life_tasks', setTasks, tasks, p.id);
  };
  const changePlaced = () => {
    const t = placed && tasks.find(x => x.id === placed.id);
    setPlaced(null);
    if (t) openTaskTime(t, true);
  };

  useEffect(() => {
    if (!session || aiOk !== 'yes' || legacyRef.current || notes.length === 0) return;
    legacyRef.current = true;
    (async () => {
      for (const n of notes) {
        const ok = await captureNote(n.body, true);
        if (!ok) break;
        await supabase.from('life_inbox').delete().eq('id', n.id);
      }
      await load();
    })();
  }, [session, notes, aiOk]);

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
  const removeSiri = async () => {
    const d = await supabase.from('life_siri_tokens').delete().not('token', 'is', null);
    if (d.error) return setErr(d.error.message);
    return setSiriToken(null);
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
  const setWork = v => {
    setWorkState(v);
    AsyncStorage.setItem(WORK_STORE, JSON.stringify(v));
  };
  // Tapping Work above the hours of a day.
  const workMenu = ds => {
    const w = workWin(work, ds);
    const usual = work.days[fromStr(ds).getDay()];
    openMenu('Work on ' + WEEKDAYS[fromStr(ds).getDay()].slice(0, 3) + ', ' + niceDate(ds), [
      { label: w ? 'Change the hours for this day' : 'I am working this day', onPress: () => setWorkEdit({ ds, start: w ? w.start : usual.start, end: w ? w.end : usual.end }) },
      !!w && { label: 'Not working this day', onPress: () => setWork(setDay(work, ds, { off: true })) },
      !!work.over[ds] && { label: 'Back to my usual hours', onPress: () => setWork(setDay(work, ds, null)) },
    ]);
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
    dragFrom.current = null;

    setTimeout(measureTiles, 150);
  };
  const onDragMove = (x, y) => {
    if (!dragFrom.current) dragFrom.current = { x, y };
    const over = hitTile(x, y);
    if (over !== overRef.current) {
      overRef.current = over;
      if (over) buzzPick();
    }
    dragPos.setValue({ x: Math.max(8, Math.min(winW - 188, x - 90)), y: Math.max(8, y - 70) });
    setDrag(d => {
      if (!d || (d.moved && d.over === over)) return d;
      if (!d.moved) {
        // The matrix fades in once the task starts moving.
        dragFade.setValue(0);
        Animated.timing(dragFade, { toValue: 1, duration: 180, useNativeDriver: false }).start();
        setTimeout(measureTiles, 200);
      }
      return { ...d, moved: true, over };
    });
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
        const from = tk.quadrant;
        buzzDone();
        adjust(tk, over, tk.area);
        setDid({ title: 'Moved to ' + qOf(over).action, sub: tk.title, actions: [{ label: 'Undo', onPress: () => adjust(tk, from, tk.area) }] });
      }
      return;
    }
    if (!t) return;
    makeTask(t, over);
  };

  const onDragEnd = (px, py, t) => {
    // A tap or a tiny nudge is not a drop.
    const f = dragFrom.current;
    const far = !!f && Math.hypot(px - f.x, py - f.y) > 24;
    const x = far ? px : -1;
    const y = far ? py : -1;
    const hitNow = x >= 0 ? hitTile(x, y) : null;
    if (hitNow) track('matrix_drag');
    onDragEndCore(x, y, t);
    return !!hitNow;
  };

  // The "Try it once" step of setup: adds one thing with the AI and says what it became.
  const trySetup = async text => {
    const now = new Date();
    const opts = { body: { mode: 'capture', route: false, text, today: toStr(now), weekday: WEEKDAYS[now.getDay()], corrections: [] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data } = await callAI(supabase, 'ai-sort', opts);
    if (!data || data.error || !data.quadrant) return { err: aiMessage(data, 'The AI could not sort that right now.') };
    const due = data.due_date || null;
    const span = data.kind === 'appointment' ? spanFromText(text) : null;
    if (span) Object.assign(data, { start_time: span.start, duration_min: span.dur });
    if (data.kind === 'appointment' && due) {
      const r = await supabase.from('life_events').insert({ title: data.title || text, event_date: due, start_time: data.start_time || null, duration_min: data.duration_min || 60 }).select().single();
      if (r.error) return { err: 'Could not save it: ' + r.error.message };
      load();
      return { title: 'Added appointment, ' + niceDate(due) + (data.start_time ? ', ' + rangeStr(data.start_time, data.duration_min || 60) : ''), sub: r.data.title };
    }
    const r = await supabase.from('life_tasks').insert({ title: data.title || text, quadrant: data.quadrant, area: data.area || 'Personal', due_date: due, ai_quadrant: data.quadrant, ai_area: data.area || 'Personal' }).select().single();
    if (r.error) return { err: 'Could not save it: ' + r.error.message };
    track('task_add', { from: 'setup' });
    load();
    return { title: 'Added to ' + qOf(data.quadrant).action + (due ? ', due ' + niceDate(due) : ''), sub: r.data.title };
  };
  const doneSetup = ({ profile, tour }) => {
    const p = PROFILES.find(x => x.id === profile) || PROFILES[2];
    setSetupS(saveSetup({ done: true, profile: p.id, hidden: p.hidden, tourOffered: true }));
    track('settings_change', { key: 'setup_' + p.id });
    if (tour) setTourOpen(true);
  };
  const hiddenL = (setupS && setupS.hidden) || [];
  const setHidden = list => {
    setSetupS(saveSetup({ hidden: list }));
    track('settings_change', { key: 'pages_shown' });
    if (list.includes(tab)) setTab('Today');
    if (page !== 'plan' && list.includes(notesView)) setPage('plan');
  };
  const showPage = id => {
    if (hiddenL.includes(id)) setHidden(hiddenL.filter(x => x !== id));
  };
  const setProfile = id => {
    const p = PROFILES.find(x => x.id === id) || PROFILES[2];
    setSetupS(saveSetup({ profile: p.id }));
    setHidden(p.hidden);
  };
  const tourSeen = () => setSetupS(saveSetup({ tourOffered: true }));

  // Asks a question about everything in the app. The answer is only text, nothing is changed.
  const askAnswer = async text => {
    const q = text.trim();
    if (!q) return undefined;
    setAiUndo(null);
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
    lastAsk.current = () => askAnswer(q);
    const { data } = await callAI(supabase, 'ai-ask', opts);
    setAiBusy(false);
    if (data && data.answer) {
      lastAsk.current = null;
      return setAiAnswer({ q, text: data.answer, items: Array.isArray(data.items) ? data.items : [] });
    }
    return setAiErr(aiMessage(data, 'Could not reach the AI. Check your connection and try again.'));
  };
  const askAI = async (mode, said) => {
    const askText = said == null ? aiText : said;
    lastAsk.current = () => askAI(mode, askText);
    setAiUndo(null);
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
    const { data } = await callAI(supabase, 'ai-sort', opts);
    setAiBusy(false);
    if (!data || data.error) return setAiErr(aiMessage(data));
    lastAsk.current = null;
    setAiSummary(data.summary || '');
    setAiOut((data.suggestions || []).map((x, i) => ({ ...x, key: 'sg' + i })));
    setAiPlan((data.plan || []).map((x, i) => ({ ...x, key: 'pl' + i })));
    setAiRoutines((data.routines || []).map((x, i) => ({ ...x, key: 'rt' + i })));
  };
  // After you approve something the AI suggested, one tap puts it back the way it was.
  const backOut = (label, undoIt, restore) => setAiUndo({ label, run: async () => {
    setAiUndo(null);
    await undoIt();
    if (restore) restore();
    track('undo_used', { from: 'ai' });
    await load();
  } });
  const approve = async sg => {
    if (sg.task_id) {
      const t = tasks.find(x => x.id === sg.task_id) || { id: sg.task_id };
      await adjust(t, sg.quadrant, sg.area);
      if (t.quadrant) backOut('Moved "' + (t.title || sg.title) + '"', () => supabase.from('life_tasks').update({ quadrant: t.quadrant, area: t.area || 'Personal' }).eq('id', t.id), () => setAiOut(c => [sg].concat(c)));
    } else {
      const r = await supabase.from('life_tasks').insert({ title: sg.title, quadrant: sg.quadrant, area: sg.area, due_date: sg.due_date || null }).select('id').single();
      if (r.error) return setErr(r.error.message);
      backOut('Added "' + sg.title + '"', () => supabase.from('life_tasks').delete().eq('id', r.data.id), () => setAiOut(c => [sg].concat(c)));
      await load();
    }
    setAiOut(c => c.filter(x => x.key !== sg.key));
    return undefined;
  };
  const reject = sg => setAiOut(c => c.filter(x => x.key !== sg.key));
  const keepTimes = ids => tasks.filter(t => ids.includes(t.id)).map(t => ({ id: t.id, start_time: t.start_time || null, duration_min: t.duration_min || null, due_date: t.due_date || null }));
  const putTimes = list => Promise.all(list.map(o => supabase.from('life_tasks').update({ start_time: o.start_time, duration_min: o.duration_min, due_date: o.due_date }).eq('id', o.id)));
  const approvePlan = async p => {
    const before = keepTimes([p.task_id]);
    const r = await supabase.from('life_tasks').update({ start_time: p.start_time, duration_min: p.duration_min, due_date: toStr(new Date()) }).eq('id', p.task_id);
    if (!r.error) backOut('Scheduled 1 task', () => putTimes(before), () => setAiPlan(c => [p].concat(c)));
    if (r.error) return setErr(r.error.message);
    setAiPlan(c => c.filter(x => x.key !== p.key));
    await load();
  };
  const approveAllPlan = async () => {
    const day = toStr(new Date());
    const all = aiPlan.slice();
    const before = keepTimes(all.map(p => p.task_id));
    backOut('Scheduled ' + all.length + (all.length === 1 ? ' task' : ' tasks'), () => putTimes(before), () => setAiPlan(all));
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
    backOut('Added routine "' + rt.title + '"', () => supabase.from('life_routines').delete().eq('id', r.data.id), () => setAiRoutines(c => [rt].concat(c)));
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
    setAiUndo(null);
    setSheet(which);
  };

  const tabSelect = key => {
    micLast.current = 0; // a tap on another tab ends a double tap on Audio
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

  // Swipe from the left edge to go back. An open Matrix box goes back to the four boxes.
  const boxShown = !!sel && (tab === 'Matrix' || (tab === 'Today' && page === 'notes' && notesView === 'matrix'));
  useEdgeBack(boxShown, () => setSel(null));
  const topBack = useTopBack();

  if (session === undefined || (session && (aiOk === null || setupS === null))) {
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
              <Input style={s.input} placeholder='Email' placeholderTextColor='#b2b8c1' autoCapitalize='none' keyboardType='email-address' value={email} onChangeText={setEmail} />
              <Input style={s.input} placeholder='Password' placeholderTextColor='#b2b8c1' secureTextEntry autoCapitalize='none' value={password} onChangeText={setPassword} />
              <View style={s.row}>
                <Btn solid label='Sign in' onPress={signIn} />
                <Btn label='Create account' onPress={signUp} />
              </View>
              {!!authMsg && <Text style={[s.small, { marginTop: 8 }]}>{authMsg}</Text>}
            </View>
            <Pressable onPress={openPrivacy} accessibilityRole='link' style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#78e2c3', fontSize: 15, fontWeight: '600' }}>Privacy policy</Text>
            </Pressable>
            <Text style={s.notice}>{SHOWN()}</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  if (aiOk === 'ask') return <AiConsent onAnswer={answerAi} />;
  if (setupS && !setupS.done && firstData && firstData.n === 0) return <Setup aiOn={aiOk === 'yes'} onTry={trySetup} onDone={doneSetup} />;

  const today = toStr(new Date());
  const quad = sel ? qOf(sel) : null;
  const inQuad = qid => tasks.filter(t => t.quadrant === qid);
  // In Schedule, a task with a date is already scheduled: it shows on its day, not in the box.
  const inBox = (qid, t) => !t.done && !(qid === 'schedule' && t.due_date);
  const openCount = tasks.filter(t => !t.done).length;
  const feedUrl = feedToken ? SUPABASE_URL + '/functions/v1/calendar-feed?t=' + feedToken : '';
  const siriUrl = SUPABASE_URL + '/functions/v1/siri-capture';
  const nextHour = () => clamp(new Date().getHours() + 1, 0, 23);
  const pageLocked = tab === 'Today' && page === 'plan';
  const recVisible = tab === 'Audio' || tab === 'Recordings' || (tab === 'Today' && page === 'notes' && notesView === 'record');

  const shownDay = page === 'plan' ? addDays(today, viewOff) : today;
  const weekday = WEEKDAYS[fromStr(shownDay).getDay()];
  const dayHeading = (Math.abs(viewOff) > 1 && page === 'plan' ? '' : weekday.slice(0, 3) + ', ') + niceDate(shownDay);
  const dayTitle = shownDay === today ? 'Today' : shownDay === addDays(today, 1) ? 'Tomorrow' : shownDay === addDays(today, -1) ? 'Yesterday' : weekday;

  // Day / Notes / Audio / Photos row under the title
  const goTodayView = v => {
    showPage(v === 'record' ? 'Audio' : v);
    if (v === 'record') {
      setTab('Audio');
      setSel(null);
      return;
    }
    if (v === 'photos') {
      setGalleryOpen(true);
      return;
    }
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
    if (kind === 'notes' && x) setTimeout(() => setNoteReq({ id: x.id, until: Date.now() + 2000 }), 450);
    if (kind !== 'task' && kind !== 'event') return goTodayView(kind);
    // Let search close first, so the next sheet can open.
    setTimeout(() => (kind === 'task' ? openTaskTime(x, true) : openEditEvent(x)), 450);
    return undefined;
  };
  // Opens something listed under an Ask AI answer.
  const pickAnswer = it => {
    const row = it.kind === 'task' ? tasks.find(t => t.id === it.id) : it.kind === 'event' ? events.find(e => e.id === it.id) : it.kind === 'note' ? pins.find(p => p.id === it.id) : null;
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
    setDropMsg('');
    return setDid({ title: 'Saved as feedback. Thanks!', sub: fb.body, actions: [{ label: 'Make it a task', onPress: () => captureNote(text, false) }] });
  };
  // Work hours typed in the bar, as the AI read them.
  const barWork = (list, text) => {
    const before = work;
    const next = readWork(before, list);
    if (!next) {
      capDraft.current = text;
      setBarKey(n => n + 1);
      return setErr('I could not tell which days or hours you meant. You can set work hours in Settings, under Work.');
    }
    setWork(next.work);
    return setDid({
      title: 'Work set: ' + next.said,
      sub: text,
      actions: [{ label: 'Undo', onPress: () => { setWork(before); setDid(null); } }],
    });
  };
  // "alarm 6 AM tomorrow" typed in the bar.
  const barAlarm = async text => {
    const r = readAlarm(text);
    if (!r) {
      capDraft.current = text;
      setBarKey(n => n + 1);
      return setErr('Say when, like "alarm 6:30 AM tomorrow" or "alarm in 20 minutes".');
    }
    const a = await setAlarm({ at: r.at, title: r.title, key: null });
    if (a.err) {
      capDraft.current = text;
      setBarKey(n => n + 1);
      return setErr(a.err);
    }
    return setDid({
      title: (a.kind === 'alarm' ? 'Alarm set for ' : 'Reminder set for ') + alarmWhen(a.at),
      sub: a.kind === 'alarm' ? a.title : a.title + '. A real alarm needs the new build of the app, so this comes as a reminder.',
      actions: [{ label: 'Undo', onPress: () => { cancelAlarm(a.id); setDid(null); } }],
    });
  };
  const barNote = async text => {
    setCapBusy(true);
    const r = await supabase.from('life_notes').insert({ body: readNote(text) }).select().single();
    setCapBusy(false);
    if (r.error) {
      capDraft.current = text;
      setBarKey(n => n + 1);
      return setErr('Could not save the note: ' + r.error.message);
    }
    noteSaved(r.data);
    return setDid({
      title: 'Saved as a note',
      sub: r.data.body,
      actions: [
        { label: 'Undo', onPress: () => dropRow('life_notes', setPins, pins, r.data.id) },
        { label: 'Open', onPress: () => pickFound('notes', r.data) },
      ],
    });
  };
  const barSubmit = (text, mode) => {
    setPlaced(null);
    setDid(null);
    track('ai_bar_send', { kind: mode || 'add' });
    if (mode === 'find') track('search');
    if (mode === 'ask') track('ask');
    if (mode === 'add') return captureNote(text, false, null, true, pageLocked && shownDay !== today ? shownDay : null);
    Keyboard.dismiss();
    if (mode === 'feedback') return barFeedback(text);
    if (mode === 'note') return barNote(text);
    if (mode === 'alarm') return barAlarm(text);
    if (mode === 'team') {
      setTeamReq({ text: readTeam(text) });
      return goTodayView('team');
    }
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
  // Tap opens Audio, or stops a recording. Holding starts one from any screen.
  // One tap opens Audio right away. A second tap within 300 ms starts recording. While recording, a tap stops it.
  const micTap = () => {
    const now = Date.now();
    const last = micLast.current;
    micLast.current = now;
    if (now < micQuiet.current) return undefined;
    if (recState.rec) {
      // A single touch must not stop a recording: tap twice quickly, or hold.
      if (now - last < 300) {
        buzzDone();
        micQuiet.current = now + 800;
        return setStopTick(n => n + 1);
      }
      buzzPick();
      return goTodayView('record');
    }
    if (now - last < 300) {
      buzzLift();
      micQuiet.current = now + 800;
      return setRecTick(n => n + 1);
    }
    buzzPick();
    return goTodayView('record');
  };
  const micHold = () => {
    if (recState.rec) {
      buzzDone();
      micQuiet.current = Date.now() + 800;
      return setStopTick(n => n + 1);
    }
    buzzLift();
    return setRecTick(n => n + 1);
  };
  recNow.current = () => {
    goTodayView('record');
    if (!recState.rec) setRecTick(n => n + 1);
  };
  if (recWait.current) {
    recWait.current = false;
    setTimeout(() => recNow.current && recNow.current(), 600);
  }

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
      date: t.due_date || (keepNoTime ? null : addDays(toStr(new Date()), viewOff)),
      box: t.quadrant,
      area: t.area,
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
    setTimeEdit({ key: 'new', kind: 'event', id: null, date: d || addDays(toStr(new Date()), viewOff), title: '', h: h == null ? nextHour() : h, m: m || 0, dur: 60, allDay: false, hadTime: false, isNew: true, imp: null, prep: 0, status: null, statusAt: null, repeat: 'none', client: '' });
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
      const was = tasks.find(x => x.id === te.id);
      const moved = !!was && (was.quadrant !== te.box || was.area !== te.area);
      const r = await patchTask(te.id, { title: te.title.trim(), start_time: start, duration_min: start ? te.dur : null, due_date: te.date, importance: imp, prep_min: prep, ...(moved ? { quadrant: te.box, area: te.area, ai_quadrant: null, ai_area: null } : {}), ...more });
      if (r.error) setTimeEdit(te);
      else if (moved) await logCorrection(was, te.box, te.area);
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
      if (!r.error) track('appt_add');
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
    await dropRow('life_tasks', setTasks, tasks, te.id, true);
  };
  const setEventStatus = (e, v) => patchEvent(e.id, { status: v, status_at: new Date().toISOString() });

  const renderTimeHeader = () => {
    const te = timeEdit;
    const ready = !!te.title.trim();
    const side = { minWidth: 76, minHeight: 44, justifyContent: 'center' };
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingHorizontal: 16, marginTop: 4 }}>
        <Pressable onPress={() => setTimeEdit(null)} accessibilityRole='button' style={side}>
          <Text style={{ color: '#d2d6dc', fontSize: 17 }}>Cancel</Text>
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
    const group = { backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14, marginBottom: 14 };
    const line = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 };
    const rule = { borderTopWidth: 1, borderTopColor: '#585d66' };
    const label = { color: '#edf1f8', fontSize: 17 };
    const head = [s.small, { marginBottom: 6, marginLeft: 4 }];
    const pickRow = (k, name, value, top) => (
      <Pressable onPress={() => flip(k)} accessibilityRole='button' accessibilityState={{ expanded: te.open === k }} style={[line, top && rule]}>
        <Text style={label}>{name}</Text>
        <Text style={{ color: te.open === k ? '#78e2c3' : '#d2d6dc', fontSize: 17, fontWeight: '600' }}>{value}</Text>
      </Pressable>
    );
    const pickStatus = v => upd(te.status === v ? { status: null, statusAt: null } : { status: v, statusAt: new Date().toISOString() });
    const dayName = !te.date ? '' : te.date === today ? 'Today' : te.date === addDays(today, 1) ? 'Tomorrow' : WEEKDAYS[fromStr(te.date).getDay()].slice(0, 3);
    return (
      <View>
        {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
        <Input style={[s.input, { marginBottom: 14 }]} placeholder={te.kind === 'event' ? 'What is it? (for example, Dentist)' : 'Task'} placeholderTextColor='#b2b8c1' value={te.title} onChangeText={v => upd({ title: v })} returnKeyType='done' />

        <View style={group}>
          {pickRow('date', 'Date', te.date ? dayName + ', ' + niceDate(te.date) : 'No date', false)}
          {te.open === 'date' && (
            <View style={{ paddingBottom: 10 }}>
              <DatePick calendarOnly today={today} current={te.date} onPick={d => upd({ date: d, open: null })} />
              {te.kind === 'task' && !!te.date && <View style={s.row}><Btn label='No date' color='#d2d6dc' onPress={() => upd({ date: null, allDay: true, repeat: 'none', open: null })} /></View>}
            </View>
          )}
          <View style={[line, rule]}>
            <Text style={label}>{te.kind === 'event' ? 'All day' : 'No set time'}</Text>
            <Switch value={te.allDay} onValueChange={v => upd({ allDay: v, open: null, ...(!v && !te.date ? { date: today } : {}) })} trackColor={{ true: '#34c759' }} />
          </View>
          {!te.allDay && pickRow('time', 'Starts', fmtTime(hhmm(te.h, te.m)), true)}
          {!te.allDay && te.open === 'time' && <View style={{ paddingBottom: 10 }}><TimeWheels h={te.h} m={te.m} onChange={p => upd(p)} /></View>}
          {!te.allDay && pickRow('len', 'Length', durLabel(te.dur), true)}
          {!te.allDay && te.open === 'len' && <View style={{ paddingBottom: 10 }}><LengthWheel dur={te.dur} onChange={d => upd({ dur: d })} /></View>}
          {!te.allDay && pickRow('end', 'Ends', fmtTime(hhmm(Math.floor(((te.h * 60 + te.m + te.dur) % 1440) / 60), (te.h * 60 + te.m + te.dur) % 60)) + (te.h * 60 + te.m + te.dur >= 1440 ? ' (next day)' : ''), true)}
          {!te.allDay && te.open === 'end' && (() => {
            // Picking the end sets the length, any length. An end before the start means the next day.
            const endM = (te.h * 60 + te.m + te.dur) % 1440;
            return (
              <View style={{ paddingBottom: 10 }}>
                <TimeWheels h={Math.floor(endM / 60)} m={endM % 60} onChange={p => {
                  let d = p.h * 60 + p.m - (te.h * 60 + te.m);
                  if (d <= 0) d += 1440;
                  upd({ dur: d });
                }} />
              </View>
            );
          })()}
        </View>

        {te.kind === 'task' && (
          <View style={{ marginBottom: 14 }}>
            <Text style={head}>Box</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 6 }}>
              {Q.map(x => {
                const on = te.box === x.id;
                return (
                  <Pressable key={x.id} onPress={() => upd({ box: x.id })} accessibilityRole='button' accessibilityLabel={x.action + ', ' + x.label} accessibilityState={{ selected: on }} style={{ width: '48.5%', minHeight: 56, marginBottom: 8, borderRadius: 12, borderWidth: 2, borderColor: on ? x.color : '#36393f', backgroundColor: on ? x.color + '33' : '#36393f', paddingHorizontal: 12, justifyContent: 'center' }}>
                    <Text style={{ color: x.color, fontSize: 16, fontWeight: '800' }}>{x.action + (on ? '  \u2713' : '')}</Text>
                    <Text numberOfLines={1} style={{ color: '#b4bac3', fontSize: 11 }}>{x.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Segmented items={[{ id: 'Personal', label: 'Personal' }, { id: 'Work', label: 'Work' }]} value={te.area} onChange={v => upd({ area: v })} />
          </View>
        )}

        <Text style={head}>Importance</Text>
        <View style={{ marginBottom: 14 }}>
          <Segmented items={IMPS.map(x => ({ id: x[0], label: x[1] }))} value={te.imp || 'normal'} onChange={v => upd({ imp: v === 'normal' ? null : v })} />
        </View>
        <Text style={head}>Time to get ready</Text>
        <View style={{ marginBottom: 14 }}>
          <Segmented items={PREP_SHORT.map(x => ({ id: x[0], label: x[1] }))} value={te.prep || 0} onChange={v => upd({ prep: v })} />
        </View>

        {extra.client && (
          <View style={{ marginBottom: clients.length > 0 ? 6 : 0 }}>
            <Input style={[s.input, { marginBottom: 8 }]} placeholder='Client or job (optional)' placeholderTextColor='#b2b8c1' value={te.client} onChangeText={v => upd({ client: v })} maxLength={60} returnKeyType='done' />
            {clients.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled'>
                {clients.map(c => <Btn key={c} label={c} color='#d2d6dc' solid={te.client.trim() === c} onPress={() => upd({ client: te.client.trim() === c ? '' : c })} />)}
              </ScrollView>
            )}
          </View>
        )}
        {extra.repeat && (
          <View style={{ marginBottom: 14 }}>
            <Text style={head}>Repeats</Text>
            <Segmented items={REPEATS} value={te.repeat} onChange={v => upd({ repeat: v, ...(v !== 'none' && !te.date ? { date: today } : {}) })} />
          </View>
        )}
        {te.kind === 'event' && !te.isNew && (
          <View style={{ marginBottom: 14 }}>
            <Text style={head}>How did it go? (tap again to clear)</Text>
            <Segmented items={[{ id: 'completed', label: 'Completed', color: '#78e2c3' }, { id: 'missed', label: 'Missed', color: '#ff8a8a' }]} value={te.status} onChange={pickStatus} />
          </View>
        )}

        {!te.isNew && (
          <View style={group}>
            {te.kind === 'task' && te.hadTime && (
              <Pressable onPress={clearTaskTime} accessibilityRole='button' style={[line, { justifyContent: 'center' }]}>
                <Text style={{ color: '#edf1f8', fontSize: 17 }}>Clear time</Text>
              </Pressable>
            )}
            <Pressable onPress={te.kind === 'task' ? deleteTaskEdit : deleteEvent} accessibilityRole='button' style={[line, { justifyContent: 'center' }, te.kind === 'task' && te.hadTime && rule]}>
              <Text style={{ color: '#ff8a8a', fontSize: 17 }}>{te.kind === 'task' ? 'Delete task' : 'Delete appointment'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  // The one short line under a task: its time, or the day it is due.
  const lineOf = t => {
    const late = !t.done && t.due_date && t.due_date < today;
    const day = !t.due_date || t.due_date === today ? '' : niceDate(t.due_date);
    if (late) return 'Was due ' + day;
    if (t.start_time) return (day ? day + ', ' : '') + rangeStr(t.start_time, t.duration_min);
    return t.due_date ? 'Due ' + (day || 'today') : '';
  };
  const taskCard = t => (
    <TaskRow key={t.id} drag={t.done ? null : { task: t, start: onDragStart, move: onDragMove, end: onDragEnd }} onHold={() => holdTask(t, { onEdit: () => openTaskTime(t, true), onToggle: () => toggle(t), onDelete: () => remove(t.id) })} title={t.title} line={t.done ? (t.completed_at ? 'Done ' + shortDate(new Date(t.completed_at)) : '') : lineOf(t)} late={!t.done && !!t.due_date && t.due_date < today} color={qOf(t.quadrant).color} done={t.done} onPress={() => openTaskTime(t, true)} onToggle={() => toggle(t)} />
  );

  const eventCard = e => (
    <Pressable key={e.id} onLongPress={() => holdEvent(e, { onEdit: () => openEditEvent(e), onDelete: () => removeEvent(e.id) })} delayLongPress={400} onPress={() => openEditEvent(e)} accessibilityRole='button' style={[s.event, e.status === 'completed' && { opacity: 0.7 }, e.status === 'missed' && { borderLeftWidth: 4, borderLeftColor: '#ff8a8a' }]}>
      <Text style={[s.body, e.status === 'completed' && s.done]}>{e.title}</Text>
      <Text style={[s.small, e.status === 'missed' && { color: '#ff9797' }]}>{(e.start_time ? rangeStr(e.start_time, e.duration_min) : 'All day') + statusTag(e.status)}</Text>
    </Pressable>
  );

  // live: the drop targets while a task is dragged. full: the Matrix page, with more of each list.
  const renderMatrix = (live, full) => (
    <View style={s.grid}>
      {Q.map(q => {
        const open = inQuad(q.id).filter(t => inBox(q.id, t));
        const hot = !!drag && drag.over === q.id;
        return (
          <Pressable key={q.id} ref={live ? r => { tileRefs.current[q.id] = r; } : undefined} onPress={() => setSel(q.id)} accessibilityRole='button' accessibilityLabel={q.action + ', ' + q.label + ', ' + open.length + ' open'} style={[s.tile, { borderTopColor: q.color, minHeight: full ? 150 : 0, padding: full ? 12 : 8, marginBottom: 8, borderRadius: 12 }, hot && { borderWidth: 2, borderColor: q.color, backgroundColor: q.color + '33' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={[s.tileAction, { color: q.color, fontSize: 16 }]}>{q.action}</Text>
              <Text style={[s.tileCount, { fontSize: 20, marginVertical: 0 }]}>{open.length}</Text>
            </View>
            <Text style={[s.tileLabel, { marginTop: 0, fontSize: 11 }]} numberOfLines={1}>{q.label}</Text>
            {open.slice(0, full ? 4 : 1).map(t => (
              <Text key={t.id} style={[s.tileTask, { fontSize: full ? 13 : 12, lineHeight: full ? 18 : 16 }]} numberOfLines={1}>{'- ' + t.title}</Text>
            ))}
            {open.length > (full ? 4 : 1) && <Text style={[s.tileTask, { fontSize: 12, lineHeight: 16 }]}>{'+' + (open.length - (full ? 4 : 1)) + ' more'}</Text>}
          </Pressable>
        );
      })}
    </View>
  );

  const renderQuadrant = () => {
    const list = inQuad(quad.id);
    const openL = list.filter(t => inBox(quad.id, t));
    const doneL = list.filter(t => t.done);
    const schedL = list.filter(t => !t.done && !inBox(quad.id, t)).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
    return (
      <View>
        <Pressable onPress={() => setSel(null)} accessibilityRole='button' style={[s.backBtn, { paddingVertical: 10 }]}>
          <Text style={s.backText}>{'< Back'}</Text>
        </Pressable>
        <Text style={[s.qTitle, { color: quad.color }]}>{quad.action}</Text>
        <Text style={s.muted}>{quad.label}</Text>
        {quad.id === 'limit' && (
          <View style={[s.row, { marginTop: 8 }]}>
            <Btn solid label='Team list' a11y='Open the Team list: work for your team, with photos' onPress={() => goTodayView('team')} />
          </View>
        )}
        {openL.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>{schedL.length > 0 ? 'Everything here has a day.' : doneL.length > 0 ? 'All done here.' : 'Nothing here yet.'}</Text>}
        {openL.map(t => taskCard(t))}
        {schedL.length > 0 && <Text style={[s.small, { marginTop: 14, marginBottom: 6 }]}>{'Scheduled (' + schedL.length + ')'}</Text>}
        {schedL.map(t => (
          <View key={'sc' + t.id}>
            <Text style={[s.small, { color: '#78e2c3', marginBottom: 2 }]}>{(t.due_date === today ? 'Today' : niceDate(t.due_date)) + (t.start_time ? ', ' + fmtTime(t.start_time) : '')}</Text>
            {taskCard(t)}
          </View>
        ))}
        {doneL.length > 0 && <Text style={[s.small, { marginTop: 14, marginBottom: 6 }]}>{'Completed (' + doneL.length + ')'}</Text>}
        {doneL.map(t => taskCard(t))}
        <View style={s.card}>
          <Input style={s.input} placeholder={'Add to ' + quad.action} placeholderTextColor='#b2b8c1' value={text} onChangeText={setText} onSubmitEditing={() => add(quad.id)} />
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
            {['Personal', 'Work'].map(a => (
              <Btn key={a} label={a} color='#d2d6dc' solid={area === a} onPress={() => setArea(a)} />
            ))}
            <Btn label='Add' solid onPress={() => add(quad.id)} />
          </View>
        </View>
      </View>
    );
  };

  // "Make tasks from note": the AI finds the tasks in a note, with due dates; you pick which to add.
  const noteAi = {
    suggest: async text => {
      const now = new Date();
      const opts = { body: { mode: 'sort', text, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
      if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
      const { data } = await callAI(supabase, 'ai-sort', opts);
      const list = data && Array.isArray(data.suggestions) ? data.suggestions.filter(x => x && x.title && x.quadrant) : [];
      if (!list.length) return { err: data && data.error ? aiMessage(data) : 'The AI did not find any tasks in this note.' };
      return { list: list.map(x => ({ title: x.title, quadrant: x.quadrant, area: x.area || 'Personal', due_date: x.due_date || null })) };
    },
    add: async list => {
      const rows = list.map(x => ({ title: x.title, quadrant: x.quadrant, area: x.area, due_date: x.due_date, ai_quadrant: x.quadrant, ai_area: x.area }));
      const ins = await supabase.from('life_tasks').insert(rows).select('id');
      if (ins.error) return { err: 'Could not add them: ' + ins.error.message };
      track('task_add', { from: 'note_ai', n: rows.length });
      load();
      return { ids: (ins.data || []).map(x => x.id) };
    },
    undo: async ids => {
      const r = await supabase.from('life_tasks').delete().in('id', ids);
      if (r.error) setErr('Could not undo it: ' + r.error.message);
      else track('undo_used', { from: 'note_ai' });
      load();
    },
  };
  const notesProps = { noteAi: aiOk === 'yes' ? noteAi : null, notes: pins, supabase, reload: load, userId: session.user.id, onSaved: noteSaved, onDelete: removeNote, onMakeTask: makeTask, newTick: noteTick, openReq: noteReq, onEditing: setNoteEditing, onDragStart, onDragMove, onDragEnd };
  // Typed under an answer: usually another question, but it can also be something to add.
  const askOrAdd = text => {
    if (!wantsAdd(text)) return askAnswer(text);
    setSheet(null);
    setAiText('');
    return barSubmit(text.trim(), 'add');
  };
  const retryAsk = () => {
    const f = lastAsk.current;
    lastAsk.current = null;
    if (f) f();
  };
  const aiProps = { aiUndo, onRetry: lastAsk.current && aiErr && !aiBusy ? retryAsk : null, aiAnswer, askAnswer: askOrAdd, pickAnswer, aiErr, aiBusy, aiText, setAiText, askAI, openCount, aiSummary, aiOut, approve, reject, aiPlan, setAiPlan, approvePlan, approveAllPlan, aiRoutines, approveRoutine, rejectRoutine };
  const keyProps = { geminiKey, keyDraft, setKeyDraft, saveKey, clearKey };
  const fbProps = { fbKind, setFbKind, fbText, setFbText, fbMsg, fbBusy, sendFeedback };
  const siriProps = { siriToken, siriUrl, createSiri, resetSiri, removeSiri };
  const pq = placed ? qOf(placed.q) : null;

  const titleEl = (
    <View style={s.titleRow}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 46 }}>
        {tab === 'Today' ? (
          <>
          <Pressable onPress={() => { track('month_open'); setMonthOpen(true); }} accessibilityRole='button' accessibilityLabel={dayTitle + ', ' + dayHeading + '. Show the month'} hitSlop={6} style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
            <Text style={[s.title, { marginBottom: 0 }]} numberOfLines={1}>{dayTitle}</Text>
            <Text style={[s.small, { fontSize: 14, marginLeft: 8, flexShrink: 1 }]} numberOfLines={1}>{dayHeading}</Text>
            <Text style={{ color: '#78e2c3', fontSize: 15, marginLeft: 4, marginRight: 8 }}>{'\u25BE'}</Text>
          </Pressable>
          </>
        ) : (
          <Text style={[s.title, { marginBottom: 0, flex: 1 }]} numberOfLines={1}>{tab}</Text>
        )}
        <Pressable onPress={() => setVerOpen(true)} hitSlop={10} accessibilityRole='button' accessibilityLabel={'Life In Order. Version history. This is ' + SHOWN()} style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#78e2c3', fontSize: 10, fontWeight: '800', letterSpacing: 1 }}>LIFE / IN ORDER</Text>
          <Text style={{ color: '#78e2c3', fontSize: 12, fontWeight: '700' }}>{SHOWN()}</Text>
        </Pressable>
      </View>
      {tab === 'Matrix' && !quad && <Text style={s.muted}>{openCount + ' open tasks. Tap a box to open it.'}</Text>}
    </View>
  );

  const notices = (
    <>
      {!!err && !timeEdit && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{err}</Text>}

      {waiting > 0 && <Text style={[s.small, { color: '#d2d6dc', marginBottom: 6 }]}>{waiting + (waiting === 1 ? ' task is' : ' tasks are') + ' saved on this phone and will be sent when you are back online.'}</Text>}
    </>
  );

  // The Day / Notes / Reminders / Team pages. Audio is its own screen, outside the pages.
  const pagerOn = tab === 'Today' && !recVisible;
  const PAGE_IDS = ['plan', 'notes', 'reminders', 'team', 'matrix'].filter(id => id === 'plan' || !hiddenL.includes(id));
  const at = id => PAGE_IDS.indexOf(id);
  const pageAt = Math.max(0, at(page === 'plan' ? 'plan' : notesView));
  trackScreen(recVisible ? 'audio' : pagerOn ? (PAGE_IDS[pageAt] === 'plan' ? 'day' : PAGE_IDS[pageAt]) : String(tab).toLowerCase());
  const goPage = i => {
    track('page_swipe');
    setTab('Today');
    const id = PAGE_IDS[i] || 'plan';
    setPage(id === 'plan' ? 'plan' : 'notes');
    if (id !== 'plan') setNotesView(id);
  };
  const hold = i => ({ live: pagerOn && pageAt === i, awake: pagerOn, moving: pagerMoving });
  const ready = i => warm || pageAt === i;

  const content = (
    <>
      {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

      {tab === 'Report' && <Report tasks={tasks} openCount={openCount} advanced={{ events, notes: pins, hrs, cap, supabase, reloadTick, onOpenTask: t => openTaskTime(t, true) }} />}

      {tab === 'Settings' && (
        <View>
          <Settings openReminders={() => goTodayView('reminders')} work={work} setWork={setWork} hrs={hrs} setHrs={setHrs} themeMode={themeMode} setThemeMode={saveTheme} cap={cap} saveCap={saveCap} />
          <Group title='AI' note={aiOk === 'yes' ? 'Google Gemini sorts what you add, answers questions, writes transcripts and reads photos.' : siriToken ? 'Off in the app. Your Siri shortcut may still use AI. To stop that, remove its key under Siri.' : 'Off. Nothing is sent to Google.'}>
            <SwitchRow label='Use AI' value={aiOk === 'yes'} onChange={v => (!v ? answerAi('no') : recState.rec ? setErr('Stop the recording first, then turn AI on.') : setAiOk('ask'))} />
            {aiOk === 'yes' && <Fold label='Gemini key' value={geminiKey ? 'Saved' : ''}><KeyCard {...keyProps} /></Fold>}
            {aiOk === 'yes' && <AiUsage supabase={supabase} />}
          </Group>
          <Group title='Family' note='Link with family members to see each other on the Day planner. Each of you chooses what the other sees.'>
            <FamilySettings supabase={supabase} me={session.user.id} people={famPeople} reload={() => loadFamRef.current()} />
          </Group>
          <Group title='Connections'>
            <Fold label='Phone calendar' value={feedToken ? 'On' : 'Off'}><PhoneCalendarCard feedToken={feedToken} feedUrl={feedUrl} createFeed={createFeed} resetFeed={resetFeed} /></Fold>
            <Row label='Siri' value={'\u203a'} onPress={() => openSheet('siri')} />
          </Group>
          <Group title='Account' note={'Signed in as ' + (session.user.email || '')}>
            <Row label='Sign out' onPress={() => supabase.auth.signOut()} />
            <Row label='Delete account' danger onPress={() => openSheet('delete')} />
          </Group>
          <Group title='Getting started' note='Hidden pages and tabs come back when you turn them on here.'>
            <Row label='How to use Life In Order' value={'\u203a'} onPress={() => setTourOpen(true)} />
            <View style={{ paddingVertical: 8 }}>
              <Segmented items={PROFILES.map(p => ({ id: p.id, label: p.label.replace(' life', '') }))} value={(setupS && setupS.profile) || 'both'} onChange={setProfile} />
            </View>
            {HIDEABLE.map(h => <SwitchRow key={h.id} label={'Show ' + h.label} value={!hiddenL.includes(h.id)} onChange={v => setHidden(v ? hiddenL.filter(x => x !== h.id) : hiddenL.concat([h.id]))} />)}
          </Group>
          <Group title='Your data'>
            <Row label='Recently deleted' value={'\u203a'} onPress={() => setBinOpen(true)} />
            <Row label='Arrange bottom tabs' value={'\u203a'} onPress={() => setArrangeOpen(true)} />
          </Group>
          <Group title='About'>
            <Row label='Version' value={versionWithBuild().replace(/^Version /, '')} />
            {!!updateLine() && <Row label='Update' value={updateLine()} />}
            <Row label='Privacy policy' value={'\u203a'} onPress={openPrivacy} />
            {!!SUPPORT_EMAIL && <Row label='Email support' value={'\u203a'} onPress={openSupport} />}
            <Row label='Send feedback' value={'\u203a'} onPress={() => openSheet('feedback')} />
          </Group>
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
                    <Text style={[s.small, { color: '#ff8a8a', padding: 10 }]}>Remove</Text>
                  </Pressable>
                </View>
              ))}
              <Input style={[s.input, { marginTop: 10 }]} placeholder='Add a step' placeholderTextColor='#b2b8c1' value={drafts[r.id] || ''} onChangeText={v => setDrafts(c => ({ ...c, [r.id]: v }))} onSubmitEditing={() => addStep(r)} />
              <View style={[s.row, { justifyContent: 'flex-end' }]}>
                <Btn label='Delete routine' color='#ff8a8a' onPress={() => removeRoutine(r.id)} />
                <Btn label='Reset' color='#d2d6dc' onPress={() => resetRoutine(r)} />
                <Btn label='Add step' onPress={() => addStep(r)} />
              </View>
            </View>
          ))}
          <View style={s.card}>
            <Input style={s.input} placeholder='Name a new routine' placeholderTextColor='#b2b8c1' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
            <Btn solid label='Create routine' onPress={addRoutine} />
          </View>
        </View>
      )}
    </>
  );

  const camEl = session ? (
    <CameraButton
      supabase={supabase}
      userId={session.user.id}
      geminiKey={geminiKey}
      inline
      draft={capDraft}
      onGallery={() => setGalleryOpen(true)}
      onSaved={r => {
        if (r.err) return setErr(r.err);
        if (r.usedDraft) setBarKey(n => n + 1);
        if (r.read) return setGalleryOpen(true);
        return setDid({ title: 'Photo saved', sub: 'Hold the camera to see your photos.', actions: [{ label: 'Show', onPress: () => setGalleryOpen(true) }] });
      }}
    />
  ) : null;
  const navEl = (
    <View style={{ flexDirection: 'row' }}>
      {[[-1, '\u2039', 'Previous day'], [1, '\u203a', 'Next day']].map(x => (
        <Pressable key={x[0]} onPress={() => setViewOff(v => v + x[0])} accessibilityRole='button' accessibilityLabel={x[2]} style={({ pressed }) => ({ marginLeft: x[0] === 1 ? 4 : 0, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ width: 44, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#36393f' }}>
            <Text style={{ color: '#78e2c3', fontSize: 32, lineHeight: 36, fontWeight: '500' }}>{x[1]}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );

  // The Audio tab: a gray microphone like the other tabs. Tap opens Audio; a double tap (or hold) starts recording.
  // While recording it turns green with a small dot. Holding or a double tap stops it; one tap only opens Audio.
  const micOn = recState.rec || recVisible;
  const micColor = micOn ? '#78e2c3' : '#b3b9c2';
  const micEl = (
    <Pressable onPress={micTap} onLongPress={micHold} delayLongPress={350} accessibilityRole='tab' accessibilityLabel={recState.rec ? 'Audio, recording' : 'Audio'} accessibilityHint={recState.rec ? 'Hold, or tap twice quickly, to stop recording' : 'Tap twice quickly to start recording'} accessibilityState={{ selected: recVisible }} hitSlop={4} style={({ pressed }) => ({ alignSelf: 'stretch', minHeight: 52, paddingTop: 7, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <View>
        <Svg width={24} height={24} viewBox='0 0 24 24' color={micColor}>
          <Path d='M4 15v-3a8 8 0 0 1 16 0v3' stroke='currentColor' strokeWidth={2} fill='none' strokeLinecap='round' />
          <Path d='M4 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1v-6zM20 14h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-6z' stroke='currentColor' strokeWidth={2} fill={recState.rec || recVisible ? 'currentColor' : 'none'} strokeLinejoin='round' />
        </Svg>
        {recState.rec && <View style={{ position: 'absolute', top: -1, right: -5, width: 8, height: 8, borderRadius: 4, backgroundColor: '#78e2c3' }} />}
      </View>
      <Text style={{ color: micColor, fontSize: 11, fontWeight: '600', marginTop: 2 }}>{recState.rec ? 'Recording' : 'Audio'}</Text>
    </Pressable>
  );

  // The Audio screen. It stays in place (hidden) on other tabs, so a recording keeps going.
  const audioEl = (
    <View style={recVisible ? { flex: 1 } : { display: 'none' }}>
      <ScrollView ref={recScrollRef} refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled' scrollEnabled={!drag}>
        <Recorder events={events} reloadTick={reloadTick} visible={recVisible} supabase={supabase} userId={session.user.id} geminiKey={geminiKey} onChanged={load} startTick={recTick} stopTick={stopTick} onState={onRecState} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onMakeTask={makeTask} onPage={() => { if (recScrollRef.current) recScrollRef.current.scrollTo({ y: 0, animated: false }); }} />
      </ScrollView>
    </View>
  );
  const pagerHead = (
    <>
      <View style={[s.inner, { paddingBottom: 0 }]}>
        {titleEl}
        {pagerOn && <PageTabs tabs={PAGE_IDS} value={PAGE_IDS[pageAt]} onChange={goTodayView} x={slideX} width={winW} />}
        {notices}
      </View>
      {!pagerOn && !recVisible && (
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
      )}
    </>
  );

  return (
    <SafeAreaView style={s.app}>
      <StatusBar barStyle={barStyle} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pager x={slideX} width={winW} index={pageAt} shown={pagerOn} moving={pagerMoving} blocked={() => recVisible || dragRef.current || editRef.current || menuOpen()} onGrab={() => setWarm(true)} onIndex={goPage} header={pagerHead} after={audioEl}>
          <Hold {...hold(0)}>
            <View style={{ flex: 1 }}>
              <View style={[s.inner, { flex: 1 }]}>
                {tab === 'Today' && viewOff === 0 && !!dupe && <DupeCard pair={dupe} onMerge={() => mergeDupe(dupe)} onKeep={() => keepBoth(dupe)} onDelete={() => deleteDupe(dupe)} />}
                {!!setupS && setupS.done && !setupS.tourOffered && <TourBanner onTour={() => { tourSeen(); setTourOpen(true); }} onClose={tourSeen} />}
                {tab === 'Today' && ready(0) && viewOff === 0 && tasks.length === 0 && events.length === 0 && <Empty pic='bar' title='Your day' text='Type anything in the bar below, like "dentist Friday at 3" or "call Sam". Or tap + next to a time to plan it.' />}
                {tab === 'Today' && ready(0) && (
                  <TodayScreen
                    key={visit.current.n}
                    work={work} onWorkTap={workMenu}
                    tasks={tasks} events={events} hrs={hrs} cap={cap} today={today} winH={winH} winW={winW}
                    page='plan' viewOff={viewOff}
                    famPeople={famPeople} famItems={famItems} famPick={famPick} onFamPick={setFamPick}
                    overdueOpen={overdueOpen} setOverdueOpen={setOverdueOpen}
                    moveTasks={moveTasks} toggle={toggle} toggleTop={toggleTop}
                    openTaskTime={openTaskTime} openNewEvent={openNewEvent} openEditEvent={openEditEvent}
                    openAiSheet={() => setSheet('ai')}
                    onSetStatus={setEventStatus}
                    onSetSlot={(t, d, start) => patchTask(t.id, { due_date: d, start_time: start, duration_min: t.duration_min || 60 })}
                    onDeleteTask={t => remove(t.id)}
                    onDeleteEvent={e => removeEvent(e.id)}
                    planRef={planRef} scrolledRef={scrolledRef} refreshEl={refreshEl}
                    dragging={!!drag} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd}
                  />
                )}
              </View>
              {viewOff !== 0 && (
                <Pressable onPress={() => setViewOff(0)} accessibilityRole='button' style={{ position: 'absolute', right: 16, bottom: 6, height: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#78e2c3' }}>
                  <Text style={{ color: '#10241f', fontWeight: '800', fontSize: 15 }}>Back to today</Text>
                </Pressable>
              )}
            </View>
          </Hold>
          {at('notes') >= 0 && <Hold {...hold(at('notes'))}>
            <View style={{ flex: 1 }}>
              <ScrollView ref={notesScrollRef} refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled' scrollEnabled={!drag}>
                {ready(at('notes')) && <NotesHub {...notesProps} />}
              </ScrollView>
              {!noteEditing && (
                <Pressable onPress={() => setNoteTick(n => n + 1)} accessibilityRole='button' accessibilityLabel='New note' style={{ position: 'absolute', right: 16, bottom: 10 }}>
                  <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#78e2c3' }}>
                    <Svg width={26} height={26} viewBox='0 0 24 24' color='#10241f'>
                      <Path d='M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5M18 3l3 3-9 9-4 1 1-4z' stroke='currentColor' strokeWidth={2} fill='none' strokeLinecap='round' strokeLinejoin='round' />
                    </Svg>
                  </View>
                </Pressable>
              )}
            </View>
          </Hold>}
          {at('reminders') >= 0 && <Hold {...hold(at('reminders'))}>
            <ScrollView refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled'>
              {ready(at('reminders')) && <ReminderList visible={pagerOn && pageAt === at('reminders')} tasks={tasks} events={events} />}
            </ScrollView>
          </Hold>}
          {at('team') >= 0 && <Hold {...hold(at('team'))}>
            <ScrollView refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled'>
              {(ready(at('team')) || !!teamReq) && <TeamList inline visible={pagerOn && pageAt === at('team')} req={teamReq} onClose={() => {}} supabase={supabase} userId={session.user.id} geminiKey={geminiKey} />}
            </ScrollView>
          </Hold>}
          {at('matrix') >= 0 && <Hold {...hold(at('matrix'))}>
            <ScrollView refreshControl={refreshEl} style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 96 }]} keyboardShouldPersistTaps='handled' scrollEnabled={!drag}>
              {ready(at('matrix')) && (quad ? renderQuadrant() : (
                <>
                  {openCount === 0 && <Empty pic='matrix' title='What matters most' text='Tasks you add are sorted into four boxes: do now, schedule, hand off or limit, and reconsider. Type a task in the bar below, then drag tasks between boxes to change them.' />}
                  <Text style={[s.small, { marginBottom: 10 }]}>What matters most. Tap a box to see all of it. To move a task, press and hold it anywhere and drag it onto a box.</Text>
                  {renderMatrix(false, true)}
                </>
              ))}
            </ScrollView>
          </Hold>}
        </Pager>

        {!!pending && (
          <View style={s.banner}>
            <Text style={s.body}>{pending}</Text>
            {!!capMsg && <Text style={[s.small, { color: '#ff9797', marginTop: 4 }]}>{capMsg}</Text>}
            <View style={s.row}>
              {Q.map(x => (
                <Btn key={x.id} keep label={x.action} color={x.color} onPress={() => placePending(x.id)} />
              ))}
              {!!lastCap.current && <Btn solid keep label='Try again' color='#78e2c3' onPress={retryCap} />}
              <Btn label='Cancel' color='#d2d6dc' onPress={() => { lastCap.current = null; setPending(null); setCapMsg(''); clearDraft(); }} />
            </View>
          </View>
        )}

        {!!placed && !pending && (
          <Toast title={'Added to ' + pq.action + (placed.due ? ', due ' + niceDate(placed.due) : '')} sub={placed.title} color={pq.color} actions={[{ label: 'Undo', onPress: undoPlaced }, { label: 'Change', onPress: changePlaced }]} />
        )}

        {!!did && !pending && !placed && <Toast title={did.title} sub={did.sub} color={did.color} actions={did.actions.map(a => ({ label: a.label, onPress: () => { setDid(null); a.onPress(); } }))} />}

        <UndoBar undo={undo} hidden={!!pending || !!placed || !!did} />
        <LaterBar hidden={!!pending || !!placed || !!did || !!undo.bar} />

        <CaptureBar key={'bar' + barKey} busy={capBusy} draft={capDraft} onSubmit={barSubmit} nav={pageLocked ? navEl : null} cam={camEl} />
      </KeyboardAvoidingView>
      <TabBar active={recVisible ? 'Audio' : tab === 'Matrix' ? 'Today' : tab} onSelect={tabSelect} record={micEl} order={tabOrder.filter(k => !hiddenL.includes(k))} onArrange={() => setArrangeOpen(true)} />

      {!!drag && drag.moved && (tab === 'Today' || recVisible) && (
        <Animated.View pointerEvents='none' style={{ position: 'absolute', bottom: 150, left: 12, right: 12, padding: 8, borderRadius: 16, backgroundColor: '#26282df2', borderWidth: 1, borderColor: '#585d66', opacity: dragFade }}>
          <Text style={{ color: '#b4bac3', fontSize: 12, textAlign: 'center', marginBottom: 6 }}>Drop on a box to move it there</Text>
          {renderMatrix(true)}
        </Animated.View>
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

      <Modal visible={galleryOpen} animationType='slide' presentationStyle='pageSheet' onRequestClose={() => setGalleryOpen(false)}>
        <View style={[s.app, { flex: 1 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }}>
            <Text style={[s.cardTitle, { flex: 1, marginBottom: 0, fontSize: 22 }]}>Photos</Text>
            <Btn solid label='Done' onPress={() => setGalleryOpen(false)} />
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={[s.inner, { paddingBottom: 40 }]} keyboardShouldPersistTaps='handled'>
            {galleryOpen && !!session && <PhotosHost visible supabase={supabase} userId={session.user.id} geminiKey={geminiKey} onChanged={load} reloadTick={reloadTick} />}
          </ScrollView>
          {galleryOpen && <MenuHost />}
        </View>
      </Modal>
      <EdgeBack onBack={topBack} enabled={!!topBack && !timeEdit} />
      <Tour visible={tourOpen} onClose={() => setTourOpen(false)} />
      <ArrangeTabs visible={arrangeOpen} order={tabOrder} onChange={changeTabs} onClose={() => setArrangeOpen(false)} />
      <MenuHost />

      <WorkDaySheet edit={workEdit} onClose={() => setWorkEdit(null)} onSave={(ds, win) => {
          setWorkEdit(null);
          const u = work.days[fromStr(ds).getDay()];
          setWork(setDay(work, ds, u.on && u.start === win.start && u.end === win.end ? null : win));
        }} />


      <MonthSheet
        visible={monthOpen}
        onClose={() => setMonthOpen(false)}
        today={today}
        selected={addDays(today, viewOff)}
        countOn={ds => tasks.filter(t => !t.done && t.due_date === ds).length + events.filter(e => e.event_date === ds).length}
        onPick={ds => {
          setMonthOpen(false);
          goToday();
          setViewOff(Math.round((fromStr(ds) - fromStr(today)) / 86400000));
        }}
      />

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
                {sheet === 'ai' ? <AIPanel {...aiProps} /> : sheet === 'siri' ? <SiriPanel {...siriProps} /> : sheet === 'delete' ? <DeleteAccount supabase={supabase} email={session.user.email} recording={recState.rec} onGone={accountGone} /> : <FeedbackPanel {...fbProps} />}
              </ScrollView>
              <View style={s.sheetSwitch}>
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

      <RecentlyDeleted visible={binOpen} onClose={() => setBinOpen(false)} supabase={supabase} onChanged={() => { load(); setReloadTick(n => n + 1); }} />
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
