import React, { useState } from 'react';
import { SafeAreaView, View, Text, TextInput, Pressable, ScrollView, StyleSheet, StatusBar } from 'react-native';

const TABS = ['Matrix', 'Routines', 'Inbox', 'AI'];
const Q = [
  { id: 'do', label: 'Urgent + Important', action: 'Do now', color: '#ff9797' },
  { id: 'schedule', label: 'Not urgent + Important', action: 'Schedule', color: '#78e2c3' },
  { id: 'limit', label: 'Urgent + Not important', action: 'Delegate / limit', color: '#ffd180' },
  { id: 'drop', label: 'Not urgent + Not important', action: 'Reconsider', color: '#b6afff' },
];
const qOf = id => Q.find(q => q.id === id);
let counter = 0;
const uid = () => 'id' + Date.now() + '_' + counter++;

const START = [
  { id: 'a1', title: 'Review work follow-ups', q: 'do', area: 'Work', done: false },
  { id: 'a2', title: 'Plan the week', q: 'schedule', area: 'Personal', done: false },
];
const ROUTINES = [
  {
    id: 'r1',
    title: 'Morning reset',
    steps: [
      { id: 's1', title: 'Review the matrix', done: false },
      { id: 's2', title: 'Pick one Do now task', done: false },
    ],
  },
];

