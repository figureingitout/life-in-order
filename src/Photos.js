import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, Alert, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { s } from './styles';
import { Btn, Input } from './ui';
import { callAI, AI_OFF } from './ai';
import { toStr, niceDate, WEEKDAYS, rangeStr } from './util';
import { SwitchRow } from './Group';
import { DotsBtn } from './MenuList';
import { openMenu, holdMenu } from './HoldMenu';
import { deleteLater, notGone } from './later';
import { softDelete } from './RecentlyDeleted';
import { shrinkPhoto } from './shrink';
import { track } from './track';
import Markup from './Markup';

const COLS = 'id,created_at,title,note,image_path,image_bytes,secret,status,error,extracted_text,summary,suggestions';
const EXTS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };

export default function Photos({ visible, supabase, userId, geminiKey, onChanged, reloadTick }) {
  const [photos, setPhotos] = useState([]);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [secret, setSecret] = useState(false);
  const [note, setNote] = useState('');
  const [openId, setOpenId] = useState(null);
  const [mark, setMark] = useState(null); // { p, url } while drawing on a photo
  const [form, setForm] = useState(false);
  const [urls, setUrls] = useState({});
  const [shown, setShown] = useState({});

  const load = useCallback(async () => {
    const r = await supabase.from('life_photos').select(COLS).is('deleted_at', null).order('created_at', { ascending: false }).limit(40);
    if (r.error) setErr(r.error.message);
    else setPhotos(notGone(r.data));
    if (!r.error) setReady(true);
  }, [supabase]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load, reloadTick]);

  const working = photos.some(p => p.status === 'queued' || p.status === 'processing');
  useEffect(() => {
    if (!working) return undefined;
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [working, load]);

  const patch = (id, fields) => supabase.from('life_photos').update(fields).eq('id', id);

  const getUrl = async p => {
    if (!p.image_path || urls[p.id]) return;
    const u = await supabase.storage.from('photos').createSignedUrl(p.image_path, 3600);
    if (u.error || !u.data) return setErr('Could not load the picture: ' + (u.error ? u.error.message : 'unknown error'));
    setUrls(c => ({ ...c, [p.id]: u.data.signedUrl }));
  };

  const ask = async id => {
    const now = new Date();
    const opts = { body: { photo_id: id, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await callAI(supabase, 'read-photo', opts);
    if (error || (data && data.error)) {
      let msg = (data && (data.detail || data.error)) || (error && error.message) || 'Could not read the photo.';
      try {
        if (error && error.context) {
          const j = await error.context.json();
          if (j && j.error) msg = j.error + (j.detail ? ': ' + j.detail : '');
        }
      } catch (e) {}
      await patch(id, { status: 'error', error: msg });
    }
    await load();
  };

  const add = async fromCamera => {
    if (busy) return;
    setErr('');
    let id = null;
    try {
      const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return setErr('Permission is off. Turn it on in Settings > Life In Order.');
      const opts = { quality: 0.7 };
      const pick = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (pick.canceled || !pick.assets || !pick.assets[0]) return;
      const a = await shrinkPhoto(pick.assets[0]);
      const raw = String(a.uri || '').split('?')[0].split('.').pop().toLowerCase();
      const ext = EXTS[raw] ? raw : 'jpg';
      setBusy('Saving...');
      const ins = await supabase.from('life_photos').insert({ title: secret ? 'Secret photo' : 'Photo', note: note.trim().slice(0, 300) || null, secret, status: 'uploading' }).select('id').single();
      if (ins.error) throw new Error(ins.error.message);
      track('photo_add', { secret: !!secret });
      id = ins.data.id;
      setBusy('Uploading...');
      const res = await fetch(a.uri);
      const buf = await res.arrayBuffer();
      const path = userId + '/' + id + '.' + ext;
      const up = await supabase.storage.from('photos').upload(path, buf, { contentType: EXTS[ext], upsert: true });
      if (up.error) throw new Error(up.error.message);
      const u = await patch(id, { image_path: path, image_bytes: buf.byteLength, status: 'queued', error: null });
      if (u.error) throw new Error(u.error.message);
      setNote('');
      setSecret(false);
      setForm(false);
      setBusy('Reading the photo...');
      await ask(id);
    } catch (e) {
      const msg = 'Upload failed: ' + String((e && e.message) || e);
      if (id) await patch(id, { status: 'error', error: msg });
      setErr(msg);
      await load();
    }
    setBusy('');
  };

  // Saves a marked-up copy as a new photo. The original stays as it was.
  const saveMarked = async (p, uri) => {
    setMark(null);
    setErr('');
    let id = null;
    try {
      setBusy('Saving the marked-up photo...');
      const ins = await supabase.from('life_photos').insert({ title: (p.title || 'Photo').slice(0, 60) + ' (marked up)', note: p.note || null, secret: !!p.secret, status: 'uploading' }).select('id').single();
      if (ins.error) throw new Error(ins.error.message);
      id = ins.data.id;
      track('photo_markup', { where: 'photos' });
      const buf = await (await fetch(uri)).arrayBuffer();
      const path = userId + '/' + id + '.jpg';
      const up = await supabase.storage.from('photos').upload(path, buf, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw new Error(up.error.message);
      const u = await patch(id, { image_path: path, image_bytes: buf.byteLength, status: 'queued', error: null });
      if (u.error) throw new Error(u.error.message);
      setOpenId(id);
      setUrls(c => ({ ...c, [id]: uri }));
      setBusy('Reading the photo...');
      await ask(id);
    } catch (e) {
      const msg = 'Could not save the marked-up photo: ' + String((e && e.message) || e);
      if (id) await patch(id, { status: 'error', error: msg });
      setErr(msg);
      await load();
    }
    setBusy('');
  };

  const open = p => {
    const next = openId === p.id ? null : p.id;
    setOpenId(next);
    if (next && (!p.secret || shown[p.id])) getUrl(p);
  };

  const reveal = p => {
    if (shown[p.id]) {
      setShown(c => ({ ...c, [p.id]: false }));
      return;
    }
    Alert.alert('Show this secret?', 'Make sure nobody can see your screen.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Show',
        onPress: () => {
          setShown(c => ({ ...c, [p.id]: true }));
          getUrl(p);
        },
      },
    ]);
  };

  const toggleSecret = async p => {
    const on = !p.secret;
    const fields = on ? { secret: true, summary: '', suggestions: [] } : { secret: false };
    setPhotos(c => c.map(x => (x.id === p.id ? { ...x, ...fields } : x)));
    setShown(c => ({ ...c, [p.id]: false }));
    const r = await patch(p.id, fields);
    if (r.error) setErr(r.error.message);
  };

  const saveNote = async (p, text) => {
    setPhotos(c => c.map(x => (x.id === p.id ? { ...x, note: text } : x)));
    await patch(p.id, { note: text.trim().slice(0, 300) || null });
  };

  const remove = p => {
    Alert.alert('Delete this photo?', 'It goes to Recently deleted in Settings for 30 days. Tasks you already approved stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setPhotos(c => c.filter(x => x.id !== p.id));
          deleteLater({
            id: p.id,
            title: p.note || p.title || 'Photo',
            what: 'photo',
            undo: load,
            run: async () => {
              const d = await softDelete(supabase, 'life_photos', p.id);
              if (d.error) setErr(d.error.message);
            },
          });
        },
      },
    ]);
  };

  const retry = async p => {
    setErr('');
    await patch(p.id, { status: 'queued', error: null });
    setBusy('Reading the photo...');
    await ask(p.id);
    setBusy('');
  };

  const dropSuggestion = async (p, key) => {
    const rest = (p.suggestions || []).filter(x => x.key !== key);
    setPhotos(c => c.map(x => (x.id === p.id ? { ...x, suggestions: rest } : x)));
    await patch(p.id, { suggestions: rest });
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

  const approve = async (p, sg) => {
    const res = await insertSuggestion(sg);
    if (res.error) return setErr(res.error.message);
    await dropSuggestion(p, sg.key);
    if (onChanged) onChanged();
  };

  const statusText = p => {
    if (p.status === 'uploading') return 'Not uploaded';
    if (p.status === 'queued') return 'Waiting for AI...';
    if (p.status === 'processing') return 'AI is reading the photo...';
    if (p.error === AI_OFF) return 'Saved. AI is off, so it was not read.';
    if (p.status === 'error') return 'Failed: ' + (p.error || 'unknown error');
    return 'Ready';
  };

  return (
    <View>
      <Markup visible={!!mark} uri={mark ? mark.url : ''} onCancel={() => setMark(null)} onDone={u => saveMarked(mark.p, u)} />
      <Text style={s.muted}>The AI reads each photo and suggests tasks.</Text>
      {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{err}</Text>}

      {!form && !busy && <View style={s.row}><Btn solid label='Add photo' onPress={() => setForm(true)} /></View>}
      {(form || !!busy) && <View style={s.card}>
        <Input style={[s.input, { marginTop: 6 }]} value={note} onChangeText={setNote} placeholder='Note (optional)' placeholderTextColor='#b2b8c1' maxLength={300} returnKeyType='done' />
        <SwitchRow label='Secret' value={secret} onChange={setSecret} />
        {secret && <Text style={[s.small, { marginBottom: 6 }]}>Hidden until you tap Show. The AI reads the text but makes no suggestions.</Text>}
        {busy ? (
          <Text style={s.small}>{busy}</Text>
        ) : (
          <View style={s.row}>
            <Btn solid color='#78e2c3' label='Take photo' onPress={() => add(true)} />
            <Btn label='Choose photo' onPress={() => add(false)} />
            <Btn label='Cancel' onPress={() => setForm(false)} />
          </View>
        )}
      </View>}

      {ready && photos.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No photos yet.</Text>}
      {photos.map(p => {
        const isOpen = openId === p.id;
        const hidden = p.secret && !shown[p.id];
        const sugg = p.suggestions || [];
        const url = urls[p.id];
        const items = [
          { label: p.secret ? 'Not secret' : 'Make secret', onPress: () => toggleSecret(p) },
          p.status === 'done' && !!p.image_path && { label: 'Read again', onPress: () => retry(p) },
          !!url && !hidden && { label: 'Mark up', onPress: () => setMark({ p, url }) },
          { label: 'Delete', danger: true, onPress: () => remove(p) },
        ];
        return (
          <View key={p.id} style={s.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => open(p)} onLongPress={() => holdMenu(p.title, items)} delayLongPress={400} style={{ flex: 1 }} accessibilityRole='button' accessibilityState={{ expanded: isOpen }}>
              <Text style={s.cardTitle}>{(p.secret ? 'Secret: ' : '') + p.title}</Text>
              <Text style={s.small}>{new Date(p.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
              {p.status !== 'done' && <Text style={[s.small, p.status === 'error' && p.error !== AI_OFF && { color: '#ff9797' }]}>{statusText(p)}</Text>}
            </Pressable>
            <DotsBtn label={'More for ' + p.title} onPress={() => openMenu(p.title, items)} />
            </View>
            {isOpen && (
              <View style={{ marginTop: 8 }}>
                {p.secret && (
                  <View style={s.row}>
                    <Btn solid={!hidden} label={hidden ? 'Show secret' : 'Hide'} color='#d2d6dc' onPress={() => reveal(p)} />
                  </View>
                )}
                {hidden ? (
                  <Text style={s.small}>Hidden. Tap Show secret to see the picture and text.</Text>
                ) : (
                  <View>
                    {!!url && <Image source={{ uri: url }} style={{ width: '100%', height: 260, borderRadius: 10, backgroundColor: '#1d1f22' }} resizeMode='contain' />}
                    {!!url && <View style={s.row}><Btn label='Mark up' color='#7ab8ff' disabled={!!busy} a11y='Draw arrows, circles and text on this photo' onPress={() => setMark({ p, url })} /></View>}
                    {!!p.note && <Text style={[s.small, { marginTop: 8 }]}>{'Note: ' + p.note}</Text>}
                    {!!p.summary && <Text style={s.body}>{p.summary}</Text>}
                    {!!p.extracted_text && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={s.small}>Text in the photo (press and hold to copy):</Text>
                        <Text selectable style={{ color: '#f2f6ff', fontSize: 16, lineHeight: 23, marginTop: 4 }}>{p.extracted_text}</Text>
                      </View>
                    )}
                    {p.status === 'done' && !p.extracted_text && !p.summary && <Text style={s.small}>No text found in this photo.</Text>}
                  </View>
                )}
                {!p.secret && sugg.length > 0 && <Text style={[s.small, { marginTop: 10 }]}>{'Suggestions (' + sugg.length + ')'}</Text>}
                {!p.secret && sugg.map(sg => (
                  <View key={sg.key} style={[s.task, { marginTop: 8 }]}>
                    <Text style={s.body}>{sg.title}</Text>
                    <Text style={s.small}>{(sg.kind === 'event' && sg.due_date ? 'Appointment' : 'Task - ' + sg.quadrant + ' - ' + sg.area) + (sg.due_date ? ' - ' + niceDate(sg.due_date) : '') + (sg.start_time ? ' - ' + rangeStr(sg.start_time, sg.duration_min || 60) : '')}</Text>
                    {!!sg.reason && <Text style={s.small}>{sg.reason}</Text>}
                    <View style={[s.row, { justifyContent: 'flex-end' }]}>
                      <Btn label='Skip' color='#d2d6dc' onPress={() => dropSuggestion(p, sg.key)} />
                      <Btn solid label='Add' onPress={() => approve(p, sg)} />
                    </View>
                  </View>
                ))}
                {p.status === 'error' && !!p.image_path && <View style={s.row}><Btn solid label='Retry' onPress={() => retry(p)} /></View>}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
