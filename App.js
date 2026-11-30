import 'react-native-url-polyfill/auto';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SafeAreaView, View, Text, TextInput, Pressable, ScrollView, StyleSheet, StatusBar, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const VERSION = 'v0.0.5';
const KEY_STORE = 'life_in_order_gemini_key';
const supabase = createClient(
  'https://xysxvehorhzhcdvpwfhq.supabase.co',
  'sb_publishable_JJzQJmTJjSoTWl4y209OWg_uwmXjYOl',
  { auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
);

const TABS = ['Matrix', 'Routines', 'AI'];
const Q = [
  { id: 'do', label: 'Urgent + Important', action: 'Do now', color: '#ff9797' },
  { id: 'schedule', label: 'Not urgent + Important', action: 'Schedule', color: '#78e2c3' },
  { id: 'limit', label: 'Urgent + Not important', action: 'Delegate / limit', color: '#ffd180' },
  { id: 'drop', label: 'Not urgent + Not important', action: 'Reconsider', color: '#b6afff' },
];
const qOf = id => Q.find(q => q.id === id) || Q[1];

function Btn({ label, onPress, color, solid, disabled }) {
  const c = color || '#78e2c3';
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[s.btn, { borderColor: c }, solid && { backgroundColor: c }, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnText, { color: solid ? '#10241f' : c }]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const scrollRef = useRef(null);
  const legacyRef = useRef(false);
  const [session, setSession] = useState(undefined);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [tab, setTab] = useState('Matrix');
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [err, setErr] = useState('');
  const [text, setText] = useState('');
  const [area, setArea] = useState('Personal');
  const [nText, setNText] = useState('');
  const [rText, setRText] = useState('');
  const [drafts, setDrafts] = useState({});

  const [capBusy, setCapBusy] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [pending, setPending] = useState(null);
  const [capMsg, setCapMsg] = useState('');

  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [aiSummary, setAiSummary] = useState('');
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
  }, []);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current && scrollRef.current.scrollToEnd({ animated: false }), 80);
    return () => clearTimeout(t);
  }, [tab, sel]);

  const load = useCallback(async () => {
    const t = await supabase.from('life_tasks').select('*').order('created_at');
    const n = await supabase.from('life_inbox').select('*').order('created_at');
    const r = await supabase.from('life_routines').select('*, life_routine_steps(*)').order('created_at');
    const c = await supabase.from('life_corrections').select('*').order('created_at', { ascending: false }).limit(30);
    const bad = t.error || n.error || r.error || c.error;
    if (bad) setErr(bad.message);
    else {
      setTasks(t.data);
      setNotes(n.data);
      setCorrections(c.data);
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

  const captureNote = async (raw, silent) => {
    const body = (raw || '').trim();
    if (!body) return false;
    setCapBusy(true);
    setPending(null);
    setCapMsg('');
    const opts = {
      body: {
        mode: 'capture',
        text: body,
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
    const ins = await supabase
      .from('life_tasks')
      .insert({ title: data.title || body, quadrant: data.quadrant, area: data.area, ai_quadrant: data.quadrant, ai_area: data.area })
      .select()
      .single();
    setCapBusy(false);
    if (ins.error) {
      setErr(ins.error.message);
      return false;
    }
    setPlaced({ id: ins.data.id, title: ins.data.title, q: data.quadrant, a: data.area, aiQ: data.quadrant, aiA: data.area, reason: data.reason || '', corrId: null });
    await load();
    return true;
  };

  const submitCapture = () => {
    const v = nText;
    if (!v.trim() || capBusy) return;
    setNText('');
    captureNote(v, false);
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
  const undoPlaced = async () => {
    const p = placed;
    if (!p) return;
    if (p.corrId) await supabase.from('life_corrections').delete().eq('id', p.corrId);
    setPlaced(null);
    await run(supabase.from('life_tasks').delete().eq('id', p.id));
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
    const open = tasks.filter(t => !t.done).map(t => ({ task_id: t.id, title: t.title, quadrant: t.quadrant, area: t.area }));
    let body;
    if (mode === 'sort') body = { mode, text: aiText };
    else if (mode === 'review') body = { mode, tasks: open };
    else if (mode === 'plan') body = { mode, text: aiText, tasks: open };
    else body = { mode, text: aiText, routines: routines.map(r => ({ title: r.title, steps: r.steps.map(x => x.title) })) };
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
    else await run(supabase.from('life_tasks').insert({ title: sg.title, quadrant: sg.quadrant, area: sg.area }));
    setAiOut(c => c.filter(x => x.key !== sg.key));
  };
  const reject = sg => setAiOut(c => c.filter(x => x.key !== sg.key));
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
              <TextInput style={s.input} placeholder='Email' placeholderTextColor='#8693a8' autoCapitalize='none' keyboardType='email-address' value={email} onChangeText={setEmail} />
              <TextInput style={s.input} placeholder='Password' placeholderTextColor='#8693a8' secureTextEntry autoCapitalize='none' value={password} onChangeText={setPassword} />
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

  const quad = sel ? qOf(sel) : null;
  const inQuad = qid => tasks.filter(t => t.quadrant === qid);
  const openCount = tasks.filter(t => !t.done).length;
  const SLOT = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
  const showCapture = tab === 'Matrix';
  const otherArea = a => (a === 'Work' ? 'Personal' : 'Work');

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

  const renderQuadrant = () => (
    <View>
      <Text style={[s.qTitle, { color: quad.color }]}>{quad.action}</Text>
      <Text style={s.muted}>{quad.label}</Text>
      {inQuad(quad.id).length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>Nothing here yet.</Text>}
      {inQuad(quad.id).map(t => (
        <View key={t.id} style={[s.task, { marginTop: 10 }]}>
          <Pressable onPress={() => toggle(t)}>
            <Text style={[s.body, t.done && s.done]}>{(t.done ? '[x] ' : '[ ] ') + t.title}</Text>
            <Text style={s.small}>{t.area + (t.ai_quadrant ? ' - placed by AI' : '')}</Text>
          </Pressable>
          <View style={s.row}>
            <Text style={s.small}>Move to: </Text>
            {Q.filter(x => x.id !== t.quadrant).map(x => (
              <Btn key={x.id} label={x.action} color={x.color} onPress={() => adjust(t, x.id, t.area)} />
            ))}
            <Btn label={'Make ' + otherArea(t.area)} color='#b8c5d8' onPress={() => adjust(t, t.quadrant, otherArea(t.area))} />
            <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
          </View>
        </View>
      ))}
      <View style={s.card}>
        <TextInput style={s.input} placeholder={'Add to ' + quad.action} placeholderTextColor='#8693a8' value={text} onChangeText={setText} onSubmitEditing={() => add(quad.id)} />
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

          {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

          {tab === 'Routines' && (
            <View>
              <Text style={s.muted}>Routines are saved to your account. Tap a step to check it off.</Text>
              {routines.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No routines yet. Create one below, or ask the AI tab to suggest some.</Text>}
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
                  <TextInput style={[s.input, { marginTop: 10 }]} placeholder='Add a step' placeholderTextColor='#8693a8' value={drafts[r.id] || ''} onChangeText={v => setDrafts(c => ({ ...c, [r.id]: v }))} onSubmitEditing={() => addStep(r)} />
                  <View style={s.row}>
                    <Btn label='Add step' onPress={() => addStep(r)} />
                    <Btn label='Reset' color='#b8c5d8' onPress={() => resetRoutine(r)} />
                    <Btn label='Delete routine' color='#ff6b6b' onPress={() => removeRoutine(r.id)} />
                  </View>
                </View>
              ))}
              <View style={s.card}>
                <TextInput style={s.input} placeholder='Name a new routine' placeholderTextColor='#8693a8' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
                <Btn solid label='Create routine' onPress={addRoutine} />
              </View>
            </View>
          )}

          {tab === 'AI' && (
            <View>
              <Text style={s.muted}>Quick notes from the Matrix screen are sorted by the AI automatically. Here you can sort a longer brain dump, review the matrix, plan your day, or get routine ideas. Text you send goes to Google Gemini, so keep sensitive details out.</Text>

              <View style={s.card}>
                <Text style={s.cardTitle}>Your own Gemini key</Text>
                <Text style={s.small}>{geminiKey ? 'A personal key is saved on this phone and used for your AI requests.' : 'Optional for the owner. Required for everyone else. Get a free key at aistudio.google.com/apikey. It stays on this phone and is never saved on the server.'}</Text>
                {!geminiKey && (
                  <TextInput style={[s.input, { marginTop: 10 }]} placeholder='Paste your Gemini API key' placeholderTextColor='#8693a8' autoCapitalize='none' autoCorrect={false} secureTextEntry value={keyDraft} onChangeText={setKeyDraft} />
                )}
                <View style={s.row}>
                  {!geminiKey && <Btn solid disabled={!keyDraft.trim()} label='Save key' onPress={saveKey} />}
                  {!!geminiKey && <Btn color='#ff6b6b' label='Remove key' onPress={clearKey} />}
                </View>
              </View>

              {!!aiSummary && <Text style={[s.muted, { marginBottom: 8 }]}>{aiSummary}</Text>}

              {aiOut.map(sg => {
                const q = qOf(sg.quadrant);
                return (
                  <View key={sg.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: q.color }]}>
                    <Text style={s.body}>{sg.title}</Text>
                    <Text style={[s.small, { color: q.color }]}>{q.action + ' - ' + sg.area + (sg.task_id ? ' - move existing task' : ' - new task')}</Text>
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
                  <Text style={s.cardTitle}>Suggested plan for today</Text>
                  {aiPlan.map(p => (
                    <View key={p.key} style={{ marginBottom: 10 }}>
                      <Text style={[s.small, { color: '#ffd180' }]}>{SLOT[p.slot] || p.slot}</Text>
                      <Text style={s.body}>{p.title}</Text>
                      <Text style={s.small}>{p.reason}</Text>
                    </View>
                  ))}
                  <Btn label='Clear plan' color='#b8c5d8' onPress={() => setAiPlan([])} />
                </View>
              )}

              {aiRoutines.map(rt => (
                <View key={rt.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: '#b6afff' }]}>
                  <Text style={s.body}>{rt.title}</Text>
                  {(rt.steps || []).map((st, i) => (
                    <Text key={i} style={s.small}>{(i + 1) + '. ' + st}</Text>
                  ))}
                  <Text style={[s.small, { marginTop: 4 }]}>{rt.reason}</Text>
                  <View style={[s.row, { marginTop: 8 }]}>
                    <Btn solid color='#b6afff' label='Add routine' onPress={() => approveRoutine(rt)} />
                    <Btn color='#b8c5d8' label='Reject' onPress={() => rejectRoutine(rt)} />
                  </View>
                </View>
              ))}

              <View style={s.card}>
                <Text style={s.cardTitle}>Ask the assistant</Text>
                {!!aiErr && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{aiErr}</Text>}
                {aiBusy && <ActivityIndicator color='#78e2c3' style={{ marginBottom: 8 }} />}
                <TextInput style={[s.input, { minHeight: 100 }]} multiline placeholder='A brain dump to sort, a routine goal, or notes about your day...' placeholderTextColor='#8693a8' value={aiText} onChangeText={setAiText} />
                <View style={s.row}>
                  <Btn solid disabled={aiBusy || !aiText.trim()} label='Sort it' onPress={() => askAI('sort')} />
                  <Btn disabled={aiBusy || openCount === 0} label='Review my matrix' color='#b8c5d8' onPress={() => askAI('review')} />
                  <Btn disabled={aiBusy || openCount === 0} label='Plan my day' color='#ffd180' onPress={() => askAI('plan')} />
                  <Btn disabled={aiBusy || !aiText.trim()} label='Suggest a routine' color='#b6afff' onPress={() => askAI('routine')} />
                </View>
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
            <Text style={[s.small, { color: pq.color }]}>{'Added to ' + pq.action + ' - ' + placed.a}</Text>
            {!!placed.reason && <Text style={s.small}>{placed.reason}</Text>}
            <View style={s.row}>
              {Q.filter(x => x.id !== placed.q).map(x => (
                <Btn key={x.id} label={'Move: ' + x.action} color={x.color} onPress={() => adjustPlaced(x.id, placed.a)} />
              ))}
              <Btn label={'Make ' + otherArea(placed.a)} color='#b8c5d8' onPress={() => adjustPlaced(placed.q, otherArea(placed.a))} />
              <Btn label='Undo' color='#ff6b6b' onPress={undoPlaced} />
              <Btn solid label='Done' onPress={() => setPlaced(null)} />
            </View>
          </View>
        )}

        {showCapture && (
          <View style={s.capture}>
            <TextInput style={[s.input, { flex: 1, marginBottom: 0, marginRight: 8 }]} placeholder={capBusy ? 'Sorting...' : 'Quick capture (AI sorts it)'} placeholderTextColor='#8693a8' value={nText} onChangeText={setNText} onSubmitEditing={submitCapture} returnKeyType='done' editable={!capBusy} />
            {capBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid label='Capture' onPress={submitCapture} />}
          </View>
        )}

        <View style={s.nav}>
          {TABS.map(t => (
            <Pressable key={t} onPress={() => { setTab(t); setSel(null); }} style={[s.navItem, tab === t && s.navActive]}>
              <Text style={[s.navText, tab === t && { color: '#78e2c3' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </KeyboardAvoidingView>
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
  btn: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, marginRight: 8, marginBottom: 8, minHeight: 44, justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '700' },
  task: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginBottom: 10 },
  banner: { backgroundColor: '#172133', marginHorizontal: 12, marginTop: 6, borderRadius: 16, padding: 14 },
  body: { color: '#edf1f8', fontSize: 17, lineHeight: 24 },
  done: { textDecorationLine: 'line-through', color: '#7e8ca1' },
  muted: { color: '#a7b5c8', fontSize: 15, lineHeight: 22 },
  small: { color: '#95a5bc', fontSize: 13 },
  notice: { color: '#7e8ca1', fontSize: 12, textAlign: 'center', marginTop: 20 },
  capture: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, backgroundColor: '#0c1220' },
  nav: { flexDirection: 'row', padding: 10, backgroundColor: '#111a2b' },
  navItem: { flex: 1, paddingVertical: 18, borderRadius: 14 },
  navActive: { backgroundColor: '#243b39' },
  navText: { color: '#92a2b9', textAlign: 'center', fontSize: 15, fontWeight: '600' },
});
