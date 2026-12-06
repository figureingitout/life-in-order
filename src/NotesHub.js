import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, ScrollView, Alert, useWindowDimensions } from 'react-native';
import { s } from './styles';
import { Input, Btn } from './ui';
import { DrawingView } from './Draw';

const GREEN = '#2f6f5d';
const lines = b => String(b || '').split('\n').map(x => x.trim()).filter(Boolean);
const stampOf = p => new Date(p.updated_at || p.created_at);
const shortStamp = p => {
  const d = stampOf(p);
  return d.getMonth() + 1 + '/' + d.getDate();
};

export default function NotesHub({ supabase, notes, reload, setDrawFor, winW, onEditing }) {
  const { height: winH } = useWindowDimensions();
  const [folders, setFolders] = useState([]);
  const [sel, setSel] = useState('all');
  const [open, setOpen] = useState(null);
  const [addF, setAddF] = useState(null);
  const [editF, setEditF] = useState(null);
  const [pickF, setPickF] = useState(false);
  const [msg, setMsg] = useState('');
  const timer = useRef(null);
  const saving = useRef(false);
  const openRef = useRef(null);
  openRef.current = open;

  const loadFolders = async () => {
    const r = await supabase.from('life_note_folders').select('*').order('created_at');
    if (r.error) setMsg(r.error.message);
    else setFolders(r.data || []);
  };

  useEffect(() => {
    loadFolders();
    return () => clearTimeout(timer.current);
  }, []);

  const isOpen = !!open;
  useEffect(() => {
    if (onEditing) onEditing(isOpen);
  }, [isOpen]);

  const folderName = id => (folders.find(f => f.id === id) || { name: 'Not filed' }).name;

  const persist = async (o, final) => {
    const body = o.text;
    if (!o.id) {
      if (!body.trim()) return null;
      const r = await supabase.from('life_notes').insert({ body, folder_id: o.folder || null }).select().single();
      if (r.error) {
        setMsg(r.error.message);
        return null;
      }
      return r.data.id;
    }
    if (final && !body.trim()) {
      const d = await supabase.from('life_notes').delete().eq('id', o.id);
      if (d.error) setMsg(d.error.message);
      return null;
    }
    if (!body.trim()) return o.id;
    const r = await supabase.from('life_notes').update({ body, folder_id: o.folder || null, updated_at: new Date().toISOString() }).eq('id', o.id);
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
    if (n && n.text !== o.text) timer.current = setTimeout(flush, 400);
  };

  const edit = v => {
    setOpen(c => ({ ...c, text: v }));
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
    await reload();
  };

  const removeNote = () => {
    const o = openRef.current;
    if (!o || !o.id) {
      setOpen(null);
      return;
    }
    Alert.alert('Delete this note?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await waitSaved();
          const cur = openRef.current;
          if (cur && cur.id) {
            const d = await supabase.from('life_notes').delete().eq('id', cur.id);
            if (d.error) setMsg(d.error.message);
          }
          setOpen(null);
          setPickF(false);
          await reload();
        },
      },
    ]);
  };

  const openNote = p => setOpen({ id: p.id, text: p.body || '', folder: p.folder_id || null });
  const newNote = () => setOpen({ id: null, text: '', folder: sel !== 'all' && sel !== 'none' ? sel : null });

  const pickFolder = id => {
    setOpen(c => ({ ...c, folder: id }));
    setPickF(false);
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

  const chip = (key, label, on, onPress) => (
    <Pressable key={key} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: GREEN, backgroundColor: on ? GREEN : 'transparent', marginRight: 8 }}>
      <Text style={{ color: on ? '#ffffff' : GREEN, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );

  if (open) {
    return (
      <View style={s.paper}>
        <View style={s.pHead}>
          <Pressable onPress={close} style={{ paddingVertical: 4, paddingRight: 12 }}>
            <Text style={s.pHeadText}>{'< Notes'}</Text>
          </Pressable>
          <Btn label={'Folder: ' + folderName(open.folder)} color='#8a6200' onPress={() => setPickF(v => !v)} />
        </View>
        <View style={{ padding: 12 }}>
          {!!msg && <Text style={[s.small, { color: '#b03a3a', marginBottom: 6 }]}>{msg}</Text>}
          {pickF && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }} keyboardShouldPersistTaps='handled'>
              {chip('none', 'Not filed', !open.folder, () => pickFolder(null))}
              {folders.map(f => chip(f.id, f.name, open.folder === f.id, () => pickFolder(f.id)))}
            </ScrollView>
          )}
          <Input
            style={[s.input, { minHeight: Math.round(winH * 0.5), textAlignVertical: 'top' }]}
            multiline
            autoFocus={!open.id}
            placeholder='Start writing. The first line is the title.'
            placeholderTextColor='#8693a8'
            value={open.text}
            onChangeText={edit}
          />
          <View style={[s.row, { justifyContent: 'flex-end' }]}>
            {!!open.id && <Btn label='Delete' color='#b03a3a' onPress={removeNote} />}
            <Btn solid color={GREEN} label='Done' onPress={close} />
          </View>
        </View>
      </View>
    );
  }

  const fol = folders.find(f => f.id === sel) || null;
  const list = notes
    .filter(p => (sel === 'all' ? true : sel === 'none' ? !p.folder_id : p.folder_id === sel))
    .slice()
    .sort((a, b) => stampOf(b) - stampOf(a));

  return (
    <View style={s.paper}>
      <View style={s.pHead}>
        <Text style={s.pHeadText}>Notes</Text>
        <View style={{ flexDirection: 'row' }}>
          <Btn label='Draw' color='#8a6200' onPress={() => setDrawFor({ id: null, initial: null })} />
          <Btn solid color={GREEN} label='+ New note' onPress={newNote} />
        </View>
      </View>
      <View style={{ padding: 12, minHeight: Math.round(winH * 0.4) }}>
        {!!msg && <Text style={[s.small, { color: '#b03a3a', marginBottom: 6 }]}>{msg}</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }} keyboardShouldPersistTaps='handled'>
          {chip('all', 'All notes', sel === 'all', () => setSel('all'))}
          {folders.map(f => chip(f.id, f.name, sel === f.id, () => setSel(f.id)))}
          {chip('none', 'Not filed', sel === 'none', () => setSel('none'))}
          {chip('add', '+ Folder', false, () => setAddF(''))}
        </ScrollView>

        {addF !== null && (
          <View>
            <Input style={s.input} autoFocus placeholder='Folder name' placeholderTextColor='#8693a8' value={addF} onChangeText={setAddF} onSubmitEditing={addFolder} returnKeyType='done' />
            <View style={s.row}>
              <Btn solid color={GREEN} label='Add folder' onPress={addFolder} />
              <Btn label='Cancel' color='#6b6558' onPress={() => setAddF(null)} />
            </View>
          </View>
        )}

        {!!fol && (editF ? (
          <View>
            <Input style={s.input} autoFocus value={editF.name} onChangeText={v => setEditF({ id: fol.id, name: v })} onSubmitEditing={renameFolder} returnKeyType='done' />
            <View style={s.row}>
              <Btn solid color={GREEN} label='Save name' onPress={renameFolder} />
              <Btn label='Cancel' color='#6b6558' onPress={() => setEditF(null)} />
            </View>
          </View>
        ) : (
          <View style={s.row}>
            <Btn label='Rename folder' color='#8a6200' onPress={() => setEditF({ id: fol.id, name: fol.name })} />
            <Btn label='Delete folder' color='#b03a3a' onPress={() => deleteFolder(fol)} />
          </View>
        ))}

        {list.length === 0 && <Text style={s.pSub}>{sel === 'all' ? 'No notes yet. Tap + New note.' : 'Nothing in here yet.'}</Text>}
        {list.map(p => {
          const ls = lines(p.body);
          return (
            <Pressable key={p.id} onPress={() => (p.drawing ? setDrawFor({ id: p.id, initial: p.drawing }) : openNote(p))} style={[s.pLineIn, { paddingVertical: 8 }]}>
              <View style={{ flex: 1 }}>
                {p.drawing ? (
                  <View>
                    <Text style={s.pText}>Drawing</Text>
                    <DrawingView drawing={p.drawing} width={winW - 80} />
                  </View>
                ) : (
                  <View>
                    <Text style={[s.pText, { fontWeight: '800' }]} numberOfLines={1}>{ls[0] || 'Empty note'}</Text>
                    {!!ls[1] && <Text style={s.pSub} numberOfLines={1}>{ls[1]}</Text>}
                  </View>
                )}
                <Text style={s.pSub}>{shortStamp(p) + (sel === 'all' && p.folder_id ? '  -  ' + folderName(p.folder_id) : '')}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