function Btn({ label, onPress, color, solid }) {
  const c = color || '#78e2c3';
  return (
    <Pressable onPress={onPress} style={[s.btn, { borderColor: c }, solid && { backgroundColor: c }]}>
      <Text style={[s.btnText, { color: solid ? '#10241f' : c }]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [tab, setTab] = useState('Matrix');
  const [sel, setSel] = useState(null);
  const [tasks, setTasks] = useState(START);
  const [text, setText] = useState('');
  const [area, setArea] = useState('Personal');
  const [routines, setRoutines] = useState(ROUTINES);
  const [rText, setRText] = useState('');
  const [drafts, setDrafts] = useState({});
  const [notes, setNotes] = useState([]);
  const [nText, setNText] = useState('');

  const add = qid => {
    const title = text.trim();
    if (!title) return;
    setTasks(c => [...c, { id: uid(), title, q: qid, area, done: false }]);
    setText('');
  };
  const toggle = id => setTasks(c => c.map(t => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = id => setTasks(c => c.filter(t => t.id !== id));
  const move = (id, qid) => setTasks(c => c.map(t => (t.id === id ? { ...t, q: qid } : t)));

  const addNote = () => {
    const v = nText.trim();
    if (!v) return;
    setNotes(c => [{ id: uid(), text: v }, ...c]);
    setNText('');
  };
  const sortNote = (note, qid) => {
    setTasks(c => [...c, { id: uid(), title: note.text, q: qid, area: 'Personal', done: false }]);
    setNotes(c => c.filter(x => x.id !== note.id));
  };

  const addRoutine = () => {
    const v = rText.trim();
    if (!v) return;
    setRoutines(c => [...c, { id: uid(), title: v, steps: [] }]);
    setRText('');
  };
  const addStep = rid => {
    const v = (drafts[rid] || '').trim();
    if (!v) return;
    setRoutines(c => c.map(r => (r.id === rid ? { ...r, steps: [...r.steps, { id: uid(), title: v, done: false }] } : r)));
    setDrafts(c => ({ ...c, [rid]: '' }));
  };
  const toggleStep = (rid, sid) =>
    setRoutines(c => c.map(r => (r.id === rid ? { ...r, steps: r.steps.map(x => (x.id === sid ? { ...x, done: !x.done } : x)) } : r)));
  const resetRoutine = rid =>
    setRoutines(c => c.map(r => (r.id === rid ? { ...r, steps: r.steps.map(x => ({ ...x, done: false })) } : r)));

  const quad = sel ? qOf(sel) : null;
  const inQuad = qid => tasks.filter(t => t.q === qid);
  const openCount = tasks.filter(t => !t.done).length;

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
      <Pressable onPress={() => setSel(null)}>
        <Text style={s.back}>{'< Back to matrix'}</Text>
      </Pressable>
      <Text style={[s.qTitle, { color: quad.color }]}>{quad.action}</Text>
      <Text style={s.muted}>{quad.label}</Text>
      <View style={s.card}>
        <TextInput style={s.input} placeholder={'Add to ' + quad.action} placeholderTextColor='#8693a8' value={text} onChangeText={setText} onSubmitEditing={() => add(quad.id)} />
        <View style={s.row}>
          {['Personal', 'Work'].map(a => (
            <Btn key={a} label={a} color='#b8c5d8' solid={area === a} onPress={() => setArea(a)} />
          ))}
          <Btn label='Add' solid color={quad.color} onPress={() => add(quad.id)} />
        </View>
      </View>
      {inQuad(quad.id).length === 0 && <Text style={s.muted}>Nothing here yet.</Text>}
      {inQuad(quad.id).map(t => (
        <View key={t.id} style={s.task}>
          <Pressable onPress={() => toggle(t.id)}>
            <Text style={[s.body, t.done && s.done]}>{(t.done ? '[x] ' : '[ ] ') + t.title}</Text>
            <Text style={s.small}>{t.area}</Text>
          </Pressable>
          <View style={s.row}>
            <Text style={s.small}>Move to: </Text>
            {Q.filter(x => x.id !== t.q).map(x => (
              <Btn key={x.id} label={x.action} color={x.color} onPress={() => move(t.id, x.id)} />
            ))}
            <Btn label='Delete' color='#ff6b6b' onPress={() => remove(t.id)} />
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={s.app}>
      <StatusBar barStyle='light-content' />
      <View style={s.header}>
        <Text style={s.brand}>LIFE / IN ORDER</Text>
        <Text style={s.title}>{tab}</Text>
        {tab === 'Matrix' && <Text style={s.muted}>{openCount + ' open tasks. Tap a box to open it.'}</Text>}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s.inner} keyboardShouldPersistTaps='handled'>
        {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

        {tab === 'Routines' && (
          <View>
            <View style={s.card}>
              <TextInput style={s.input} placeholder='Name a new routine' placeholderTextColor='#8693a8' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
              <Btn solid label='Create routine' onPress={addRoutine} />
            </View>
            {routines.map(r => (
              <View key={r.id} style={s.card}>
                <Text style={s.cardTitle}>{r.title}</Text>
                {r.steps.map(x => (
                  <Pressable key={x.id} onPress={() => toggleStep(r.id, x.id)} style={{ paddingVertical: 8 }}>
                    <Text style={[s.body, x.done && s.done]}>{(x.done ? '[x] ' : '[ ] ') + x.title}</Text>
                  </Pressable>
                ))}
                <TextInput style={[s.input, { marginTop: 10 }]} placeholder='Add a step' placeholderTextColor='#8693a8' value={drafts[r.id] || ''} onChangeText={v => setDrafts(c => ({ ...c, [r.id]: v }))} onSubmitEditing={() => addStep(r.id)} />
                <View style={s.row}>
                  <Btn label='Add step' onPress={() => addStep(r.id)} />
                  <Btn label='Reset' color='#b8c5d8' onPress={() => resetRoutine(r.id)} />
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'Inbox' && (
          <View>
            <Text style={s.muted}>Capture now, then sort each note into a box.</Text>
            <View style={s.card}>
              <TextInput style={[s.input, { minHeight: 90 }]} multiline placeholder='An idea, reminder, or brain dump...' placeholderTextColor='#8693a8' value={nText} onChangeText={setNText} />
              <Btn solid label='Capture' onPress={addNote} />
            </View>
            {notes.map(note => (
              <View key={note.id} style={s.card}>
                <Text style={s.body}>{note.text}</Text>
                <View style={s.row}>
                  <Text style={s.small}>Sort into: </Text>
                  {Q.map(x => (
                    <Btn key={x.id} label={x.action} color={x.color} onPress={() => sortNote(note, x.id)} />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'AI' && (
          <View style={s.card}>
            <Text style={s.cardTitle}>Assistant: not connected yet</Text>
            <Text style={s.muted}>Planned: suggest which box a task belongs in and explain why, turn a brain dump into tasks, and help rebuild a plan when the week goes sideways. You will approve every change.</Text>
          </View>
        )}

        <Text style={s.notice}>Prototype: data resets when the app closes. Saving comes next.</Text>
      </ScrollView>
      <View style={s.nav}>
        {TABS.map(t => (
          <Pressable key={t} onPress={() => { setTab(t); setSel(null); }} style={[s.navItem, tab === t && s.navActive]}>
            <Text style={[s.navText, tab === t && { color: '#78e2c3' }]}>{t}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#0c1220' },
  header: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12 },
  brand: { color: '#78e2c3', fontSize: 11, fontWeight: '800', letterSpacing: 3, marginBottom: 10 },
  title: { color: '#f5f7fb', fontSize: 32, fontWeight: '800', marginBottom: 6 },
  inner: { paddingHorizontal: 20, paddingBottom: 28, width: '100%', maxWidth: 700, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48%', minHeight: 190, backgroundColor: '#172133', borderRadius: 16, borderTopWidth: 5, padding: 12, marginBottom: 14 },
  tileAction: { fontSize: 18, fontWeight: '800' },
  tileLabel: { color: '#b8c5d8', fontSize: 11, marginTop: 3 },
  tileCount: { color: '#f5f7fb', fontSize: 30, fontWeight: '800', marginVertical: 8 },
  tileTask: { color: '#d8e2f1', fontSize: 12, lineHeight: 18 },
  back: { color: '#78e2c3', fontWeight: '700', marginBottom: 14 },
  qTitle: { fontSize: 28, fontWeight: '800' },
  card: { backgroundColor: '#172133', borderRadius: 18, padding: 16, marginVertical: 12 },
  cardTitle: { color: '#f5f7fb', fontSize: 19, fontWeight: '700', marginBottom: 8 },
  input: { backgroundColor: '#0c1423', color: '#f5f7fb', padding: 14, borderRadius: 12, fontSize: 16, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 6 },
  btn: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8, marginBottom: 8 },
  btnText: { fontSize: 12, fontWeight: '700' },
  task: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginBottom: 10 },
  body: { color: '#edf1f8', fontSize: 16, lineHeight: 23 },
  done: { textDecorationLine: 'line-through', color: '#7e8ca1' },
  muted: { color: '#a7b5c8', fontSize: 14, lineHeight: 21 },
  small: { color: '#95a5bc', fontSize: 12 },
  notice: { color: '#7e8ca1', fontSize: 12, textAlign: 'center', marginTop: 20 },
  nav: { flexDirection: 'row', padding: 10, backgroundColor: '#111a2b' },
  navItem: { flex: 1, paddingVertical: 14, borderRadius: 12 },
  navActive: { backgroundColor: '#243b39' },
  navText: { color: '#92a2b9', textAlign: 'center', fontSize: 13, fontWeight: '600' },
});
