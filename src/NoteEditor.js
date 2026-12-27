import React, { useState, useEffect, useRef } from 'react';
import EdgeBack from './EdgeBack';
import { View, Text, TextInput, Pressable, Alert, AppState, Keyboard, KeyboardAvoidingView, Platform, SafeAreaView, Share, ScrollView, ActivityIndicator } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { Btn } from './ui';
import MenuList, { DotsBtn } from './MenuList';
import DrawEditor, { DrawingView, parseDrawing, parseInk, withInk, InkLayer } from './Draw';
import { continueList, applyList, checkAt, toggleCheck } from './listTools';
import { splitNote, joinNote, pickedLines, fullDate, stripMark } from './noteTools';
import { buzzPick } from './haptics';
import { Q, qOf, niceDate } from './util';
import { track } from './track';

const ln = { stroke: 'currentColor', strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const ICONS = {
  check: <><Circle cx='6' cy='7' r='3' {...ln} /><Circle cx='6' cy='17' r='3' {...ln} /><Path d='M13 7h8M13 17h8' {...ln} /></>,
  bullet: <><Circle cx='5' cy='6' r='1' {...ln} /><Circle cx='5' cy='12' r='1' {...ln} /><Circle cx='5' cy='18' r='1' {...ln} /><Path d='M11 6h10M11 12h10M11 18h10' {...ln} /></>,
  num: <Path d='M4 5l2-1v6M4 15c0-2 3-2 3 0 0 2-3 3-3 5h3M12 7h9M12 17h9' {...ln} />,
  draw: <Path d='M4 20l1-4L16 5l3 3L8 19zM13 8l3 3' {...ln} />,
  task: <Path d='M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' {...ln} />,
};

// A note on its own full screen. The first line is the title. It saves by itself while you type.
// note: { id, text, folder, drawing, at }
export default function NoteEditor({ supabase, note, folders, pinned, onPin, onSaved, onErased, onDelete, onClose, onMakeTask, noteAi, winW }) {
  const start = splitNote(note.text);
  const [title, setTitle] = useState(start.title);
  const [body, setBody] = useState(start.body);
  const [folder, setFolder] = useState(note.folder);
  const [drawing, setDrawing] = useState(note.drawing);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState(null); // 'more' or 'folder'
  const [drawOpen, setDrawOpen] = useState(false); // the older sketch screen, for sketches made before
  const [inking, setInking] = useState(false); // drawing right on the note
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [scrollTop, setScrollTop] = useState(0);
  const hasInk = React.useMemo(() => !!parseInk(drawing), [drawing]);
  const [aiTasks, setAiTasks] = useState(null); // { busy, err, list, added }
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskMsg, setTaskMsg] = useState('');
  const [warn, setWarn] = useState('');
  const [forceSel, setForceSel] = useState(null);

  const titleRef = useRef(null);
  const bodyRef = useRef(null);
  const sel = useRef({ start: 0, end: 0 });
  const where = useRef(start.body ? 'body' : 'title');
  const doc = useRef(null);
  doc.current = { text: joinNote(title, body), folder: folder || null, drawing: drawing || null };
  const idRef = useRef(note.id);
  const saved = useRef(JSON.stringify(note.id ? doc.current : { text: '', folder: note.folder || null, drawing: null }));
  const queue = useRef(Promise.resolve(true));
  const timer = useRef(null);
  const tapTimer = useRef(null);
  const quiet = useRef(0);
  const enterAt = useRef(null);
  // The latest note text, even before React draws it again.
  const cur = useRef(start.body || '');
  // A list line just added on Return, in case the keyboard puts its own text back.
  const added = useRef(null);
  const focusAt = useRef(0);
  const closing = useRef(false);
  const gone = useRef(false);
  // The last saved copy, told to the notes list when you leave. Telling it on every save redrew the
  // whole app while you typed, which made typing stutter.
  const last = useRef(null);
  const untold = useRef(false);
  const tell = () => {
    if (untold.current && last.current) cb.current.onSaved(last.current);
    untold.current = false;
  };
  const scrollY = useRef(0);
  const cb = useRef({});
  cb.current = { onSaved, onErased, onDelete, onClose };

  // Saves what is on the screen, if it changed. Returns false when it could not be saved.
  const saveNow = async () => {
    const d = doc.current;
    const key = JSON.stringify(d);
    if (key === saved.current || (!d.text.trim() && !d.drawing)) return true;
    const row = { body: d.text, drawing: d.drawing, folder_id: d.folder };
    let r;
    try {
      r = idRef.current
        ? await supabase.from('life_notes').update({ ...row, updated_at: new Date().toISOString() }).eq('id', idRef.current).select().single()
        : await supabase.from('life_notes').insert(row).select().single();
      if (!idRef.current && r && !r.error) track('note_add');
    } catch (e) {
      r = { error: { message: String((e && e.message) || e) } };
    }
    if (r.error || !r.data) {
      setWarn('Not saved yet. Trying again soon.');
      clearTimeout(timer.current);
      if (!gone.current) timer.current = setTimeout(save, 5000);
      return false;
    }
    const isNew = !idRef.current;
    idRef.current = r.data.id;
    saved.current = key;
    setWarn('');
    last.current = r.data;
    untold.current = true;
    // A new note goes in the list right away, so it is there even if the app closes.
    if (isNew || gone.current) tell();
    return true;
  };
  const save = () => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(saveNow, saveNow);
    return queue.current;
  };
  const sig = JSON.stringify(doc.current);
  useEffect(() => {
    if (sig === saved.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  }, [sig]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active') save();
    });
    const f = note.id ? null : setTimeout(() => titleRef.current && titleRef.current.focus(), 350);
    return () => {
      gone.current = true;
      sub.remove();
      clearTimeout(f);
      clearTimeout(timer.current);
      clearTimeout(tapTimer.current);
    };
  }, []);

  const leave = () => {
    gone.current = true;
    clearTimeout(timer.current);
    tell();
    cb.current.onClose();
  };
  // Waits a moment after telling the list, so deleting uses the newest words for Undo.
  const after = fn => {
    tell();
    setTimeout(fn, 60);
  };
  const close = async () => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    // Already saved (it saves while you type): close right away instead of waiting on the internet.
    const ok = JSON.stringify(doc.current) === saved.current ? true : await save();
    closing.current = false;
    if (!ok) {
      Alert.alert('This note is not saved', 'The app could not reach your account. Stay here and it keeps trying.', [
        { text: 'Stay here', style: 'cancel' },
        { text: 'Leave without saving', style: 'destructive', onPress: leave },
      ]);
      return;
    }
    const d = doc.current;
    // Everything was erased, so the note goes too. Undo brings back the last saved words.
    if (idRef.current && !d.text.trim() && !d.drawing) {
      const id = idRef.current;
      return after(() => { cb.current.onErased(id); leave(); });
    }
    leave();
  };
  const trash = async () => {
    setMenu(null);
    Keyboard.dismiss();
    await save();
    const id = idRef.current;
    after(() => { if (id) cb.current.onDelete(id); leave(); });
  };

  const hush = ms => {
    quiet.current = Date.now() + (ms || 300);
    clearTimeout(tapTimer.current);
  };
  const cursorTo = (a, b) => {
    hush();
    sel.current = { start: a, end: b };
    setForceSel({ start: a, end: b });
    setTimeout(() => setForceSel(null), 80);
  };
  const toBody = () => {
    hush(600);
    if (bodyRef.current) bodyRef.current.focus();
  };

  // Return in the title goes on to the note. Pasted lines go there too.
  const changeTitle = v => {
    const i = v.indexOf('\n');
    if (i < 0) return setTitle(v);
    const rest = v.slice(i + 1);
    setTitle(v.slice(0, i));
    if (rest) setBody(b => (cur.current = b ? rest + '\n' + b : rest));
    return toBody();
  };
  const changeBody = v => {
    hush();
    const a = added.current;
    // The iPhone keyboard can send its own text again right after Return,
    // which would wipe out the new circle, bullet or number. Put it back.
    if (a && Date.now() < a.until && v === a.from) {
      cur.current = a.text;
      setBody(a.text);
      cursorTo(a.pos, a.pos);
      return;
    }
    added.current = null;
    const at = enterAt.current;
    enterAt.current = null;
    const c = continueList(cur.current, v, at) || (body !== cur.current ? continueList(body, v, at) : null);
    const text = c ? c.text : v;
    cur.current = text;
    setBody(text);
    if (c) {
      added.current = { from: v, text: c.text, pos: c.pos, until: Date.now() + 1500 };
      cursorTo(c.pos, c.pos);
    }
  };
  // Deleting back past the start of the note joins its first line to the title.
  const bodyKey = e => {
    enterAt.current = e.nativeEvent.key === 'Enter' ? sel.current.start : null;
    if (e.nativeEvent.key !== 'Backspace' || sel.current.start !== 0 || sel.current.end !== 0) return;
    const p = splitNote(body);
    setTitle(title + p.title);
    cur.current = p.body;
    setBody(p.body);
    if (titleRef.current) titleRef.current.focus();
  };
  // Tapping the circle of a checklist line checks it off.
  const selChange = e => {
    const s = e.nativeEvent.selection;
    sel.current = s;
    clearTimeout(tapTimer.current);
    if (s.start !== s.end || Date.now() < quiet.current || !checkAt(body, s.start)) return;
    tapTimer.current = setTimeout(() => {
      const r = toggleCheck(body, s.start);
      if (!r) return;
      buzzPick();
      cur.current = r.text;
      setBody(r.text);
      // When this tap is what opened the keyboard, put it away again.
      if (Date.now() - focusAt.current < 500) Keyboard.dismiss();
      else cursorTo(r.pos, r.pos);
    }, 100);
  };
  const list = kind => {
    buzzPick();
    const at = where.current === 'body' ? sel.current : { start: body.length, end: body.length };
    const r = applyList(body, at, kind);
    cur.current = r.text;
    setBody(r.text);
    if (where.current !== 'body' || !typing) toBody();
    cursorTo(r.start, r.end);
  };

  const picked = () => {
    const p = where.current === 'body' ? pickedLines(body, sel.current) : [];
    return p.length ? p : [stripMark(title)].filter(Boolean);
  };
  const makeTasks = q => {
    const p = picked();
    if (!p.length) return;
    p.forEach(t => onMakeTask(t, q.id));
    buzzPick();
    setTaskMsg((p.length === 1 ? 'Added to ' : 'Added ' + p.length + ' tasks to ') + q.action);
    setTimeout(() => {
      if (!gone.current) setTaskMsg('');
    }, 2000);
  };

  // Meeting notes to tasks: the AI reads the whole note and suggests tasks with their due dates.
  const aiFromNote = async () => {
    const text = joinNote(title, body).trim();
    if (!text) return setAiTasks({ err: 'Write something in the note first.' });
    Keyboard.dismiss();
    setAiTasks({ busy: true });
    const r = await noteAi.suggest(text);
    if (gone.current) return undefined;
    if (r.err) return setAiTasks({ err: r.err });
    return setAiTasks({ list: r.list.map(x => ({ ...x, keep: true })) });
  };
  const addAiTasks = async () => {
    const keep = aiTasks.list.filter(x => x.keep);
    setAiTasks(c => ({ ...c, busy: true, err: '' }));
    const r = await noteAi.add(keep);
    if (gone.current) return;
    if (r.err) setAiTasks(c => ({ ...c, busy: false, err: r.err }));
    else {
      buzzPick();
      setAiTasks(c => ({ ...c, busy: false, added: { ids: r.ids, n: keep.length } }));
    }
  };
  const undoAiTasks = async () => {
    const a = aiTasks && aiTasks.added;
    if (!a) return;
    await noteAi.undo(a.ids);
    if (!gone.current) setAiTasks(c => ({ ...c, added: null }));
  };

  const folderName = (folders.find(f => f.id === folder) || { name: 'Not filed' }).name;
  const d = drawing ? parseDrawing(drawing) : null;
  const sketchW = d ? Math.min(winW - 40, Math.round((240 * d.w) / d.h)) : 0;
  const tool = (key, label, onPress, on) => (
    <Pressable key={key} onPress={onPress} accessibilityRole='button' accessibilityLabel={label} style={{ flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={22} height={22} viewBox='0 0 24 24' color={on ? '#78e2c3' : '#d2d6dc'}>{ICONS[key]}</Svg>
      <Text style={{ color: on ? '#78e2c3' : '#b4bac3', fontSize: 11, marginTop: 2 }}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#26282c' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 50 }}>
          <Pressable onPress={close} accessibilityRole='button' accessibilityLabel='Back to notes' style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Text style={{ color: '#78e2c3', fontSize: 17, fontWeight: '600' }}>{'‹ Notes'}</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <DotsBtn open={!!menu} label='More for this note' onPress={() => { Keyboard.dismiss(); setMenu(menu ? null : 'more'); }} />
          {typing && (
            <Pressable onPress={() => { Keyboard.dismiss(); save(); }} accessibilityRole='button' style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: '#78e2c3', fontSize: 17, fontWeight: '700' }}>Done</Text>
            </Pressable>
          )}
        </View>

        <View onLayout={e => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })} style={{ flex: 1, paddingHorizontal: 20, width: '100%', maxWidth: 740, alignSelf: 'center' }}>
          <Text style={{ color: warn ? '#ff9797' : '#b4bac3', fontSize: 12, textAlign: 'center', marginBottom: 6 }}>{warn || fullDate(note.at)}</Text>
          <TextInput
            ref={titleRef}
            keyboardAppearance='dark'
            value={title}
            onChangeText={changeTitle}
            onFocus={() => { where.current = 'title'; setTyping(true); }}
            onBlur={() => setTyping(false)}
            onSubmitEditing={toBody}
            submitBehavior='submit'
            multiline
            scrollEnabled={false}
            placeholder='Title'
            placeholderTextColor='#b2b8c1'
            accessibilityLabel='Title'
            style={[{ color: '#f5f7fb', fontSize: 26, fontWeight: '800', padding: 0, paddingTop: 0, marginBottom: 8 }, WEB]}
          />
          <TextInput
            ref={bodyRef}
            keyboardAppearance='dark'
            value={body}
            onChangeText={changeBody}
            onKeyPress={bodyKey}
            selection={forceSel || undefined}
            onSelectionChange={selChange}
            onScroll={e => {
              // Redraw only when there is drawing on the note to keep in step. Redrawing on every
              // scroll made scrolling a long note jerky.
              scrollY.current = Math.max(0, e.nativeEvent.contentOffset.y);
              if (inking || hasInk) setScrollTop(scrollY.current);
            }}
            scrollEventThrottle={16}
            editable={!inking}
            onFocus={() => { where.current = 'body'; focusAt.current = Date.now(); setTyping(true); }}
            onBlur={() => setTyping(false)}
            multiline
            placeholder='Start writing'
            placeholderTextColor='#b2b8c1'
            accessibilityLabel='Note'
            style={[{ flex: 1, color: '#edf1f8', fontSize: 17, lineHeight: 25, padding: 0, paddingTop: 0, textAlignVertical: 'top' }, WEB]}
          />
          {!!d && !typing && (
            <Pressable onPress={() => setDrawOpen(true)} accessibilityRole='button' accessibilityLabel='Edit the sketch' style={{ alignItems: 'center', paddingVertical: 10 }}>
              <DrawingView drawing={drawing} width={sketchW} />
            </Pressable>
          )}
          <InkLayer drawing={drawing} onChange={ink => setDrawing(cur => withInk(cur, ink))} active={inking} onDone={() => setInking(false)} width={area.w} height={area.h} scrollTop={scrollTop} />
        </View>

        {taskOpen && (
          <View style={{ paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#42464d' }}>
            <Text numberOfLines={1} style={{ color: taskMsg ? '#78e2c3' : '#d2d6dc', fontSize: 14, marginBottom: 8 }}>{taskMsg || 'Make this line, or the words you selected, a task:'}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {Q.map(q => <Btn key={q.id} keep label={q.action} color={q.color} onPress={() => makeTasks(q)} />)}
            </View>
          </View>
        )}
        <View style={{ flexDirection: 'row', paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#42464d', backgroundColor: '#26282c' }}>
          {tool('check', 'Checklist', () => list('check'))}
          {tool('bullet', 'Bullets', () => list('bullet'))}
          {tool('num', 'Numbers', () => list('num'))}
          {tool('draw', 'Draw', () => { Keyboard.dismiss(); setTaskOpen(false); setScrollTop(scrollY.current); setInking(v => !v); }, inking)}
          {tool('task', 'Make task', () => setTaskOpen(v => !v), taskOpen)}
        </View>

        {!!menu && (
          <Pressable accessibilityLabel='Close the menu' onPress={() => setMenu(null)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
            <View style={{ position: 'absolute', top: 48, right: 12, width: 260, borderRadius: 14, borderWidth: 1, borderColor: '#585d66', backgroundColor: '#2c2e33' }}>
              <MenuList items={menu === 'folder'
                ? [{ id: null, name: 'Not filed' }].concat(folders).map(f => ({ label: (f.id === (folder || null) ? '✓ ' : '') + f.name, onPress: () => { setFolder(f.id); setMenu(null); } }))
                : [
                  { label: pinned(idRef.current) ? 'Unpin' : 'Pin to the top', onPress: async () => { setMenu(null); await save(); if (idRef.current) onPin(idRef.current); } },
                  { label: 'Folder: ' + folderName, onPress: () => setMenu('folder') },
                  { label: 'Share', onPress: () => { setMenu(null); if (doc.current.text.trim()) Share.share({ message: doc.current.text }).catch(() => {}); } },
                  !!noteAi && { label: 'Make tasks from note', onPress: () => { setMenu(null); aiFromNote(); } },
                  !!parseInk(drawing) && { label: 'Clear the drawing', onPress: () => { setMenu(null); setDrawing(cur => withInk(cur, null)); } },
                  !!d && { label: 'Remove the sketch', onPress: () => { setMenu(null); setDrawing(cur => withInk(null, parseInk(cur))); } },
                  { label: 'Delete', danger: true, onPress: trash },
                ]} />
            </View>
          </Pressable>
        )}
      </KeyboardAvoidingView>
      {!!aiTasks && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#2c2e33', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, paddingBottom: 30, maxHeight: '80%' }}>
            <Text style={{ color: '#f5f7fb', fontSize: 20, fontWeight: '800', marginBottom: 8 }}>Tasks from this note</Text>
            {aiTasks.busy && (
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
                <ActivityIndicator color='#78e2c3' />
                <Text style={{ color: '#d2d6dc', fontSize: 15, marginLeft: 10 }}>The AI is reading your note...</Text>
              </View>
            )}
            {!!aiTasks.err && <Text style={{ color: '#ff9797', fontSize: 15, marginBottom: 10 }}>{aiTasks.err}</Text>}
            {!!aiTasks.added && <Text style={{ color: '#78e2c3', fontSize: 15, marginBottom: 10 }}>{'Added ' + aiTasks.added.n + (aiTasks.added.n === 1 ? ' task.' : ' tasks.')}</Text>}
            {!!aiTasks.list && !aiTasks.added && (
              <ScrollView style={{ marginBottom: 10 }}>
                {aiTasks.list.map((t, i) => {
                  const q = qOf(t.quadrant);
                  return (
                    <Pressable key={i} onPress={() => setAiTasks(c => ({ ...c, list: c.list.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)) }))} accessibilityRole='checkbox' accessibilityState={{ checked: t.keep }} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: 1, borderBottomColor: '#3c4047' }}>
                      <Text style={{ color: t.keep ? '#78e2c3' : '#8d939c', fontSize: 22, width: 34 }}>{t.keep ? '\u2611' : '\u2610'}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#edf1f8', fontSize: 16 }}>{t.title}</Text>
                        <Text style={{ color: q.color, fontSize: 13 }}>{q.action + (t.due_date ? ' \u00b7 due ' + niceDate(t.due_date) : '')}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {!!aiTasks.list && !aiTasks.added && <Btn solid label={'Add ' + aiTasks.list.filter(x => x.keep).length + ' tasks'} disabled={!aiTasks.list.some(x => x.keep)} onPress={addAiTasks} />}
              {!!aiTasks.err && <Btn solid label='Try again' onPress={aiFromNote} />}
              {!!aiTasks.added && <Btn label='Undo' color='#ffd180' onPress={undoAiTasks} />}
              <Btn label={aiTasks.added ? 'Done' : 'Cancel'} color='#d2d6dc' onPress={() => setAiTasks(null)} />
            </View>
          </View>
        </View>
      )}
      <DrawEditor visible={drawOpen} initial={drawing} onSave={v => { setDrawOpen(false); setDrawing(cur => (v ? JSON.stringify({ ...JSON.parse(v), ...(parseInk(cur) ? { ink: parseInk(cur) } : {}) }) : withInk(null, parseInk(cur)))); }} onCancel={() => setDrawOpen(false)} />
      <EdgeBack onBack={close} enabled={!inking} />
    </SafeAreaView>
  );
}

// Browsers draw a box around text fields. Phones do not.
const WEB = Platform.OS === 'web' ? { outlineStyle: 'none' } : null;
