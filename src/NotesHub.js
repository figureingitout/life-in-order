import React, { useState, useEffect, useRef } from 'react';
import { Empty } from './Welcome';
import { View, Text, Pressable, Alert, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Input, Btn } from './ui';
import MenuList, { DotsBtn } from './MenuList';
import NoteRow from './NoteRow';
import NoteEditor from './NoteEditor';
import { stampOf, textOf, linesOf, groupNotes, rowDate } from './noteTools';
import { easeLists } from './motion';
import { buzzPick } from './haptics';

const PIN_KEY = 'life_in_order_pinned_notes_';
const box = { backgroundColor: '#36393f', borderRadius: 14, overflow: 'hidden' };
const field = { backgroundColor: '#36393f', color: '#f2f6ff', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 17 };

export default function NotesHub({ supabase, userId, notes, reload, winW, onEditing, newTick, openReq, onSaved, onDelete, onMakeTask, noteAi, onDragStart, onDragMove, onDragEnd }) {
  const [folders, setFolders] = useState([]);
  const [view, setView] = useState('list'); // 'list' or 'folders'
  const [sel, setSel] = useState('all'); // 'all', 'none' or a folder id
  const [find, setFind] = useState('');
  const [pins, setPins] = useState([]);
  const [open, setOpen] = useState(null);
  const [menu, setMenu] = useState(false);
  const [name, setName] = useState(null); // { id, text } while naming a folder. No id means a new one.
  const [msg, setMsg] = useState('');
  const shown = useRef(null);
  if (open) shown.current = open;

  const loadFolders = async () => {
    const r = await supabase.from('life_note_folders').select('*').order('created_at');
    if (r.error) setMsg(r.error.message);
    else setFolders(r.data || []);
  };
  useEffect(() => {
    loadFolders();
    AsyncStorage.getItem(PIN_KEY + userId).then(v => {
      const list = JSON.parse(v || '[]');
      if (Array.isArray(list)) setPins(list);
    }).catch(() => {});
    return () => {
      if (onEditing) onEditing(false);
    };
  }, []);

  const isOpen = !!open;
  useEffect(() => {
    if (onEditing) onEditing(isOpen);
  }, [isOpen]);

  const openNote = p => setOpen({ key: p.id + '-' + Date.now(), id: p.id, text: textOf(p), folder: p.folder_id || null, drawing: p.drawing || null, at: stampOf(p) });
  const newNote = () => setOpen({ key: 'new' + Date.now(), id: null, text: '', folder: sel !== 'all' && sel !== 'none' ? sel : null, drawing: null, at: new Date() });
  const seenNew = useRef(newTick || 0);
  useEffect(() => {
    if (newTick === seenNew.current) return;
    seenNew.current = newTick;
    newNote();
  }, [newTick]);
  // A note picked in Search or under an answer.
  useEffect(() => {
    if (!openReq || openReq.until < Date.now()) return;
    const p = notes.find(x => x.id === openReq.id);
    if (p) openNote(p);
  }, [openReq]);

  const isPinned = id => !!id && pins.includes(id);
  const togglePin = id => {
    buzzPick();
    easeLists();
    const next = pins.includes(id) ? pins.filter(x => x !== id) : pins.concat(id);
    setPins(next);
    AsyncStorage.setItem(PIN_KEY + userId, JSON.stringify(next)).catch(() => {});
  };

  const saveName = async () => {
    const text = name.text.trim();
    if (!text) return setName(null);
    const r = name.id
      ? await supabase.from('life_note_folders').update({ name: text }).eq('id', name.id).select().single()
      : await supabase.from('life_note_folders').insert({ name: text }).select().single();
    if (r.error) return setMsg(r.error.message);
    setMsg('');
    setName(null);
    await loadFolders();
    if (!name.id) {
      setSel(r.data.id);
      setView('list');
    }
    return undefined;
  };
  const deleteFolder = f => {
    Alert.alert('Delete "' + f.name + '"?', 'The notes inside are kept and move to Not filed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const d = await supabase.from('life_note_folders').delete().eq('id', f.id);
          if (d.error) return setMsg(d.error.message);
          setSel('all');
          await loadFolders();
          return reload();
        },
      },
    ]);
  };

  const fol = folders.find(f => f.id === sel) || null;
  const where = fol || sel === 'none' ? sel : 'all';
  const heading = fol ? fol.name : sel === 'none' ? 'Not filed' : 'All notes';
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const inFolder = id => notes.filter(p => (id === 'all' ? true : id === 'none' ? !p.folder_id : p.folder_id === id));
  // Searching looks in every folder.
  const list = words.length ? notes.filter(p => words.every(w => textOf(p).toLowerCase().includes(w))) : inFolder(where);
  const now = new Date();
  const groups = words.length
    ? [{ label: list.length + (list.length === 1 ? ' note found' : ' notes found'), items: list.slice().sort((a, b) => stampOf(b) - stampOf(a)) }]
    : groupNotes(list, pins, now);

  const nameBox = !!name && (
    <View style={{ marginBottom: 12 }}>
      <Input style={field} autoFocus placeholder='Folder name' placeholderTextColor='#b2b8c1' value={name.text} onChangeText={v => setName({ id: name.id, text: v })} onSubmitEditing={saveName} returnKeyType='done' />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 }}>
        <Btn label='Cancel' onPress={() => setName(null)} />
        <Btn solid label='Save' onPress={saveName} />
      </View>
    </View>
  );

  const folderRow = (id, label, i) => (
    <Pressable key={id} onPress={() => { setSel(id); setView('list'); setMenu(false); setFind(''); setName(null); }} accessibilityRole='button' style={[{ flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 16 }, i > 0 && { borderTopWidth: 1, borderTopColor: '#585d66' }]}>
      <Text numberOfLines={1} style={{ color: '#f2f6ff', fontSize: 17, flex: 1 }}>{label}</Text>
      <Text style={{ color: '#b4bac3', fontSize: 17 }}>{inFolder(id).length + '  ›'}</Text>
    </Pressable>
  );

  const editor = (
    <Modal visible={isOpen} animationType='slide' onRequestClose={() => setOpen(null)}>
      {!!shown.current && (
        <NoteEditor
          key={shown.current.key}
          supabase={supabase}
          note={shown.current}
          folders={folders}
          pinned={isPinned}
          onPin={togglePin}
          onSaved={onSaved}
          onErased={onDelete}
          onDelete={onDelete}
          onClose={() => setOpen(null)}
          onMakeTask={onMakeTask}
          noteAi={noteAi}
          winW={winW}
        />
      )}
    </Modal>
  );

  if (view === 'folders') {
    return (
      <View style={{ marginTop: 6, marginBottom: 12 }}>
        <Text style={{ color: '#f5f7fb', fontSize: 22, fontWeight: '800', marginBottom: 10 }}>Folders</Text>
        {!!msg && <Text style={{ color: '#ff9797', marginBottom: 6 }}>{msg}</Text>}
        <View style={box}>
          {folderRow('all', 'All notes', 0)}
          {folders.map(f => folderRow(f.id, f.name, 1))}
          {folders.length > 0 && folderRow('none', 'Not filed', 1)}
        </View>
        <View style={{ height: 12 }} />
        {name ? nameBox : <View style={{ flexDirection: 'row' }}><Btn label='New folder' onPress={() => setName({ id: null, text: '' })} /></View>}
        {editor}
      </View>
    );
  }

  return (
    <View style={{ marginTop: 2, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 46 }}>
        <Text numberOfLines={1} style={{ color: '#f5f7fb', fontSize: 22, fontWeight: '800', flex: 1 }}>{heading}</Text>
        {!!fol && <DotsBtn open={menu} label={'More for ' + fol.name} onPress={() => setMenu(v => !v)} />}
        <Pressable onPress={() => { setView('folders'); setMenu(false); setName(null); }} accessibilityRole='button' style={{ minHeight: 46, justifyContent: 'center', paddingLeft: 12 }}>
          <Text style={{ color: '#78e2c3', fontSize: 16, fontWeight: '600' }}>{'Folders ›'}</Text>
        </Pressable>
      </View>
      {!!msg && <Text style={{ color: '#ff9797', marginBottom: 6 }}>{msg}</Text>}
      {menu && !!fol && (
        <MenuList items={[
          { label: 'Rename folder', onPress: () => { setMenu(false); setName({ id: fol.id, text: fol.name }); } },
          { label: 'Delete folder', danger: true, onPress: () => { setMenu(false); deleteFolder(fol); } },
        ]} />
      )}
      {nameBox}
      {notes.length > 0 && (
        <Input style={field} placeholder='Search notes' placeholderTextColor='#b2b8c1' value={find} onChangeText={setFind} clearButtonMode='while-editing' autoCorrect={false} returnKeyType='search' accessibilityLabel='Search notes' />
      )}
      {list.length === 0 && !words.length && notes.length > 0 && <Text style={{ color: '#b4bac3', fontSize: 16, textAlign: 'center', marginTop: 30 }}>Nothing in this folder.</Text>}
      {notes.length === 0 && <Empty title='Notes' text='Write anything: meeting notes, lists and checklists. You can draw right on a note, and the AI can turn a note into tasks with their dates.' action='New note' onPress={newNote} />}

      {groups.map(g => (
        <View key={g.label} style={{ marginTop: 16 }}>
          <Text style={{ color: '#d2d6dc', fontSize: 15, fontWeight: '700', marginLeft: 4, marginBottom: 6 }}>{g.label}</Text>
          <View style={box}>
            {g.items.map((p, i) => {
              const ls = linesOf(textOf(p));
              const hit = words.length ? ls.slice(1).find(l => words.some(w => l.toLowerCase().includes(w))) : null;
              return (
                <NoteRow
                  key={p.id}
                  first={i === 0}
                  title={ls[0] || (p.drawing ? 'Sketch' : 'New note')}
                  date={rowDate(stampOf(p), now)}
                  preview={hit || ls[1] || (p.drawing && ls[0] ? 'Sketch' : 'No additional text')}
                  folder={(words.length || where === 'all') && p.folder_id ? (folders.find(f => f.id === p.folder_id) || {}).name : null}
                  drawing={p.drawing}
                  pinned={isPinned(p.id)}
                  onOpen={() => openNote(p)}
                  onDelete={() => onDelete(p.id)}
                  onPin={() => togglePin(p.id)}
                  dragText={ls[0] || ''}
                  onDragStart={onDragStart}
                  onDragMove={onDragMove}
                  onDragEnd={onDragEnd}
                />
              );
            })}
          </View>
        </View>
      ))}
      {editor}
    </View>
  );
}
