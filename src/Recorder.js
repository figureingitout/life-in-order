import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, Pressable, Alert, Linking, PanResponder, Keyboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioRecorder, useAudioRecorderState, requestRecordingPermissionsAsync, setAudioModeAsync, IOSOutputFormat, AudioQuality } from 'expo-audio';
import { s } from './styles';
import { Btn, Input } from './ui';
import { REC_ASK_KEY } from './Settings';
import { toStr, niceDate, WEEKDAYS, rangeStr, Q } from './util';

const MAX_SEC = 3600;
const SPEECH = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};
const COLS = 'id,created_at,title,duration_sec,status,error,summary,suggestions,audio_path,speakers';
const SPK = ['#78e2c3', '#7ab8ff', '#ffd180', '#ff9797', '#b6afff', '#f2a6e8'];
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
    if (names.indexOf(who) < 0) names.push(who);
    return { time: m[1], who, text: splitParas(m[3]), color: SPK[names.indexOf(who) % SPK.length] };
  });
  return turns;
};

const turnText = t => (t.plain ? t.plain : t.text || []).join('\n');

const renameInTranscript = (text, oldName, newName) => {
  const parts = String(text || '').split(/(\n\s*\n)/);
  return parts
    .map((p, i) => {
      if (i % 2 === 1) return p;
      return p.replace(TURN_HEAD, (m, a, b, c) => (b.trim() === oldName ? a + newName + c : m));
    })
    .join('');
};

