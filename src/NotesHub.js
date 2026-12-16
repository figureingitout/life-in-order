import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, ScrollView, Alert, useWindowDimensions, PanResponder, Keyboard } from 'react-native';
import { Input } from './ui';
import DrawEditor, { DrawingView } from './Draw';
import DragGrip from './DragGrip';
import { continueList, applyList } from './listTools';

const MINT = '#78e2c3';
const CARD = '#252e40';
const FIELD = '#1b2230';
const LINE = '#3a4659';
const TXT = '#f2f6ff';
const MUT = '#9fb0c8';
const DARK = '#10241f';
const EDGES = ['#78e2c3', '#ffd180', '#7ab8ff', '#ff9797', '#c3a6ff', '#ffb870'];
const NOFILE = '#6b7a93';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const lines = b => String(b || '').split('\n').map(x => x.trim()).filter(Boolean);
const stripMark = l => l.replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/, '').trim();
const dragTextOf = (text, r) => {
  if (!text || !r) return '';
  const a = Math.min(r.start, r.end);
  const b = Math.max(r.start, r.end);
  let raw;
  if (b > a) raw = text.slice(a, b);
  else {
    const from = a === 0 ? 0 : text.lastIndexOf('\n', a - 1) + 1;
    const nl = text.indexOf('\n', a);
    raw = text.slice(from, nl < 0 ? text.length : nl);
  }
  return raw.split('\n').map(stripMark).filter(Boolean).join('\n');
};
const stampOf = p => new Date(p.updated_at || p.created_at);
const textOf = p => (p.drawing && p.body === 'Drawing' ? '' : p.body || '');
const dayKey = d => d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
const timeText = d => {
  const h = d.getHours();
  const m = d.getMinutes();
  return (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' + m : m) + (h < 12 ? ' am' : ' pm');
};
const dayLabel = d => {
  const now = new Date();
  const k = dayKey(d);
  if (k === dayKey(now)) return 'Today';
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (k === dayKey(y)) return 'Yesterday';
  return DAYS[d.getDay()] + ', ' + MONS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() + (d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : '');
};

export default function NotesHub({ onDeleted, supabase, notes, reload, winW, onEditing, newTick, onDragStart, onDragMove, onDragEnd }) {
  const { height: winH } = useWindowDimensions();
  const [folders, setFolders] = useState([]);
  const [sel, setSel] = useState('all');
  const [open, setOpen] = useState(null);
  const [addF, setAddF] = useState(null);
  const [editF, setEditF] = useState(null);
  const [pickF, setPickF] = useState(false);
  const [drawOpen, setDrawOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [selRange, setSelRange] = useState({ start: 0, end: 0 });
  const [forceSel, setForceSel] = useState(null);
  const [chip, setChip] = useState('');
  const [lifted, setLifted] = useState(false);
  const timer = useRef(null);
  const saving = useRef(false);
  const openRef = useRef(null);
  openRef.current = open;
  const chipRef = useRef('');
  chipRef.current = chip;
  const liftText = useRef('');
  const lift = useRef({ on: false, timer: null });
  const dragStartRef = useRef(null);
  const dragMoveRef = useRef(null);
  const dragEndRef = useRef(null);
  dragStartRef.current = onDragStart;
  dragMoveRef.current = onDragMove;
  dragEndRef.current = onDragEnd;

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
          if (dragStartRef.current) dragStartRef.current(liftText.current);
        }, 450);
      },
      onPanResponderMove: (_e, g) => {
        if (lift.current.on) {
          if (dragMoveRef.current) dragMoveRef.current(g.moveX, g.moveY);
        } else if (Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12) {
          clearTimeout(lift.current.timer);
        }
      },
      onPanResponderRelease: (_e, g) => {
        clearTimeout(lift.current.timer);
        if (!lift.current.on) return;
        lift.current.on = false;
        setLifted(false);
        if (dragEndRef.current) dragEndRef.current(g.moveX, g.moveY, liftText.current);
      },
      onPanResponderTerminate: () => {
        clearTimeout(lift.current.timer);
        if (!lift.current.on) return;
        lift.current.on = false;
        setLifted(false);
        if (dragEndRef.current) dragEndRef.current(-1, -1, '');
      },
    })
  ).current;

  useEffect(() => {
    if (lift.current.on) return;
    setChip(open ? dragTextOf(open.text, selRange) : '');
  }, [open ? open.text : null, selRange]);

  const loadFolders = async () => {
    const r = await supabase.from('life_note_folders').select('*').order('created_at');
    if (r.error) setMsg(r.error.message);
    else setFolders(r.data || []);
  };

  useEffect(() => {
    loadFolders();
    return () => clearTimeout(timer.current);
  }, []);

  useEffect(() => () => {
    if (onEditing) onEditing(false);
  }, []);

  const isOpen = !!open;
  useEffect(() => {
    if (onEditing) onEditing(isOpen);
  }, [isOpen]);

  const folderName = id => (folders.find(f => f.id === id) || { name: 'Not filed' }).name;
  const edgeOf = id => {
    const i = folders.findIndex(f => f.id === id);
    return i < 0 ? NOFILE : EDGES[i % EDGES.length];
  };

  const persist = async (o, final) => {
    const body = o.text;
    const has = !!body.trim() || !!o.drawing;
    if (!o.id) {
      if (!has) return null;
      const r = await supabase.from('life_notes').insert({ body, drawing: o.drawing || null, folder_id: o.folder || null }).select().single();
      if (r.error) {
        setMsg(r.error.message);
        return null;
      }
      return r.data.id;
    }
    if (!has) {
      if (final) {
        const d = await supabase.from('life_notes').delete().eq('id', o.id);
        if (d.error) setMsg(d.error.message);
        return null;
      }
      return o.id;
    }
    const r = await supabase.from('life_notes').update({ body, drawing: o.drawing || null, folder_id: o.folder || null, updated_at: new Date().toISOString() }).eq('id', o.id);
    if (r.error) setMsg(r.error.message);
    return o.id;
  };

  const flush = async () => {
    if (saving.current) {
      timer.current = setTimeout(flush, 400);
      return;
    }
    const o = openRef.current;
    if (!o) return;
    saving.current = true;
    const id = await persist(o, false);
    saving.current = false;
    if (id && !o.id) {
      if (openRef.current) openRef.current = { ...openRef.current, id };
      setOpen(c => (c ? { ...c, id } : c));
    }
    const n = openRef.current;
    if (n && (n.text !== o.text || n.drawing !== o.drawing || n.folder !== o.folder)) timer.current = setTimeout(flush, 400);
  };

  const placeCursor = (a, b) => {
    setForceSel({ start: a, end: b });
    setTimeout(() => setForceSel(null), 80);
  };

  const edit = v => {
    const prev = openRef.current ? openRef.current.text : '';
    const c = continueList(prev, v);
    const nv = c ? c.text : v;
    setOpen(cur => ({ ...cur, text: nv }));
    if (c) {
      setSelRange({ start: c.pos, end: c.pos });
      placeCursor(c.pos, c.pos);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };

  const listTap = kind => {
    const o = openRef.current;
    if (!o) return;
    const r = applyList(o.text, selRange, kind);
    setOpen(cur => ({ ...cur, text: r.text }));
    setSelRange({ start: r.start, end: r.end });
    placeCursor(r.start, r.end);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 800);
  };

  const waitSaved = async () => {
    clearTimeout(timer.current);
    while (saving.current) await new Promise(r => setTimeout(r, 100));
  };

  const close = async () => {
    await waitSaved();
    const o = openRef.current;
    if (o) await persist(o, true);
    setOpen(null);
    setPickF(false);
    setDrawOpen(false);
    setSelRange({ start: 0, end: 0 });
    await reload();
  };

  const removeNote = () => {
    const o = openRef.current;
    if (!o || !o.id) {
      setOpen(null);
      return;
    }
    Alert.alert('Delete this note?', 'You can tap Undo right after, or shake the phone, to bring it back.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await waitSaved();
          const cur = openRef.current;
          if (cur && cur.id) {
            const d = await supabase.from('life_notes').delete().eq('id', cur.id).select();
            if (d.error) setMsg(d.error.message);
            else if (onDeleted && d.data && d.data[0]) onDeleted(d.data[0]);
          }
          setOpen(null);
          setPickF(false);
          await reload();
        },
      },
    ]);
  };

  const openNote = p => setOpen({ id: p.id, text: textOf(p), folder: p.folder_id || null, drawing: p.drawing || null });
  const newNote = () => setOpen({ id: null, text: '', folder: sel !== 'all' && sel !== 'none' ? sel : null, drawing: null });

  useEffect(() => {
    if (newTick > 0 && !openRef.current) newNote();
  }, [newTick]);

  const pickFolder = id => {
    setOpen(c => ({ ...c, folder: id }));
    setPickF(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 300);
  };

  const saveSketch = str => {
    setDrawOpen(false);
    setOpen(c => ({ ...c, drawing: str || null }));
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 300);
  };

  const removeSketch = () => {
    setOpen(c => ({ ...c, drawing: null }));
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 300);
  };

  const addFolder = async () => {
    const name = (addF || '').trim();
    if (!name) {
      setAddF(null);
      return;
    }
    const r = await supabase.from('life_note_folders').insert({ name }).select().single();
    if (r.error) return setMsg(r.error.message);
    setAddF(null);
    await loadFolders();
    setSel(r.data.id);
  };

  const renameFolder = async () => {
    const e = editF;
    if (!e) return;
    const name = e.name.trim();
    if (!name) return setMsg('A folder needs a name.');
    setEditF(null);
    const r = await supabase.from('life_note_folders').update({ name }).eq('id', e.id);
    if (r.error) setMsg(r.error.message);
    await loadFolders();
  };

  const deleteFolder = f => {
    Alert.alert('Delete this folder?', 'The notes inside are kept and move to Not filed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const d = await supabase.from('life_note_folders').delete().eq('id', f.id);
          if (d.error) return setMsg(d.error.message);
          setEditF(null);
          setSel('all');
          await loadFolders();
          await reload();
        },
      },
    ]);
  };

  const pill = (key, label, on, onPress, edge) => (
    <Pressable key={key} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: on ? MINT : LINE, backgroundColor: on ? MINT : 'transparent', marginRight: 8 }}>
      {!!edge && !on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: edge, marginRight: 7 }} />}
      <Text style={{ color: on ? DARK : '#b8c5d8', fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  const action = (label, color, onPress, solid) => (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: color, backgroundColor: solid ? color : 'transparent', marginLeft: 8, marginTop: 6 }}>
      <Text style={{ color: solid ? DARK : color, fontWeight: '800', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );

  const listBtn = (label, onPress) => (
    <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: MINT, marginRight: 8 }}>
      <Text style={{ color: MINT, fontWeight: '800', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  const drawEl = (
    <DrawEditor visible={drawOpen} initial={open ? open.drawing : null} onSave={saveSketch} onCancel={() => setDrawOpen(false)} />
  );

  if (open) {
    return (
      <View style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <Pressable onPress={close} style={{ paddingVertical: 6, paddingRight: 12 }}>
            <Text style={{ color: MINT, fontSize: 16, fontWeight: '800' }}>{'< Notes'}</Text>
          </Pressable>
          <Pressable onPress={() => setPickF(v => !v)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: LINE }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: edgeOf(open.folder), marginRight: 7 }} />
            <Text style={{ color: '#b8c5d8', fontWeight: '700', fontSize: 14 }}>{folderName(open.folder)}</Text>
          </Pressable>
        </View>
        {!!msg && <Text style={{ color: '#ff9797', marginBottom: 6 }}>{msg}</Text>}
        {pickF && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} keyboardShouldPersistTaps='handled'>
            {pill('none', 'Not filed', !open.folder, () => pickFolder(null), NOFILE)}
            {folders.map(f => pill(f.id, f.name, open.folder === f.id, () => pickFolder(f.id), edgeOf(f.id)))}
          </ScrollView>
        )}
        {!!chip && !drawOpen && (
          <View {...chipPan.panHandlers} style={{ backgroundColor: lifted ? '#3a4659' : '#1f3a36', borderColor: MINT, borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 10, opacity: lifted ? 0.6 : 1 }}>
            <Text style={{ color: MINT, fontSize: 12, fontWeight: '800' }}>Hold and drag to a Matrix box</Text>
            <Text style={{ color: TXT, fontSize: 15, marginTop: 4 }} numberOfLines={3}>{chip}</Text>
          </View>
        )}
        <View style={{ backgroundColor: CARD, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: edgeOf(open.folder), padding: 12 }}>
          <View style={{ flexDirection: 'row', marginBottom: 8 }}>
            {listBtn('\u2022  Bullets', () => listTap('bullet'))}
            {listBtn('1.  Numbers', () => listTap('num'))}
          </View>
          <Input
            style={{ backgroundColor: FIELD, color: TXT, borderRadius: 12, padding: 14, fontSize: 17, lineHeight: 24, minHeight: Math.round(winH * 0.3), textAlignVertical: 'top' }}
            multiline
            autoFocus={!open.id}
            placeholder='Start writing. The first line is the title.'
            placeholderTextColor='#6b7a93'
            value={open.text}
            onChangeText={edit}
            selection={forceSel || undefined}
            onSelectionChange={e => setSelRange(e.nativeEvent.selection)}
          />
          {!!open.drawing && (
            <Pressable onPress={() => setDrawOpen(true)} style={{ marginTop: 12 }}>
              <DrawingView drawing={open.drawing} width={winW - 64} />
              <Text style={{ color: MUT, fontSize: 12, marginTop: 4 }}>Tap the sketch to edit it</Text>
            </Pressable>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: 8 }}>
            {action(open.drawing ? 'Edit sketch' : 'Draw', '#b8c5d8', () => setDrawOpen(true))}
            {!!open.drawing && action('Remove sketch', '#ff9797', removeSketch)}
            {!!open.id && action('Delete note', '#ff6b6b', removeNote)}
            {action('Done', MINT, close, true)}
          </View>
        </View>
        {drawEl}
      </View>
    );
  }

  const fol = folders.find(f => f.id === sel) || null;
  const list = notes
    .filter(p => (sel === 'all' ? true : sel === 'none' ? !p.folder_id : p.folder_id === sel))
    .slice()
    .sort((a, b) => stampOf(b) - stampOf(a));

  const groups = [];
  list.forEach(p => {
    const d = stampOf(p);
    const k = dayKey(d);
    let g = groups[groups.length - 1];
    if (!g || g.key !== k) {
      g = { key: k, label: dayLabel(d), items: [] };
      groups.push(g);
    }
    g.items.push(p);
  });
  if (!groups.length || groups[0].label !== 'Today') groups.unshift({ key: dayKey(new Date()), label: 'Today', items: [] });

  return (
    <View style={{ marginBottom: 12 }}>
      {!!msg && <Text style={{ color: '#ff9797', marginBottom: 6 }}>{msg}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10, marginTop: 6 }} keyboardShouldPersistTaps='handled'>
        {pill('all', 'All notes', sel === 'all', () => setSel('all'))}
        {folders.map(f => pill(f.id, f.name, sel === f.id, () => setSel(f.id), edgeOf(f.id)))}
        {pill('none', 'Not filed', sel === 'none', () => setSel('none'), NOFILE)}
        {pill('add', '+ Folder', false, () => setAddF(''))}
      </ScrollView>

      {addF !== null && (
        <View style={{ backgroundColor: CARD, borderRadius: 16, padding: 12, marginBottom: 10 }}>
          <Input style={{ backgroundColor: FIELD, color: TXT, borderRadius: 12, padding: 12, fontSize: 16 }} autoFocus placeholder='Folder name' placeholderTextColor='#6b7a93' value={addF} onChangeText={setAddF} onSubmitEditing={addFolder} returnKeyType='done' />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            {action('Cancel', '#b8c5d8', () => setAddF(null))}
            {action('Add folder', MINT, addFolder, true)}
          </View>
        </View>
      )}

      {!!fol && (editF ? (
        <View style={{ backgroundColor: CARD, borderRadius: 16, padding: 12, marginBottom: 10 }}>
          <Input style={{ backgroundColor: FIELD, color: TXT, borderRadius: 12, padding: 12, fontSize: 16 }} autoFocus value={editF.name} onChangeText={v => setEditF({ id: fol.id, name: v })} onSubmitEditing={renameFolder} returnKeyType='done' />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
            {action('Cancel', '#b8c5d8', () => setEditF(null))}
            {action('Save name', MINT, renameFolder, true)}
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 6 }}>
          {action('Rename folder', '#b8c5d8', () => setEditF({ id: fol.id, name: fol.name }))}
          {action('Delete folder', '#ff6b6b', () => deleteFolder(fol))}
        </View>
      ))}

      {groups.map(g => (
        <View key={g.key} style={{ marginBottom: 6 }}>
          <Text style={{ color: g.label === 'Today' ? MINT : MUT, fontSize: g.label === 'Today' ? 18 : 14, fontWeight: '800', marginTop: 6, marginBottom: 8 }}>{g.label}</Text>
          {g.items.length === 0 && <Text style={{ color: '#6b7a93', fontSize: 14, marginBottom: 10 }}>{list.length === 0 && sel === 'all' ? 'No notes yet. Tap + New note.' : 'Nothing yet today.'}</Text>}
          {g.items.map(p => {
            const ls = lines(textOf(p));
            const t = stampOf(p);
            return (
              <Pressable key={p.id} onPress={() => openNote(p)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: edgeOf(p.folder_id), padding: 14, marginBottom: 10 }}>
                <View style={{ flex: 1, paddingRight: p.drawing ? 10 : 0 }}>
                  <Text style={{ color: TXT, fontSize: 18, fontWeight: '800' }} numberOfLines={1}>{ls[0] || (p.drawing ? 'Sketch' : 'Empty note')}</Text>
                  {!!ls[1] && <Text style={{ color: MUT, fontSize: 14, marginTop: 3 }} numberOfLines={1}>{ls[1]}</Text>}
                  <Text style={{ color: '#6b7a93', fontSize: 12, marginTop: 6 }}>{timeText(t) + (sel === 'all' && p.folder_id ? '  -  ' + folderName(p.folder_id) : '')}</Text>
                </View>
                {!!p.drawing && <DrawingView drawing={p.drawing} width={100} />}
                {!!ls[0] && <DragGrip text={stripMark(ls[0]) || ls[0]} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} />}
              </Pressable>
            );
          })}
        </View>
      ))}
      {drawEl}
    </View>
  );
}
