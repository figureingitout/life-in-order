import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Empty } from './Welcome';
import { View, Text, Pressable, Alert, Linking, PanResponder, Keyboard, Platform, AppState, Share } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { callAI, AI_OFF } from './ai';
import { useAudioRecorder, useAudioRecorderState, requestRecordingPermissionsAsync, setAudioModeAsync, createAudioPlayer, IOSOutputFormat, AudioQuality } from 'expo-audio';
import { s } from './styles';
import { Btn, Input } from './ui';
import StopButton from './StopButton';
import { needRecWarning, ackRecWarning } from './Settings';
import MenuList, { DotsBtn } from './MenuList';
import { openMenu, holdMenu } from './HoldMenu';
import { toStr, niceDate, WEEKDAYS, rangeStr, Q } from './util';
import StorageLine from './StorageLine';
import UploadAudio from './UploadAudio';
import LostRecordings from './LostRecordings';
import { deleteLater, notGone } from './later';
import { softDelete } from './RecentlyDeleted';
import { track } from './track';
import { useEdgeBack } from './EdgeBack';
import ImportTranscript from './ImportTranscript';
import { WhoRow, saveNames, namesFor, namesFromEvent, callNow } from './CallNames';

const MAX_SEC = 10800;
const SPEECH = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};
const COLS = 'id,created_at,title,duration_sec,status,error,summary,suggestions,audio_path,speakers,audio_bytes';
// One color per speaker, in the order they first speak. 12 clearly different colors.
const SPK = ['#78e2c3', '#7ab8ff', '#ffd180', '#ff9797', '#b6afff', '#f2a6e8', '#9be37a', '#ffad66', '#5fd4f0', '#e0c3ff', '#ff6fae', '#d9e36a'];
const spkKey = w => String(w || '').trim().replace(/\s+/g, ' ').toLowerCase();
const TURN = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*([^:\n]{1,40}):\s*([\s\S]*)$/;
const TURN_HEAD = /^(\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*)([^:\n]{1,40})(:)/;

const fmt = sec => {
  const t = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const x = t % 60;
  const two = n => (n < 10 ? '0' + n : '' + n);
  return (h > 0 ? h + ':' + two(m) : m) + ':' + two(x);
};

const WHOLE = '__whole';
const RATES = [1, 1.5, 2];

const sizeStr = b => {
  const n = Number(b) || 0;
  if (n <= 0) return '';
  return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
};

const staleMs = r => (25 + Math.ceil((Number(r.duration_sec) || 0) / 600)) * 60 * 1000;

const splitParas = text => {
  const body = String(text || '').trim();
  if (!body) return [];
  const lines = body.split(/\n+/).map(x => x.trim()).filter(Boolean);
  if (lines.length > 1) return lines;
  const sents = body.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [body];
  if (sents.length <= 3) return [body];
  const out = [];
  for (let i = 0; i < sents.length; i += 3) out.push(sents.slice(i, i + 3).join('').trim());
  return out;
};