export default function Recorder({ visible, supabase, userId, geminiKey, onChanged, startTick, stopTick, onState, onDragStart, onDragMove, onDragEnd, onMakeTask }) {
  const recorder = useAudioRecorder(SPEECH);
  const rs = useAudioRecorderState(recorder, 500);
  const [recs, setRecs] = useState([]);
  const [ask, setAsk] = useState(true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [openId, setOpenId] = useState(null);
  const [trs, setTrs] = useState({});
  const [failed, setFailed] = useState(null);
  const [editT, setEditT] = useState(null);
  const [editTr, setEditTr] = useState(null);
  const [renSp, setRenSp] = useState(null);
  const [spkOpen, setSpkOpen] = useState({});
  const [selMode, setSelMode] = useState(null);
  const [pick, setPick] = useState(null);
  const [lifted, setLifted] = useState(false);
  const consentAt = useRef(null);
  const lastDur = useRef(0);
  const stopping = useRef(false);
  const seenStart = useRef(startTick || 0);
  const seenStop = useRef(stopTick || 0);
  const chipRef = useRef('');
  const liftText = useRef('');
  const lift = useRef({ on: false, timer: null });
  const cb = useRef({});
  cb.current = { start: onDragStart, move: onDragMove, end: onDragEnd };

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

  const loadRecs = useCallback(async () => {
    const r = await supabase.from('life_recordings').select(COLS).order('created_at', { ascending: false }).limit(30);
    if (r.error) setErr(r.error.message);
    else setRecs(r.data || []);
  }, [supabase]);

  useEffect(() => {
    if (!visible) return;
    loadRecs();
    AsyncStorage.getItem(REC_ASK_KEY).then(v => setAsk(v !== 'off'));
  }, [visible, loadRecs]);

  const working = recs.some(r => r.status === 'queued' || r.status === 'processing');
  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(loadRecs, 6000);
    return () => clearInterval(t);
  }, [working, loadRecs]);

  const patchRow = (id, fields) => supabase.from('life_recordings').update(fields).eq('id', id);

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

  const saveSpeaker = async () => {
    const e = renSp;
    if (!e) return;
    const name = e.text.trim();
    if (!name) return setErr('A speaker name cannot be empty.');
    if (name.length > 40) return setErr('Use 40 characters or fewer for a speaker name.');
    if (name.indexOf(':') >= 0) return setErr('A speaker name cannot contain a colon.');
    if (name === e.old) return setRenSp(null);
    const rec = recs.find(x => x.id === e.id);
    const cur = trs[e.id];
    if (!rec || cur == null) return setRenSp(null);
    setErr('');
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
    const now = new Date();
    const opts = { body: { recording_id: id, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await supabase.functions.invoke('process-recording', opts);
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
      const u = await patchRow(id, { audio_path: path, status: 'queued', error: null });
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
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) return setErr('Microphone access is off. Turn it on in Settings > Life In Order.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: true });
      await recorder.prepareToRecordAsync();
      consentAt.current = new Date().toISOString();
      lastDur.current = 0;
      stopping.current = false;
      recorder.record();
    } catch (e) {
      setErr('Could not start recording: ' + String((e && e.message) || e));
    }
  };

  const confirmThenStart = async () => {
    if (rs.isRecording || busy) return;
    setErr('');
    const v = await AsyncStorage.getItem(REC_ASK_KEY);
    if (v === 'off') return beginRec();
    Alert.alert(
      'Start recording?',
      'Recording laws differ by state. Many require everyone in the conversation to agree. Does everyone here know and agree to be recorded?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, start', onPress: () => beginRec() },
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
      const title = 'Conversation ' + niceDate(toStr(new Date()));
      const ins = await supabase.from('life_recordings').insert({ title, duration_sec: dur, consent_at: consentAt.current || new Date().toISOString() }).select('id').single();
      if (ins.error) throw new Error(ins.error.message);
      await uploadAndProcess(ins.data.id, uri);
    } catch (e) {
      setBusy('');
      setErr('Could not save the recording: ' + String((e && e.message) || e));
    }
  };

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
          <Text style={{ color: '#7ab8ff', fontSize: 14, fontWeight: '700' }}>{open ? 'Hide speaker details' : 'Speakers (' + list.length + ') - tap to rename or see why'}</Text>
        </Pressable>
        {open && list.map((p, i) => {
          const renaming = !!renSp && renSp.id === r.id && renSp.old === p.label;
          return (
            <View key={i} style={{ borderLeftWidth: 4, borderLeftColor: colors[p.label] || '#5b6a82', paddingLeft: 10, marginBottom: 10 }}>
              <Text style={{ color: colors[p.label] || '#f2f6ff', fontSize: 15, fontWeight: '800' }}>{p.label}</Text>
              {!!p.reason && <Text style={s.small}>{p.reason}</Text>}
              {renaming ? (
                <View>
                  <Input style={[s.input, { marginTop: 6 }]} autoFocus value={renSp.text} onChangeText={v => setRenSp({ id: r.id, old: p.label, text: v })} onSubmitEditing={saveSpeaker} returnKeyType='done' placeholder='New name' placeholderTextColor='#8693a8' />
                  <View style={s.row}>
                    <Btn solid label='Save name' onPress={saveSpeaker} />
                    <Btn label='Cancel' color='#b8c5d8' onPress={() => setRenSp(null)} />
                  </View>
                </View>
              ) : (
                <View style={s.row}>
                  <Btn label='Rename' color='#7ab8ff' onPress={() => setRenSp({ id: r.id, old: p.label, text: p.label })} />
                </View>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  const renderTranscript = (text, id, selecting) => {
    const turns = parseTranscript(text);
    const picked = pickedOf(id);
    return (
      <View style={{ marginTop: 8 }}>
        {turns.map((t, i) => {
          const on = selecting && picked.indexOf(i) >= 0;
          const body = t.plain ? (
            t.plain.map((p, j) => (
              <Text key={j} selectable={!selecting} style={[bodyStyle, j > 0 && { marginTop: 10 }]}>{p}</Text>
            ))
          ) : (
            <View style={{ borderLeftWidth: 4, borderLeftColor: t.color, backgroundColor: t.color + '1f', borderRadius: 8, paddingLeft: 12, paddingRight: 10, paddingVertical: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                <Text style={{ color: t.color, fontSize: 16, fontWeight: '800' }}>{t.who}</Text>
                <Text style={{ color: '#8693a8', fontSize: 13, marginLeft: 8 }}>{t.time}</Text>
              </View>
              {t.text.map((p, j) => (
                <Text key={j} selectable={!selecting} style={[bodyStyle, { marginTop: j === 0 ? 2 : 10 }]}>{p}</Text>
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
      <Text style={s.small}>Tap speaker blocks below to select them. Then hold the chip and drag it onto a Matrix box above, or tap a box name.</Text>
      {!!selText && (
        <View {...chipPan.panHandlers} style={{ backgroundColor: lifted ? '#3a4659' : '#1f3a36', borderColor: '#78e2c3', borderWidth: 1, borderRadius: 14, padding: 10, marginTop: 8, opacity: lifted ? 0.6 : 1 }}>
          <Text style={{ color: '#78e2c3', fontSize: 12, fontWeight: '800' }}>Hold and drag to a Matrix box</Text>
          <Text style={{ color: '#f2f6ff', fontSize: 15, marginTop: 4 }} numberOfLines={3}>{selText}</Text>
        </View>
      )}
      {!!selText && (
        <View style={s.row}>
          {Q.map(q => (
            <Btn key={q.id} label={q.action} color={q.color} onPress={() => makeFromSel(selText, q.id)} />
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
    Alert.alert('Delete this recording?', 'This permanently deletes the audio, transcript and summary. Tasks you already approved stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (r.audio_path) await supabase.storage.from('recordings').remove([r.audio_path]);
          const d = await supabase.from('life_recordings').delete().eq('id', r.id);
          if (d.error) setErr(d.error.message);
          if (failed && failed.id === r.id) setFailed(null);
          await loadRecs();
        },
      },
    ]);
  };

  const statusText = r => {
    const stale = r.status === 'processing' && Date.now() - new Date(r.created_at).getTime() > 25 * 60 * 1000;
    if (stale) return 'Stuck. Tap Retry.';
    if (r.status === 'uploading') return 'Not uploaded';
    if (r.status === 'queued') return 'Waiting for AI...';
    if (r.status === 'processing') return 'AI is listening. This can take a few minutes.';
    if (r.status === 'error') return 'Failed: ' + (r.error || 'unknown error');
    return 'Ready';
  };

  const recording = rs.isRecording;

  return (
    <View style={visible ? null : { display: 'none' }}>
      <Text style={s.muted}>Record a conversation, then the AI writes a summary and suggests tasks and appointments. Nothing is added until you approve it.</Text>

      {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{err}</Text>}
      {!!failed && !busy && <View style={s.row}><Btn solid label='Retry upload' onPress={() => retry({ id: failed.id })} /></View>}

      <View style={s.card}>
        {recording ? (
          <View>
            <Text style={[s.cardTitle, { color: '#ff9797' }]}>{'Recording  ' + fmt(secs)}</Text>
            <Text style={s.small}>{'Stops by itself at ' + fmt(MAX_SEC) + '. Keep the app open and the screen on.'}</Text>
            <View style={s.row}>
              <Btn solid color='#ff6b6b' label='Stop and process' onPress={stopRec} />
            </View>
          </View>
        ) : (
          <View>
            <Text style={s.cardTitle}>New recording</Text>
            <Text style={s.small}>{ask ? 'You will be asked to confirm that everyone agreed before recording starts. Recording laws differ by state.' : 'The reminder to confirm everyone agreed is off. You can turn it back on in Settings.'}</Text>
            {!!busy ? <Text style={s.small}>{busy}</Text> : <View style={s.row}><Btn solid color='#78e2c3' label='Start recording' onPress={confirmThenStart} /></View>}
          </View>
        )}
      </View>

      {recs.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No recordings yet.</Text>}
      {recs.map(r => {
        const open = openId === r.id;
        const sugg = r.suggestions || [];
        const stale = r.status === 'processing' && Date.now() - new Date(r.created_at).getTime() > 25 * 60 * 1000;
        const editing = !!editT && editT.id === r.id;
        const editingTr = !!editTr && editTr.id === r.id;
        const selecting = selMode === r.id;
        return (
          <View key={r.id} style={s.card}>
            <Pressable onPress={() => setOpenId(open ? null : r.id)}>
              <Text style={s.cardTitle}>{r.title}</Text>
              <Text style={s.small}>{fmt(r.duration_sec) + ' - ' + new Date(r.created_at).toLocaleString()}</Text>
              <Text style={[s.small, r.status === 'error' || stale ? { color: '#ff9797' } : r.status === 'done' ? { color: '#78e2c3' } : { color: '#ffd180' }]}>{statusText(r)}</Text>
            </Pressable>
            {open && (
              <View style={{ marginTop: 8 }}>
                {editing ? (
                  <View>
                    <Input style={s.input} autoFocus value={editT.text} onChangeText={v => setEditT({ id: r.id, text: v })} onSubmitEditing={saveTitle} returnKeyType='done' />
                    <View style={s.row}>
                      <Btn solid label='Save name' onPress={saveTitle} />
                      <Btn label='Cancel' color='#b8c5d8' onPress={() => setEditT(null)} />
                    </View>
                  </View>
                ) : (
                  <View style={s.row}>
                    <Btn label='Rename' color='#7ab8ff' onPress={() => setEditT({ id: r.id, text: r.title })} />
                  </View>
                )}
                {!!r.summary && <Text style={s.body}>{r.summary}</Text>}
                {r.status === 'done' && sugg.length === 0 && <Text style={[s.small, { marginTop: 8 }]}>No suggestions left to review.</Text>}
                {sugg.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Suggestions (' + sugg.length + ')'}</Text>}
                {sugg.map(sg => (
                  <View key={sg.key} style={[s.task, { marginTop: 8 }]}>
                    <Text style={s.body}>{sg.title}</Text>
                    <Text style={s.small}>{(sg.kind === 'event' && sg.due_date ? 'Appointment' : 'Task - ' + sg.quadrant + ' - ' + sg.area) + (sg.due_date ? ' - ' + niceDate(sg.due_date) : '') + (sg.start_time ? ' - ' + rangeStr(sg.start_time, sg.duration_min || 60) : '') + ' - for ' + sg.who}</Text>
                    {!!sg.reason && <Text style={s.small}>{sg.reason}</Text>}
                    <View style={[s.row, { justifyContent: 'flex-end' }]}>
                      <Btn label='Reject' color='#ff6b6b' onPress={() => dropSuggestion(r, sg.key)} />
                      <Btn solid label='Approve' onPress={() => approve(r, sg)} />
                    </View>
                  </View>
                ))}
                {sugg.length > 1 && <View style={[s.row, { justifyContent: 'flex-end' }]}><Btn solid label='Approve all' onPress={() => approveAll(r)} /></View>}
                {r.status === 'done' && <View style={s.row}><Btn label={trs[r.id] != null ? 'Hide transcript' : 'Show transcript'} color='#7ab8ff' onPress={() => showTranscript(r.id)} />{trs[r.id] != null && !editingTr && <Btn label='Edit transcript' color='#78e2c3' onPress={() => startEditTr(r.id)} />}{trs[r.id] != null && !editingTr && <Btn label={selecting ? 'Stop selecting' : 'Select for tasks'} color='#78e2c3' solid={selecting} onPress={() => toggleSelMode(r.id)} />}{!!r.audio_path && <Btn label='Redo transcript' color='#ffd180' onPress={() => redo(r)} />}</View>}
                {trs[r.id] != null && !editingTr && selecting && renderSelectBar(r.id)}
                {trs[r.id] != null && !editingTr && renderSpeakers(r, trs[r.id])}
                {trs[r.id] != null && !editingTr && renderTranscript(trs[r.id], r.id, selecting)}
                {editingTr && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={s.small}>Edit the text. Keep each speaker line as 0:00 Name: words, with a blank line between turns, so the colors still work.</Text>
                    <Input style={[s.input, { minHeight: 220, textAlignVertical: 'top', marginTop: 6 }]} multiline value={editTr.text} onChangeText={v => setEditTr({ id: r.id, text: v })} />
                    <View style={[s.row, { justifyContent: 'flex-end' }]}>
                      <Btn label='Cancel' color='#b8c5d8' onPress={() => setEditTr(null)} />
                      <Btn solid label='Save transcript' onPress={saveTr} />
                    </View>
                  </View>
                )}
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  {!!r.audio_path && <Btn label='Save audio' color='#b8c5d8' onPress={() => saveAudio(r)} />}
                  {(r.status === 'error' || stale) && <Btn label='Retry' color='#ffd180' onPress={() => retry(r)} />}
                  <Btn label='Delete' color='#ff6b6b' onPress={() => remove(r)} />
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
