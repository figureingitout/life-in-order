import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, TextInput, Pressable, ScrollView, StyleSheet, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform, Linking, Modal, Animated, PanResponder, AppState, Vibration, Share, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const VERSION = 'v0.0.13';
const KEY_STORE = 'life_in_order_gemini_key';
const CAP_STORE = 'life_in_order_capacity';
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
const mins = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmtTime = t => t.slice(0, 5);
const fmtHour = h => hhmm(h, 0);
const endOf = (t, dur) => {
  const tot = Math.min(mins(t) + dur, 1439);
  return hhmm(Math.floor(tot / 60), tot % 60);
};
const rangeStr = (t, dur) => fmtTime(t) + ' - ' + fmtTime(endOf(t, dur || 60));
const durLabel = d => (d % 60 === 0 ? d / 60 + 'h' : d < 60 ? d + 'm' : (d / 60).toFixed(1) + 'h');
const HOURS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
const HOURS_ALL = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const DURS = [15, 30, 45, 60, 90, 120, 180, 240];
const CAPS = [6, 8, 10, 12];
const BUB = 56;
const SNAP = 80;
const SLOTS = [];
for (let m = 420; m <= 1260; m += 30) SLOTS.push(m);
const slotMin = t => clamp(Math.floor(mins(t) / 30) * 30, 420, 1260);
const slotLabel = m => hhmm(Math.floor(m / 60), m % 60);

const loadOf = (tasks, events, d) => {
  const sp = tasks
    .filter(t => t.due_date === d && t.start_time && !t.done)
    .map(t => ({ s: mins(t.start_time), e: mins(t.start_time) + (t.duration_min || 60) }))
    .concat(events.filter(e => e.event_date === d && e.start_time).map(e => ({ s: mins(e.start_time), e: mins(e.start_time) + (e.duration_min || 60) })))
    .sort((a, b) => a.s - b.s);
  let tot = 0;
  let over = 0;
  let maxE = -1;
  sp.forEach(x => {
    tot += x.e - x.s;
    if (x.s < maxE) over++;
    maxE = Math.max(maxE, x.e);
  });
  return { hours: tot / 60, over };
};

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
  const [page, setPage] = useState('plan');
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [events, setEvents] = useState([]);
  const [notes, setNotes] = useState([]);
  const [pins, setPins] = useState([]);
  const [pinText, setPinText] = useState('');
  const [pinOpen, setPinOpen] = useState(false);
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
    const t = setTimeout(() => {
      if (!scrollRef.current) return;
      if (tab === 'Calendar' || tab === 'Today') scrollRef.current.scrollTo({ y: 0, animated: false });
      else scrollRef.current.scrollToEnd({ animated: false });
    }, 80);
    return () => clearTimeout(t);
  }, [tab, sel, page]);