const parseTranscript = text => {
  const paras = String(text || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const names = [];
  const turns = paras.map(p => {
    const m = p.match(TURN);
    if (!m) return { plain: splitParas(p) };
    const who = m[2].trim();
    const k = spkKey(who);
    if (names.indexOf(k) < 0) names.push(k);
    return { time: m[1], who, text: splitParas(m[3]), color: SPK[names.indexOf(k) % SPK.length] };
  });
  return turns;
};

const turnText = t => (t.plain ? t.plain : t.text || []).join('\n');

const toSec = str => {
  const p = String(str).split(':').map(Number);
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
};

const buildQueue = (turns, idxList) => {
  const out = [];
  idxList.forEach(i => {
    const t = turns[i];
    if (!t || !t.time) return;
    const start = toSec(t.time);
    let end = null;
    for (let j = i + 1; j < turns.length; j++) {
      if (turns[j].time) {
        const e = toSec(turns[j].time);
        if (e > start) {
          end = e;
          break;
        }
      }
    }
    out.push({ i, start, end });
  });
  return out;
};

const renameInTranscript = (text, oldName, newName) => {
  const parts = String(text || '').split(/(\n\s*\n)/);
  return parts
    .map((p, i) => {
      if (i % 2 === 1) return p;
      return p.replace(TURN_HEAD, (m, a, b, c) => (b.trim() === oldName ? a + newName + c : m));
    })
    .join('');
};

export default function Recorder({ events, reloadTick, visible, supabase, userId, geminiKey, onChanged, startTick, stopTick, onState, onDragStart, onDragMove, onDragEnd, onMakeTask, onPage }) {
  const recorder = useAudioRecorder(SPEECH);
  const rs = useAudioRecorderState(recorder, 500);
  const [recs, setRecs] = useState([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [find, setFind] = useState(''); // words to find inside the open transcript
  const [listQ, setListQ] = useState(''); // search across recordings
  const [hits, setHits] = useState(null); // ids whose transcript has the words, from the server
  useEffect(() => {
    const q = listQ.trim();
    if (q.length < 2) {
      setHits(null);
      return undefined;
    }
    const t = setTimeout(async () => {
      const safe = q.replace(/[%_\\]/g, m => '\\' + m);
      const r = await supabase.from('life_recordings').select('id').ilike('transcript', '%' + safe + '%').is('deleted_at', null).limit(200);
      setHits(r.error ? [] : (r.data || []).map(x => x.id));
    }, 300);
    return () => clearTimeout(t);
  }, [listQ]);
  const [trPage, setTrPage] = useState(null);
  const [trs, setTrs] = useState({});
  const [failed, setFailed] = useState(null);
  const [editT, setEditT] = useState(null);
  const [editTr, setEditTr] = useState(null);
  // Swipe from the left edge goes back to the list of recordings.
  useEdgeBack(!!visible && !!trPage && !editTr, () => closeTranscript(trPage));
  const [renSp, setRenSp] = useState(null);
  const [spkOpen, setSpkOpen] = useState({});
  const [selMode, setSelMode] = useState(null);
  const [pick, setPick] = useState(null);
  const [lifted, setLifted] = useState(false);
  const [playNow, setPlayNow] = useState(null);
  const [pos, setPos] = useState({ t: 0, d: 0 });
  const [rate, setRate] = useState(1);
  const [scrub, setScrub] = useState(null); // 0..1 while dragging the bar
  const barW = useRef(1);
  const [recName, setRecName] = useState('');
  const upRef = useRef(null); // starts an audio file upload
  const imRef = useRef(null); // opens the transcript import
  // Names of the people on the call, for the next recording.
  const [who, setWho] = useState([]);
  const whoRef = useRef([]);
  whoRef.current = who;
  const whoFrom = useRef(null); // the appointment the names came from, so clearing them sticks
  const [recNames, setRecNames] = useState({}); // id -> names, for recordings already made
  const recNameRef = useRef('');
  const consentAt = useRef(null);
  const lastDur = useRef(0);
  const stopping = useRef(false);
  const seenStart = useRef(startTick || 0);
  const seenStop = useRef(stopTick || 0);
  const chipRef = useRef('');
  const liftText = useRef('');
  const lift = useRef({ on: false, timer: null });
  const cb = useRef({});
  // The record button is on every screen, so these problems pop up instead of only showing on Audio.
  const fail = msg => {
    setErr(msg);
    Alert.alert('Recording problem', msg);
  };
  cb.current = { start: onDragStart, move: onDragMove, end: onDragEnd };
  const playerRef = useRef(null);
  const playerRid = useRef(null);
  const qRef = useRef({ q: [], k: 0 });
  const advancing = useRef(false);
  const onStatusRef = useRef(null);
  const retriedAt = useRef({});

  const chipPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !lift.current.on,
      onPanResponderGrant: () => {
        lift.current.on = false;
        clearTimeout(lift.current.timer);
        lift.current.timer = setTimeout(() => {
          lift.current.on = true;
          liftText.current = chipRef.current;
          setLifted(true);
          Keyboard.dismiss();
          if (cb.current.start) cb.current.start(liftText.current);
        }, 450);
      },
      onPanResponderMove: (_e, g) => {
        if (lift.current.on) {
          if (cb.current.move) cb.current.move(g.moveX, g.moveY);
        } else if (Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12) {
          clearTimeout(lift.current.timer);
        }
      },
      onPanResponderRelease: (_e, g) => {
        clearTimeout(lift.current.timer);
        if (!lift.current.on) return;
        lift.current.on = false;
        setLifted(false);
        if (cb.current.end) cb.current.end(g.moveX, g.moveY, liftText.current);
      },
      onPanResponderTerminate: () => {
        clearTimeout(lift.current.timer);
        if (!lift.current.on) return;
        lift.current.on = false;
        setLifted(false);
        if (cb.current.end) cb.current.end(-1, -1, '');
      },
    })
  ).current;

  const secs = Math.floor((rs.durationMillis || 0) / 1000);
  if (rs.isRecording) lastDur.current = secs;

  useEffect(() => {
    if (onState) onState({ rec: !!rs.isRecording, secs: rs.isRecording ? secs : 0 });
  }, [rs.isRecording, secs]);

  useEffect(() => () => {
    const p = playerRef.current;
    playerRef.current = null;
    if (p) {
      try {
        p.remove();
      } catch (e) {}
    }
  }, []);

  const loadRecs = useCallback(async () => {
    const r = await supabase.from('life_recordings').select(COLS).is('deleted_at', null).order('created_at', { ascending: false }).limit(30);
    if (r.error) setErr(r.error.message);
    else setRecs(notGone(r.data));
    if (!r.error) setReady(true);
  }, [supabase]);

  useEffect(() => {
    if (!visible) return;
    loadRecs();
  }, [visible, loadRecs, reloadTick]);

  // Fill in names from an appointment happening now (once per appointment).
  useEffect(() => {
    if (!visible || rs.isRecording) return;
    const e = callNow(events);
    if (!e || whoFrom.current === e.id) return;
    whoFrom.current = e.id;
    const n = namesFromEvent(e);
    if (n.length && whoRef.current.length === 0) setWho(n);
  }, [visible, events]);

  const working = recs.some(r => r.status === 'queued' || r.status === 'processing');
  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(loadRecs, 6000);
    return () => clearInterval(t);
  }, [working, loadRecs]);

  const patchRow = (id, fields) => supabase.from('life_recordings').update(fields).eq('id', id);

  const stopPlay = () => {
    qRef.current = { q: [], k: 0 };
    setPlayNow(null);
    const p = playerRef.current;
    if (p) {
      try {
        p.pause();
        p.setActiveForLockScreen(false);
      } catch (e) {}
    }
  };

  const dropPlayer = () => {
    const p = playerRef.current;
    playerRef.current = null;
    playerRid.current = null;
    qRef.current = { q: [], k: 0 };
    setPlayNow(null);
    if (p) {
      try {
        p.pause();
        p.remove();
      } catch (e) {}
    }
  };

  const advance = async () => {
    const { q, k } = qRef.current;
    const next = q[k + 1];
    if (!next) {
      stopPlay();
      return;
    }
    qRef.current = { q, k: k + 1 };
    setPlayNow(c => (c ? { ...c, i: next.i } : c));
    const p = playerRef.current;
    if (p) {
      await p.seekTo(next.start);
      p.play();
    }
  };

  onStatusRef.current = st => {
    if (st && playNow && playNow.who === WHOLE && (Math.abs(st.currentTime - pos.t) >= 0.25 || (st.duration || 0) !== pos.d)) setPos({ t: st.currentTime || 0, d: st.duration || 0 });
    const cur = qRef.current.q[qRef.current.k];
    if (!cur || advancing.current || !st) return;
    const done = st.didJustFinish || (cur.end != null && st.currentTime >= cur.end - 0.05);
    if (!done) return;
    advancing.current = true;
    advance()
      .catch(() => stopPlay())
      .then(() => {
        advancing.current = false;
      });
  };

  const startPlay = async (r, queue, who) => {
    if (!r.audio_path || queue.length === 0) return;
    setErr('');
    try {
      let p = playerRef.current;
      if (!p || playerRid.current !== r.id) {
        dropPlayer();
        const u = await supabase.storage.from('recordings').createSignedUrl(r.audio_path, 3600);
        if (u.error || !u.data || !u.data.signedUrl) {
          setErr('Could not load the audio: ' + (u.error ? u.error.message : 'unknown error'));
          return;
        }
        p = createAudioPlayer({ uri: u.data.signedUrl }, { updateInterval: 100 });
        p.addListener('playbackStatusUpdate', st => {
          if (onStatusRef.current) onStatusRef.current(st);
        });
        playerRef.current = p;
        playerRid.current = r.id;
        for (let n = 0; n < 50 && p.isLoaded === false; n++) {
          await new Promise(res => setTimeout(res, 100));
        }
      }
      const whole = who === WHOLE;
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: whole });
      qRef.current = { q: queue, k: 0 };
      setPlayNow({ id: r.id, i: queue[0].i, who: who || null });
      try {
        p.setPlaybackRate(whole ? rate : 1);
        if (whole) p.setActiveForLockScreen(true, { title: r.title, artist: 'Life In Order' });
      } catch (e) {}
      await p.seekTo(queue[0].start);
      p.play();
    } catch (e) {
      stopPlay();
      setErr('Could not play the audio: ' + String((e && e.message) || e));
    }
  };

  // The whole recording, start to end, with its own controls.
  const wholeOn = r => !!playNow && playNow.id === r.id && playNow.who === WHOLE;
  const playWhole = r => {
    const p = playerRef.current;
    if (wholeOn(r) && p) {
      if (playNow.paused) p.play();
      else p.pause();
      setPlayNow(c => ({ ...c, paused: !c.paused }));
      return;
    }
    setPos({ t: 0, d: Number(r.duration_sec) || 0 });
    track('recording_play');
    startPlay(r, [{ i: -1, start: 0, end: null }], WHOLE);
  };
  const seekWhole = t => {
    const p = playerRef.current;
    if (!p) return;
    const to = Math.max(0, Math.min(pos.d || t, t));
    setPos(c => ({ ...c, t: to }));
    p.seekTo(to).catch(() => {});
  };
  const pickRate = v => {
    setRate(v);
    try {
      if (playerRef.current && playNow && playNow.who === WHOLE) playerRef.current.setPlaybackRate(v);
    } catch (e) {}
  };
  const renderWhole = r => {
    if (!r.audio_path) return null;
    const on = wholeOn(r);
    const playing = on && !playNow.paused;
    const d = on ? pos.d || Number(r.duration_sec) || 0 : Number(r.duration_sec) || 0;
    const t = on ? (scrub != null ? scrub * d : pos.t) : 0;
    const frac = d > 0 ? Math.min(1, t / d) : 0;
    const at = e => Math.max(0, Math.min(1, e.nativeEvent.locationX / barW.current));
    const round = (label, a11y, onPress, big) => (
      <Pressable onPress={onPress} accessibilityRole='button' accessibilityLabel={a11y} hitSlop={6} style={({ pressed }) => ({ width: big ? 56 : 46, height: big ? 56 : 46, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: big ? '#78e2c3' : '#42464d', opacity: pressed ? 0.6 : on || big ? 1 : 0.5, marginHorizontal: 8 })}>
        <Text style={{ color: big ? '#10241f' : '#edf1f8', fontSize: big ? 15 : 13, fontWeight: '800' }}>{label}</Text>
      </Pressable>
    );
    return (
      <View style={{ backgroundColor: '#36393f', borderRadius: 14, padding: 14, marginTop: 10 }}>
        <View
          onLayout={e => { barW.current = e.nativeEvent.layout.width || 1; }}
          onStartShouldSetResponder={() => on}
          onMoveShouldSetResponder={() => on}
          onResponderGrant={e => setScrub(at(e))}
          onResponderMove={e => setScrub(at(e))}
          onResponderRelease={e => { const f = at(e); setScrub(null); seekWhole(f * d); }}
          onResponderTerminate={() => setScrub(null)}
          accessibilityRole='adjustable'
          accessibilityLabel='Position in the recording'
          accessibilityValue={{ text: fmt(t) + ' of ' + fmt(d) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={e => seekWhole(t + (e.nativeEvent.actionName === 'increment' ? 30 : -15))}
          style={{ height: 28, justifyContent: 'center' }}
        >
          <View pointerEvents='none' style={{ height: 4, borderRadius: 2, backgroundColor: '#595e67' }}>
            <View style={{ width: frac * 100 + '%', height: 4, borderRadius: 2, backgroundColor: '#78e2c3' }} />
          </View>
          <View pointerEvents='none' style={{ position: 'absolute', left: frac * 100 + '%', marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: '#edf1f8' }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.small}>{fmt(t)}</Text>
          <Text style={s.small}>{'-' + fmt(Math.max(0, d - t))}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
          {round('-15', 'Back 15 seconds', () => on && seekWhole(t - 15))}
          {round(playing ? 'Pause' : 'Play', playing ? 'Pause' : 'Play the whole recording', () => playWhole(r), true)}
          {round('+30', 'Ahead 30 seconds', () => on && seekWhole(t + 30))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10 }}>
          {RATES.map(v => (
            <Pressable key={v} onPress={() => pickRate(v)} accessibilityRole='button' accessibilityLabel={'Speed ' + v + 'x'} accessibilityState={{ selected: rate === v }} style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12, marginHorizontal: 4, backgroundColor: rate === v ? '#345249' : 'transparent', borderWidth: 1, borderColor: rate === v ? '#78e2c3' : '#42464d' }}>
              <Text style={{ color: rate === v ? '#78e2c3' : '#d2d6dc', fontSize: 14, fontWeight: '700' }}>{v + 'x'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  };

  const playTurn = (r, text, i) => {
    track('recording_play_line');
    if (wholeOn(r)) {
      const q = buildQueue(parseTranscript(text), [i]);
      if (q[0]) {
        seekWhole(q[0].start);
        if (playNow.paused) playWhole(r);
      }
      return;
    }
    if (playNow && playNow.id === r.id && playNow.i === i && !playNow.who) return stopPlay();
    startPlay(r, buildQueue(parseTranscript(text), [i]), null);
  };

  const playSpeaker = (r, text, label) => {
    if (playNow && playNow.id === r.id && playNow.who === label) return stopPlay();
    const turns = parseTranscript(text);
    const idx = [];
    turns.forEach((t, i) => {
      if (t.who === label) idx.push(i);
    });
    startPlay(r, buildQueue(turns, idx), label);
  };

  const saveTitle = async () => {
    const e = editT;
    if (!e) return;
    const title = e.text.trim();
    if (!title) return setErr('A title cannot be empty.');
    setEditT(null);
    setRecs(c => c.map(x => (x.id === e.id ? { ...x, title } : x)));
    const r = await patchRow(e.id, { title });
    if (r.error) setErr(r.error.message);
  };

  const startEditTr = id => {
    const cur = trs[id];
    if (cur == null) return;
    stopPlay();
    setRenSp(null);
    setSelMode(null);
    setEditTr({ id, text: cur });
  };

  const saveTr = async () => {
    const e = editTr;
    if (!e) return;
    const text = e.text.trim();
    if (!text) return setErr('A transcript cannot be empty.');
    const r = await patchRow(e.id, { transcript: text });
    if (r.error) return setErr(r.error.message);
    setTrs(c => ({ ...c, [e.id]: text }));
    setEditTr(null);
  };

  const saveSpeaker = () => (renSp ? renameSpeaker(renSp.id, renSp.old, renSp.text) : undefined);
  const renameSpeaker = async (rid, old, typed) => {
    const e = { id: rid, old };
    const name = String(typed || '').trim();
    if (!name) return setErr('A speaker name cannot be empty.');
    if (name.length > 40) return setErr('Use 40 characters or fewer for a speaker name.');
    if (name.indexOf(':') >= 0) return setErr('A speaker name cannot contain a colon.');
    if (name === e.old) return setRenSp(null);
    const rec = recs.find(x => x.id === e.id);
    const cur = trs[e.id];
    if (!rec || cur == null) return setRenSp(null);
    setErr('');
    stopPlay();
    const nextText = renameInTranscript(cur, e.old, name);
    const seen = {};
    const nextSp = (Array.isArray(rec.speakers) ? rec.speakers : [])
      .map(p => (p.label === e.old ? { ...p, label: name } : p))
      .filter(p => {
        if (seen[p.label]) return false;
        seen[p.label] = true;
        return true;
      });
    const r = await patchRow(e.id, { transcript: nextText, speakers: nextSp });
    if (r.error) return setErr(r.error.message);
    setTrs(c => ({ ...c, [e.id]: nextText }));
    setRecs(c => c.map(x => (x.id === e.id ? { ...x, speakers: nextSp } : x)));
    setRenSp(null);
  };

  const saveAudio = async r => {
    setErr('');
    const u = await supabase.storage.from('recordings').createSignedUrl(r.audio_path, 3600, { download: true });
    if (u.error || !u.data || !u.data.signedUrl) return setErr('Could not make a download link: ' + (u.error ? u.error.message : 'unknown error'));
    Linking.openURL(u.data.signedUrl).catch(() => setErr('Could not open the download link.'));
  };

  const process = async id => {
    retriedAt.current[id] = Date.now();
    const now = new Date();
    const opts = { body: { recording_id: id, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    const rec = recs.find(x => x.id === id);
    const names = await namesFor(id, rec && rec.speakers);
    if (names.length) opts.body.names = names;
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await callAI(supabase, 'process-recording', opts);
    if (error || (data && data.error)) {
      let msg = (data && (data.detail || data.error)) || (error && error.message) || 'Could not start processing.';
      try {
        if (error && error.context) {
          const j = await error.context.json();
          if (j && j.error) msg = j.error + (j.detail ? ': ' + j.detail : '');
        }
      } catch (e) {}
      await patchRow(id, { status: 'error', error: msg });
    }
    await loadRecs();
  };

  const uploadAndProcess = async (id, uri) => {
    setBusy('Uploading audio...');
    try {
      const path = userId + '/' + id + '.m4a';
      const res = await fetch(uri);
      const buf = await res.arrayBuffer();
      const up = await supabase.storage.from('recordings').upload(path, buf, { contentType: 'audio/mp4', upsert: true });
      if (up.error) throw new Error(up.error.message);
      const u = await patchRow(id, { audio_path: path, audio_bytes: buf.byteLength, status: 'queued', error: null });
      if (u.error) throw new Error(u.error.message);
      setFailed(null);
      setBusy('Starting AI...');
      await process(id);
    } catch (e) {
      const msg = 'Upload failed: ' + String((e && e.message) || e);
      await patchRow(id, { status: 'error', error: msg });
      setFailed({ id, uri });
      setErr(msg + ' Your recording is still on this phone. Tap Retry upload.');
      await loadRecs();
    }
    setBusy('');
  };

  const beginRec = async () => {
    setErr('');
    dropPlayer();
    recNameRef.current = '';
    setRecName('');
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) return fail('Microphone access is off. Turn it on in Settings > Life In Order.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: true });
      await recorder.prepareToRecordAsync();
      consentAt.current = new Date().toISOString();
      lastDur.current = 0;
      stopping.current = false;
      recorder.record();
    } catch (e) {
      fail('Could not start recording: ' + String((e && e.message) || e));
    }
  };

  const confirmThenStart = async () => {
    if (rs.isRecording || busy) return;
    setErr('');
    const warn = await needRecWarning().catch(() => true);
    if (!warn) return beginRec();
    Alert.alert(
      'Before you record',
      'Recording laws differ by state, and many require everyone in the conversation to agree. Each time you record, make sure everyone knows and agrees.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'I understand, start', onPress: () => { ackRecWarning(); beginRec(); } },
      ]
    );
  };

  useEffect(() => {
    const n = startTick || 0;
    if (n === seenStart.current) return;
    seenStart.current = n;
    if (n > 0) confirmThenStart();
  }, [startTick]);

  const stopRec = async () => {
    if (stopping.current) return;
    stopping.current = true;
    const dur = lastDur.current;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (!uri) throw new Error('No audio file was produced.');
      setBusy('Saving...');
      const typed = recNameRef.current.trim().slice(0, 80);
      const title = typed || 'Conversation ' + niceDate(toStr(new Date()));
      recNameRef.current = '';
      setRecName('');
      const names = whoRef.current;
      const ins = await supabase.from('life_recordings').insert({ title, duration_sec: dur, consent_at: consentAt.current || new Date().toISOString(), speakers: names.length ? names.map(n => ({ label: n, reason: 'On the call' })) : null }).select('id').single();
      if (ins.error) throw new Error(ins.error.message);
      if (names.length) await saveNames(ins.data.id, names);
      setWho([]);
      await uploadAndProcess(ins.data.id, uri);
    } catch (e) {
      setBusy('');
      fail('Could not save the recording: ' + String((e && e.message) || e));
    }
  };

  // Recordings made from the Record widget while the app was closed (iPhone only).
  // The widget saves finished ones as Documents/widget-recordings/rec-<start>-<seconds>.m4a.
  const pickingUp = useRef(false);
  const pickUpWidget = async () => {
    if (Platform.OS !== 'ios' || pickingUp.current) return;
    pickingUp.current = true;
    try {
      const dir = new Directory(Paths.document, 'widget-recordings');
      if (!dir.exists) return;
      const files = dir.list().filter(f => /^rec-\d+-\d+\.m4a$/.test(f.name || ''));
      for (const f of files) {
        const m = f.name.match(/^rec-(\d+)-(\d+)\.m4a$/);
        const at = new Date(Number(m[1]) * 1000);
        const ins = await supabase.from('life_recordings').insert({ title: 'Conversation ' + niceDate(toStr(at)), duration_sec: Number(m[2]), consent_at: at.toISOString() }).select('id').single();
        if (ins.error) break;
        await uploadAndProcess(ins.data.id, f.uri);
        const chk = await supabase.from('life_recordings').select('audio_path').eq('id', ins.data.id).single();
        if (chk.data && chk.data.audio_path) {
          try { f.delete(); } catch (e) {}
        } else break;
      }
    } catch (e) {
      // Try again next time the app opens.
    } finally {
      pickingUp.current = false;
    }
  };
  useEffect(() => {
    pickUpWidget();
    const sub = AppState.addEventListener('change', st => { if (st === 'active') pickUpWidget(); });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const n = stopTick || 0;
    if (n === seenStop.current) return;
    seenStop.current = n;
    if (n > 0 && rs.isRecording) stopRec();
  }, [stopTick]);

  useEffect(() => {
    if (rs.isRecording && secs >= MAX_SEC) stopRec();
  }, [secs, rs.isRecording]);

  const retry = async r => {
    setErr('');
    if (failed && failed.id === r.id) return uploadAndProcess(r.id, failed.uri);
    if (!r.audio_path) return setErr('That recording never finished uploading, so there is nothing to retry. Delete it and record again.');
    await patchRow(r.id, { status: 'queued', error: null });
    setBusy('Starting AI...');
    await process(r.id);
    setBusy('');
  };

  const redo = r => {
    Alert.alert('Redo the transcript?', 'The AI listens again. The transcript, summary and suggestions are replaced, including any edits and speaker names you made. Tasks you already approved stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Redo',
        onPress: async () => {
          dropPlayer();
          setTrPage(null);
          setTrs(c => ({ ...c, [r.id]: null }));
          setEditTr(null);
          setRenSp(null);
          setSelMode(null);
          setPick(null);
          await retry(r);
        },
      },
    ]);
  };

  const showTranscript = async id => {
    if (trs[id] != null) {
      if (playNow && playNow.id === id) stopPlay();
      setTrs(c => ({ ...c, [id]: null }));
      if (editTr && editTr.id === id) setEditTr(null);
      if (renSp && renSp.id === id) setRenSp(null);
      if (selMode === id) {
        setSelMode(null);
        setPick(null);
      }
      return;
    }
    const r = await supabase.from('life_recordings').select('transcript').eq('id', id).single();
    if (r.error) return setErr(r.error.message);
    setTrs(c => ({ ...c, [id]: r.data.transcript || '(no speech found)' }));
  };

  // Save transcript: a text file for Files, Messages, Mail or AirDrop.
  const saveTranscript = async r => {
    setErr('');
    let text = trs[r.id];
    if (text == null) {
      const q = await supabase.from('life_recordings').select('transcript').eq('id', r.id).single();
      if (q.error) return setErr('Could not get the transcript: ' + q.error.message);
      text = q.data.transcript || '';
    }
    if (!String(text).trim()) return setErr('This recording has no transcript yet.');
    const when = new Date(r.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const body = (r.title || 'Recording') + '\n' + when + (r.duration_sec ? ', ' + fmt(r.duration_sec) : '') + '\n\n' + String(text).trim() + '\n';
    track('transcript_save');
    try {
      if (Platform.OS === 'web') throw new Error('web');
      const safe = String(r.title || 'Transcript').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'Transcript';
      const f = new File(Paths.cache, safe + '.txt');
      if (f.exists) f.delete();
      f.create();
      await f.write(body);
      if (!(await Sharing.isAvailableAsync())) throw new Error('no sharing');
      await Sharing.shareAsync(f.uri, { mimeType: 'text/plain', UTI: 'public.plain-text', dialogTitle: r.title || 'Transcript' });
    } catch (e) {
      Share.share({ title: r.title || 'Transcript', message: body }).catch(() => {});
    }
    return undefined;
  };
  const openTranscript = id => {
    if (listQ.trim().length >= 2) setFind(listQ.trim());
    const rec = recs.find(x => x.id === id);
    namesFor(id, rec && rec.speakers).then(n => setRecNames(c => ({ ...c, [id]: n })));
    setMenuFor(null);
    setTrPage(id);
    if (onPage) onPage();
    if (trs[id] == null) showTranscript(id);
  };
  const closeTranscript = id => {
    setMenuFor(null);
    setFind('');
    setTrPage(null);
    if (onPage) onPage();
    if (trs[id] != null) showTranscript(id);
  };

  const toggleSelMode = id => {
    setSelMode(c => (c === id ? null : id));
    setPick({ id, idx: [] });
  };

  const togglePick = (id, i) => {
    setPick(c => {
      const cur = c && c.id === id ? c.idx : [];
      const next = cur.indexOf(i) >= 0 ? cur.filter(x => x !== i) : cur.concat(i).sort((a, b) => a - b);
      return { id, idx: next };
    });
  };

  const pickedOf = id => (pick && pick.id === id ? pick.idx : []);

  const pickText = (id, text) => {
    const turns = parseTranscript(text);
    return pickedOf(id).map(i => turns[i]).filter(Boolean).map(turnText).join('\n');
  };

  const makeFromSel = (text, qid) => {
    if (!text) return;
    if (onMakeTask) onMakeTask(text, qid);
    setPick({ id: selMode, idx: [] });
  };

  const selText = selMode && trs[selMode] != null ? pickText(selMode, trs[selMode]) : '';
  if (!lift.current.on) chipRef.current = selText;

  const bodyStyle = { color: '#f2f6ff', fontSize: 17, lineHeight: 25 };

  const renderSpeakers = (r, text) => {
    const list = Array.isArray(r.speakers) ? r.speakers : [];
    if (list.length === 0) return null;
    const colors = {};
    parseTranscript(text).forEach(t => {
      if (t.who) colors[t.who] = t.color;
    });
    const open = !!spkOpen[r.id];
    return (
      <View style={{ marginTop: 8 }}>
        <Pressable onPress={() => setSpkOpen(c => ({ ...c, [r.id]: !c[r.id] }))} style={{ paddingVertical: 8 }}>
          <Text style={{ color: '#78e2c3', fontSize: 14, fontWeight: '700' }}>{open ? 'Hide speaker details' : 'Speakers (' + list.length + ')'}</Text>
        </Pressable>
        {(() => {
          // One-tap fixes: a speaker still called "Speaker 1", and names from the call not used yet.
          const names = recNames[r.id] || [];
          const labels = list.map(p => p.label);
          const free = names.filter(n => !labels.includes(n));
          const generic = list.filter(p => /^speaker\s*\d+$/i.test(p.label));
          if (!free.length || !generic.length) return null;
          return generic.map(p => (
            <View key={'fix' + p.label} style={{ marginBottom: 8 }}>
              <Text style={s.small}>{'Who is ' + p.label + '? Tap to fix it everywhere.'}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {free.map(n => (
                  <Pressable key={n} onPress={() => renameSpeaker(r.id, p.label, n)} accessibilityRole='button' accessibilityLabel={p.label + ' is ' + n} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, marginRight: 6, marginTop: 6, borderWidth: 1, borderColor: colors[p.label] || '#78e2c3' }}>
                    <Text style={{ color: colors[p.label] || '#78e2c3', fontSize: 14, fontWeight: '700' }}>{n}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ));
        })()}
        {open && <WhoRow names={recNames[r.id] || []} onChange={n => { setRecNames(c => ({ ...c, [r.id]: n })); saveNames(r.id, n); }} hint='Used when you tap Redo the transcript, and for the quick fixes.' />}
        {open && list.map((p, i) => {
          const renaming = !!renSp && renSp.id === r.id && renSp.old === p.label;
          const playingAll = !!playNow && playNow.id === r.id && playNow.who === p.label;
          return (
            <View key={i} style={{ borderLeftWidth: 4, borderLeftColor: colors[p.label] || '#aeb4bd', paddingLeft: 10, marginBottom: 10 }}>
              <Text style={{ color: colors[p.label] || '#f2f6ff', fontSize: 15, fontWeight: '800' }}>{p.label}</Text>
              {!!p.reason && <Text style={s.small}>{p.reason}</Text>}
              {renaming ? (
                <View>
                  <Input style={[s.input, { marginTop: 6 }]} autoFocus value={renSp.text} onChangeText={v => setRenSp({ id: r.id, old: p.label, text: v })} onSubmitEditing={saveSpeaker} returnKeyType='done' placeholder='New name' placeholderTextColor='#b2b8c1' />
                  <View style={s.row}>
                    <Btn solid label='Save name' onPress={saveSpeaker} />
                    <Btn label='Cancel' color='#d2d6dc' onPress={() => setRenSp(null)} />
                  </View>
                </View>
              ) : (
                <View style={s.row}>
                  <Btn label='Rename' color='#7ab8ff' onPress={() => setRenSp({ id: r.id, old: p.label, text: p.label })} />
                  {!!r.audio_path && <Btn keep solid={playingAll} label={playingAll ? 'Stop' : 'Play all of ' + p.label} color={colors[p.label] || '#78e2c3'} onPress={() => playSpeaker(r, text, p.label)} />}
                </View>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  // Words found are shown on a yellow background.
  const mark = (p, q) => {
    if (!q) return p;
    const low = p.toLowerCase();
    const out = [];
    let at = 0;
    for (let k = low.indexOf(q, 0); k >= 0; k = low.indexOf(q, at)) {
      if (k > at) out.push(p.slice(at, k));
      out.push(<Text key={k} style={{ backgroundColor: '#ffd180', color: '#1d1f22' }}>{p.slice(k, k + q.length)}</Text>);
      at = k + q.length;
    }
    out.push(p.slice(at));
    return out;
  };
  const renderTranscript = (text, id, selecting) => {
    const turns = parseTranscript(text);
    const fq = !selecting && find.trim().length >= 2 ? find.trim().toLowerCase() : '';
    const hasQ = t => !fq || ((t.who || '') + '\n' + turnText(t)).toLowerCase().includes(fq);
    const shown = turns.filter(hasQ).length;
    const picked = pickedOf(id);
    const rec = recs.find(x => x.id === id);
    const canPlay = !!(rec && rec.audio_path) && !selecting;
    return (
      <View style={{ marginTop: 8 }}>
        {!selecting && (
          <View style={{ marginBottom: 10 }}>
            <Input style={[s.input, { marginBottom: 4 }]} value={find} onChangeText={setFind} placeholder='Find in this transcript' placeholderTextColor='#b2b8c1' returnKeyType='search' autoCorrect={false} clearButtonMode='while-editing' />
            {!!fq && <Text style={s.small}>{shown ? shown + (shown === 1 ? ' part says ' : ' parts say ') + '"' + find.trim() + '"' : 'Not found in this transcript.'}</Text>}
          </View>
        )}
        {turns.map((t, i) => {
          if (!hasQ(t)) return null;
          const on = selecting && picked.indexOf(i) >= 0;
          const now = !!playNow && playNow.id === id && playNow.i === i;
          const body = t.plain ? (
            t.plain.map((p, j) => (
              <Text key={j} selectable={!selecting} style={[bodyStyle, j > 0 && { marginTop: 10 }]}>{mark(p, fq)}</Text>
            ))
          ) : (
            <View style={{ borderLeftWidth: 4, borderLeftColor: t.color, backgroundColor: t.color + (now ? '40' : '1f'), borderRadius: 8, paddingLeft: 12, paddingRight: 10, paddingVertical: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', flex: 1 }}>
                  <Text style={{ color: t.color, fontSize: 16, fontWeight: '800' }}>{t.who}</Text>
                  <Text style={{ color: '#b2b8c1', fontSize: 13, marginLeft: 8 }}>{t.time}</Text>
                </View>
                {canPlay && (
                  <Pressable onPress={() => playTurn(rec, text, i)} hitSlop={8} style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, borderWidth: 1, borderColor: t.color, backgroundColor: now ? t.color : 'transparent' }}>
                    <Text style={{ color: now ? '#10241f' : t.color, fontWeight: '800', fontSize: 13 }}>{now ? 'Stop' : 'Play'}</Text>
                  </Pressable>
                )}
              </View>
              {t.text.map((p, j) => (
                <Text key={j} selectable={!selecting} style={[bodyStyle, { marginTop: j === 0 ? 2 : 10 }]}>{mark(p, fq)}</Text>
              ))}
            </View>
          );
          if (!selecting) return <View key={i} style={{ marginBottom: 14 }}>{body}</View>;
          return (
            <Pressable key={i} onPress={() => togglePick(id, i)} style={[{ marginBottom: 14, borderRadius: 10, borderWidth: 2, borderColor: 'transparent', padding: 2 }, on && { borderColor: '#78e2c3' }]}>
              {body}
              {on && <Text style={{ color: '#78e2c3', fontSize: 13, fontWeight: '800', marginTop: 4 }}>Selected</Text>}
            </Pressable>
          );
        })}
      </View>
    );
  };

  const renderSelectBar = id => (
    <View style={{ marginTop: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#78e2c3' }}>
      <Text style={s.small}>Tap speaker blocks below to select them. Then tap a box name, or hold the words and drag them.</Text>
      {!!selText && (
        <View {...chipPan.panHandlers} style={{ backgroundColor: lifted ? '#595e67' : '#345248', borderColor: '#78e2c3', borderWidth: 1, borderRadius: 14, padding: 10, marginTop: 8, opacity: lifted ? 0.6 : 1 }}>
          <Text style={{ color: '#78e2c3', fontSize: 12, fontWeight: '800' }}>Hold and drag to a box</Text>
          <Text style={{ color: '#f2f6ff', fontSize: 15, marginTop: 4 }} numberOfLines={3}>{selText}</Text>
        </View>
      )}
      {!!selText && (
        <View style={s.row}>
          {Q.map(q => (
            <Btn key={q.id} keep label={q.action} color={q.color} onPress={() => makeFromSel(selText, q.id)} />
          ))}
        </View>
      )}
    </View>
  );

  const dropSuggestion = async (r, key) => {
    const rest = (r.suggestions || []).filter(x => x.key !== key);
    setRecs(c => c.map(x => (x.id === r.id ? { ...x, suggestions: rest } : x)));
    await patchRow(r.id, { suggestions: rest });
  };

  const insertSuggestion = async sg => {
    if (sg.kind === 'event' && sg.due_date) {
      return supabase.from('life_events').insert({ title: sg.title, event_date: sg.due_date, start_time: sg.start_time || null, duration_min: sg.duration_min || 60 });
    }
    const timed = !!(sg.start_time && sg.due_date);
    return supabase.from('life_tasks').insert({
      title: sg.title,
      quadrant: sg.quadrant,
      area: sg.area,
      due_date: sg.due_date || null,
      start_time: timed ? sg.start_time : null,
      duration_min: timed ? sg.duration_min || 60 : null,
    });
  };

  const approve = async (r, sg) => {
    const res = await insertSuggestion(sg);
    if (res.error) return setErr(res.error.message);
    await dropSuggestion(r, sg.key);
    if (onChanged) onChanged();
  };

  const approveAll = async r => {
    let rest = (r.suggestions || []).slice();
    for (const sg of r.suggestions || []) {
      const res = await insertSuggestion(sg);
      if (res.error) {
        setErr(res.error.message);
        break;
      }
      rest = rest.filter(x => x.key !== sg.key);
    }
    setRecs(c => c.map(x => (x.id === r.id ? { ...x, suggestions: rest } : x)));
    await patchRow(r.id, { suggestions: rest });
    if (onChanged) onChanged();
  };

  const remove = r => {
    Alert.alert('Delete this recording?', 'It goes to Recently deleted in Settings for 30 days. Tasks you already approved stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (playerRid.current === r.id) dropPlayer();
          setRecs(c => c.filter(x => x.id !== r.id));
          deleteLater({
            id: r.id,
            title: r.title,
            what: 'recording',
            undo: loadRecs,
            run: async () => {
              const d = await softDelete(supabase, 'life_recordings', r.id);
              if (d.error) setErr(d.error.message);
              if (failed && failed.id === r.id) setFailed(null);
            },
          });
        },
      },
    ]);
  };

  const isStale = r => r.status === 'processing' && Date.now() - Math.max(new Date(r.created_at).getTime(), retriedAt.current[r.id] || 0) > staleMs(r);

  const statusText = r => {
    if (isStale(r)) return 'Stuck. Tap Retry.';
    if (r.status === 'uploading') return 'Not uploaded';
    if (r.status === 'queued') return 'Waiting for AI...';
    if (r.status === 'processing') return 'AI is listening. This can take a few minutes.';
    if (r.error === AI_OFF) return 'Saved. AI is off, so there is no transcript.';
    if (r.status === 'error') return 'Failed: ' + (r.error || 'unknown error');
    return 'Ready';
  };

  const recording = rs.isRecording;
  const page = recs.find(x => x.id === trPage);
  // Search across recordings: the title, the summary, or (from the server) the transcript.
  const matchRec = r => {
    const q = listQ.trim().toLowerCase();
    if (q.length < 2) return true;
    return String(r.title || '').toLowerCase().includes(q) || String(r.summary || '').toLowerCase().includes(q) || (hits || []).includes(r.id);
  };

  if (page) {
    const text = trs[page.id];
    const editingTr = !!editTr && editTr.id === page.id;
    const selecting = selMode === page.id;
    const menu = menuFor === 'tr';
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {!editingTr && (
            <Pressable onPress={() => closeTranscript(page.id)} accessibilityRole='button' accessibilityLabel='Back to recordings' style={{ minHeight: 44, justifyContent: 'center', paddingRight: 12 }}>
              <Text style={{ color: '#78e2c3', fontSize: 16, fontWeight: '800' }}>{'< Back'}</Text>
            </Pressable>
          )}
          <Text style={[s.cardTitle, { flex: 1, marginBottom: 0 }]} numberOfLines={1}>{page.title}</Text>
          {text != null && !editingTr && !selecting && <DotsBtn open={menu} label='More for this transcript' onPress={() => setMenuFor(menu ? null : 'tr')} />}
          {selecting && <Btn solid label='Done' onPress={() => toggleSelMode(page.id)} />}
        </View>
        {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{err}</Text>}
        {menu && !selecting && !editingTr && (
          <MenuList items={[
            { label: 'Pick lines to make tasks', onPress: () => { setMenuFor(null); toggleSelMode(page.id); } },
            { label: 'Save transcript', onPress: () => { setMenuFor(null); saveTranscript(page); } },
            { label: 'Edit the text', onPress: () => { setMenuFor(null); startEditTr(page.id); } },
            !!page.audio_path && { label: 'Redo the transcript', onPress: () => { setMenuFor(null); redo(page); } },
          ]} />
        )}
        {!editingTr && !selecting && renderWhole(page)}
        {text == null && !err && <Text style={[s.muted, { marginTop: 12 }]}>Loading...</Text>}
        {selecting && !editingTr && renderSelectBar(page.id)}
        {text != null && !editingTr && renderSpeakers(page, text)}
        {text != null && !editingTr && renderTranscript(text, page.id, selecting)}
        {editingTr && (
          <View style={{ marginTop: 8 }}>
            <Text style={s.small}>Keep each speaker line as 0:00 Name: words, with a blank line between turns.</Text>
            <Input style={[s.input, { minHeight: 220, textAlignVertical: 'top', marginTop: 6 }]} multiline value={editTr.text} onChangeText={v => setEditTr({ id: page.id, text: v })} />
            <View style={[s.row, { justifyContent: 'flex-end' }]}>
              <Btn label='Cancel' color='#d2d6dc' onPress={() => setEditTr(null)} />
              <Btn solid label='Save' onPress={saveTr} />
            </View>
          </View>
        )}
      </View>
    );
  }

  return (
    <View>
      <Text style={s.muted}>The AI sums up each recording and suggests tasks.</Text>

      {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{err}</Text>}
      {!!failed && !busy && <View style={s.row}><Btn solid label='Retry upload' onPress={() => retry({ id: failed.id })} /></View>}

      <View style={s.card}>
        {recording ? (
          <View>
            <Text style={[s.cardTitle, { color: '#ff9797' }]}>{'Recording  ' + fmt(secs)}</Text>
            <Text style={s.small}>{'Stops by itself at ' + fmt(MAX_SEC) + '.'}</Text>
            <Input style={[s.input, { marginTop: 8 }]} value={recName} onChangeText={v => { recNameRef.current = v; setRecName(v); }} placeholder='Name this recording (optional)' placeholderTextColor='#b2b8c1' maxLength={80} returnKeyType='done' />
            <WhoRow names={who} onChange={setWho} />
            <StopButton label='Stop and process' onStop={stopRec} />
          </View>
        ) : (
          <View>
            {!!busy ? <Text style={s.small}>{busy}</Text> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
                <Btn solid label='Start recording' onPress={confirmThenStart} />
                <Btn label='Upload / Import' color='#7ab8ff' onPress={() => openMenu('Upload or import', [{ label: 'Audio file', onPress: () => upRef.current && upRef.current() }, { label: 'Call transcript file (.vtt, .srt, .txt)', onPress: () => imRef.current && imRef.current(true) }, { label: 'Paste a transcript', onPress: () => imRef.current && imRef.current(false) }], 'Bring in a recording or a transcript from Zoom, Teams or Google Meet.')} />
                <UploadAudio startRef={upRef} supabase={supabase} userId={userId} geminiKey={geminiKey} onDone={loadRecs} />
                <ImportTranscript openRef={imRef} supabase={supabase} geminiKey={geminiKey} onDone={note => { if (note) setErr(note); loadRecs(); }} />
              </View>
            )}
            {!busy && <WhoRow names={who} onChange={setWho} />}
            <Text style={[s.small, { marginTop: 8 }]}>Make sure everyone agrees to be recorded.</Text>
            <Text style={s.small}>For video calls, put the call on speaker or set the phone near the computer, so everyone is heard.</Text>
          </View>
        )}
      </View>

      {recs.length > 0 && (
        <View style={{ marginTop: 10 }}>
          <Input style={[s.input, { marginBottom: 4 }]} value={listQ} onChangeText={setListQ} placeholder='Search recordings and transcripts' placeholderTextColor='#b2b8c1' returnKeyType='search' autoCorrect={false} clearButtonMode='while-editing' />
          {listQ.trim().length >= 2 && <Text style={s.small}>{(() => { const n = recs.filter(r => matchRec(r)).length; return n ? n + (n === 1 ? ' recording' : ' recordings') + '. Open one to see where.' : hits == null ? 'Searching...' : 'Nothing found.'; })()}</Text>}
        </View>
      )}
      {ready && recs.length === 0 && <Empty pic='mic' title='Recordings' text='Record a meeting, a call or a thought. You get a transcript, a short summary and suggested tasks. Tap the record button to start.' />}
      {recs.filter(r => matchRec(r)).map(r => {
        const open = openId === r.id;
        const sugg = r.suggestions || [];
        const stale = isStale(r);
        const editing = !!editT && editT.id === r.id;
        const sz = sizeStr(r.audio_bytes);
        const items = [
          { label: 'Rename', onPress: () => { setOpenId(r.id); setEditT({ id: r.id, text: r.title }); } },
          r.status === 'done' && { label: 'Save transcript', onPress: () => saveTranscript(r) },
          !!r.audio_path && { label: 'Save audio' + (sz ? ' (' + sz + ')' : ''), onPress: () => saveAudio(r) },
          !!r.audio_path && r.status === 'done' && { label: 'Redo the transcript', onPress: () => redo(r) },
          { label: 'Delete', danger: true, onPress: () => remove(r) },
        ];
        return (
          <View key={r.id} style={s.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable onPress={() => { setMenuFor(null); setOpenId(open ? null : r.id); }} onLongPress={() => holdMenu(r.title, items)} delayLongPress={400} accessibilityRole='button' accessibilityState={{ expanded: open }} style={{ flex: 1 }}>
                <Text style={[s.cardTitle, { marginBottom: 2 }]} numberOfLines={open ? undefined : 1}>{r.title}</Text>
                <Text style={s.small}>{new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + (r.duration_sec ? ', ' + fmt(r.duration_sec) : '') + (!r.audio_path && r.status === 'done' ? ' \u00b7 Imported' : '')}</Text>
                {(r.status !== 'done' || stale) && <Text style={[s.small, { color: (r.status === 'error' && r.error !== AI_OFF) || stale ? '#ff9797' : '#d2d6dc' }]}>{statusText(r)}</Text>}
              </Pressable>
              <DotsBtn label={'More for ' + r.title} onPress={() => openMenu(r.title, items)} />
            </View>
            {open && (
              <View style={{ marginTop: 8 }}>
                {editing ? (
                  <View>
                    <Input style={s.input} autoFocus value={editT.text} onChangeText={v => setEditT({ id: r.id, text: v })} onSubmitEditing={saveTitle} returnKeyType='done' />
                    <View style={s.row}>
                      <Btn solid label='Save name' onPress={saveTitle} />
                      <Btn label='Cancel' color='#d2d6dc' onPress={() => setEditT(null)} />
                    </View>
                  </View>
                ) : null}
                {renderWhole(r)}
                {!!r.summary && <Text style={[s.body, { marginTop: 10 }]}>{r.summary}</Text>}
                {sugg.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Suggestions (' + sugg.length + ')'}</Text>}
                {sugg.map(sg => (
                  <View key={sg.key} style={{ borderTopWidth: 1, borderTopColor: '#585d66', paddingTop: 10, marginTop: 8 }}>
                    <Text style={s.body}>{sg.title}</Text>
                    <Text style={s.small}>{(sg.kind === 'event' && sg.due_date ? 'Appointment' : (Q.find(q => q.id === sg.quadrant) || Q[1]).action) + (sg.due_date ? ' - ' + niceDate(sg.due_date) : '') + (sg.start_time ? ' - ' + rangeStr(sg.start_time, sg.duration_min || 60) : '')}</Text>
                    {!!sg.reason && <Text style={s.small}>{sg.reason}</Text>}
                    <View style={[s.row, { justifyContent: 'flex-end' }]}>
                      <Btn label='Skip' color='#d2d6dc' onPress={() => dropSuggestion(r, sg.key)} />
                      <Btn solid label='Add' onPress={() => approve(r, sg)} />
                    </View>
                  </View>
                ))}
                {sugg.length > 1 && <View style={[s.row, { justifyContent: 'flex-end' }]}><Btn solid label='Add all' onPress={() => approveAll(r)} /></View>}
                {r.status === 'done' && (
                  <Pressable onPress={() => openTranscript(r.id)} accessibilityRole='button' style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginTop: 8, borderTopWidth: 1, borderTopColor: '#585d66' }}>
                    <Text style={{ color: '#edf1f8', fontSize: 17 }}>Transcript</Text>
                    <Text style={{ color: '#b4bac3', fontSize: 22 }}>{'\u203a'}</Text>
                  </Pressable>
                )}
                {(r.status === 'error' || stale) && <View style={s.row}><Btn solid label='Retry' onPress={() => retry(r)} /></View>}
              </View>
            )}
          </View>
        );
      })}
      {recs.length > 0 && <StorageLine supabase={supabase} tick={recs.length} />}
      <View style={{ marginTop: 8, alignItems: 'flex-start' }}>
        <LostRecordings supabase={supabase} userId={userId} geminiKey={geminiKey} onDone={loadRecs} />
      </View>
    </View>
  );
}
