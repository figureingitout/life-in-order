import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Alert } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import SwipeSheet from './SwipeSheet';
import { track } from './track';
import { niceDate } from './util';

const DAYS = 30;
// Each kind of item: its table, what to show, and the stored files that go with it.
const KINDS = [
  { table: 'life_tasks', cols: 'id,title,deleted_at', name: 'Task', title: r => r.title },
  { table: 'life_events', cols: 'id,title,event_date,deleted_at', name: 'Appointment', title: r => r.title + (r.event_date ? ', ' + niceDate(r.event_date) : '') },
  { table: 'life_notes', cols: 'id,body,deleted_at', name: 'Note', title: r => String(r.body || '').split('\n')[0].trim() || 'Note' },
  { table: 'life_recordings', cols: 'id,title,audio_path,deleted_at', name: 'Recording', title: r => r.title, files: r => ({ bucket: 'recordings', paths: r.audio_path ? [r.audio_path] : [] }) },
  { table: 'life_photos', cols: 'id,title,note,image_path,deleted_at', name: 'Photo', title: r => r.note || r.title || 'Photo', files: r => ({ bucket: 'photos', paths: r.image_path ? [r.image_path] : [] }) },
  { table: 'life_team_items', cols: 'id,title,photo_paths,deleted_at', name: 'Team item', title: r => r.title, files: r => ({ bucket: 'photos', paths: r.photo_paths || [] }) },
];

// Marks rows deleted. They stay in "Recently deleted" for 30 days, with their files.
export const softDelete = (supabase, table, ids) => supabase.from(table).update({ deleted_at: new Date().toISOString() }).in('id', [].concat(ids));
export const undelete = (supabase, table, ids) => supabase.from(table).update({ deleted_at: null }).in('id', [].concat(ids));

// Removes rows and their files for good.
const removeForGood = async (supabase, kind, rows) => {
  if (!rows.length) return null;
  if (kind.files) {
    const by = {};
    rows.forEach(r => {
      const f = kind.files(r);
      if (f.paths.length) by[f.bucket] = (by[f.bucket] || []).concat(f.paths);
    });
    for (const b of Object.keys(by)) {
      try {
        await supabase.storage.from(b).remove(by[b]);
      } catch (e) {}
    }
  }
  return supabase.from(kind.table).delete().in('id', rows.map(r => r.id));
};

// Run when the app opens: anything deleted more than 30 days ago goes for good.
export const purgeOld = async supabase => {
  const cut = new Date(Date.now() - DAYS * 86400000).toISOString();
  for (const k of KINDS) {
    try {
      const r = await supabase.from(k.table).select(k.cols).lt('deleted_at', cut).limit(200);
      if (!r.error && r.data && r.data.length) await removeForGood(supabase, k, r.data);
    } catch (e) {}
  }
};

const ago = iso => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  const left = Math.max(1, DAYS - days);
  return (days === 0 ? 'Deleted today' : days === 1 ? 'Deleted yesterday' : 'Deleted ' + days + ' days ago') + ' \u00b7 ' + left + (left === 1 ? ' day left' : ' days left');
};

export default function RecentlyDeleted({ visible, onClose, supabase, onChanged }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const load = async () => {
    const all = await Promise.all(KINDS.map(k => supabase.from(k.table).select(k.cols).not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(100)));
    const out = [];
    all.forEach((r, i) => {
      if (r.error) return;
      (r.data || []).forEach(row => out.push({ kind: KINDS[i], row, key: KINDS[i].table + row.id }));
    });
    setList(out.sort((a, b) => (a.row.deleted_at < b.row.deleted_at ? 1 : -1)));
    if (all.some(r => r.error)) setErr('Some items could not be loaded.');
  };
  useEffect(() => {
    if (!visible) return;
    setErr('');
    setList(null);
    load();
  }, [visible]);

  const restore = async it => {
    track('restore_used', { kind: it.kind.name });
    setBusy(it.key);
    const r = await undelete(supabase, it.kind.table, it.row.id);
    setBusy('');
    if (r.error) return setErr('Could not restore: ' + r.error.message);
    setList(c => c.filter(x => x.key !== it.key));
    if (onChanged) onChanged();
  };
  const dropNow = it => {
    Alert.alert('Delete for good?', '"' + it.kind.title(it.row) + '" will be gone and cannot be brought back.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(it.key);
          const r = await removeForGood(supabase, it.kind, [it.row]);
          setBusy('');
          if (r && r.error) return setErr('Could not delete: ' + r.error.message);
          setList(c => c.filter(x => x.key !== it.key));
        },
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={{ flex: 0.12 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close Recently deleted' />
        <SwipeSheet onClose={onClose}>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 34 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
              <Text style={[s.cardTitle, { flex: 1, marginBottom: 0 }]}>Recently deleted</Text>
              <Btn label='Done' color='#78e2c3' onPress={onClose} />
            </View>
            <Text style={[s.small, { marginBottom: 10 }]}>Deleted tasks, appointments, notes, recordings, photos and Team items stay here for 30 days, then they are gone for good.</Text>
            {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
            {list === null && <Text style={s.muted}>Loading...</Text>}
            {list && list.length === 0 && <Text style={s.muted}>Nothing deleted in the last 30 days.</Text>}
            {(list || []).map(it => (
              <View key={it.key} style={{ backgroundColor: '#36393f', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8 }}>
                <Text style={s.small}>{it.kind.name}</Text>
                <Text style={[s.body, { fontSize: 17 }]} numberOfLines={2}>{it.kind.title(it.row)}</Text>
                <Text style={s.small}>{ago(it.row.deleted_at)}</Text>
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Btn label='Delete now' color='#ff8a8a' disabled={!!busy} onPress={() => dropNow(it)} />
                  <Btn solid label={busy === it.key ? 'Restoring...' : 'Restore'} disabled={!!busy} onPress={() => restore(it)} />
                </View>
              </View>
            ))}
          </ScrollView>
        </SwipeSheet>
      </View>
    </Modal>
  );
}
