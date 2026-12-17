import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Image, Share, KeyboardAvoidingView, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { s } from './styles';
import { Btn, Input } from './ui';
import SwipeSheet from './SwipeSheet';
import { deleteLater, notGone, LaterBar } from './later';
import { softDelete } from './RecentlyDeleted';
import { track } from './track';
import { callAI, AI_OFF } from './ai';
import { toStr, addDays, niceDate, WEEKDAYS } from './util';
import { shareTeamPdf } from './teamPdf';
import Markup from './Markup';
import { holdMenu } from './HoldMenu';

const EXTS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
const NEEDS_DB = 'The Team list needs a one-time database update before it can save. It is ready to run; ask for it to be applied.';
const isMissing = e => /life_team_items|does not exist|schema cache|42P01|PGRST20[45]/i.test(String((e && (e.message || e.code)) || ''));
const blank = text => ({ id: null, title: text || '', details: '', assignee: '', due_date: null, status: 'open', photo_paths: [], ai_steps: '' });
const dayLabel = ds => {
  const t = toStr(new Date());
  if (!ds) return 'No date';
  if (ds === t) return 'Today';
  if (ds === addDays(t, 1)) return 'Tomorrow';
  const d = new Date(ds + 'T12:00:00');
  return WEEKDAYS[d.getDay()].slice(0, 3) + ', ' + niceDate(ds);
};
const stepsOf = it => String(it.ai_steps || '').split('\n').map(x => x.trim()).filter(Boolean);

// Work you want your team to do: a title, what to do, who, when, photos, and AI steps. Shared by text message.
// inline: shown as a page of Today instead of a sheet.
export default function TeamList({ visible, onClose, supabase, userId, geminiKey, req, inline }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [ed, setEd] = useState(null); // the item being edited
  const [markP, setMarkP] = useState(null); // the photo being marked up
  const [urls, setUrls] = useState({});
  const saved = useRef('');

  const load = async () => {
    const r = await supabase.from('life_team_items').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    setReady(true);
    if (r.error) {
      if (isMissing(r.error)) setMissing(true);
      else setErr('Could not load the Team list: ' + r.error.message);
      return;
    }
    setMissing(false);
    setItems(notGone(r.data));
  };
  useEffect(() => {
    if (!visible) {
      if (inline && ed) save();
      return;
    }
    setErr('');
    load();
    if (inline) return;
    if (req) open(blank(req.text));
    else setEd(null);
  }, [visible, req]);
  useEffect(() => {
    if (inline && req) open(blank(req.text));
  }, [req]);

  const sign = async paths => {
    const need = (paths || []).filter(p => !urls[p]);
    if (!need.length) return;
    const r = await supabase.storage.from('photos').createSignedUrls(need, 3600);
    if (r.error || !r.data) return;
    setUrls(u => {
      const n = { ...u };
      r.data.forEach(x => { if (x.signedUrl) n[x.path] = x.signedUrl; });
      return n;
    });
  };
  const open = it => {
    const x = { ...blank(), ...it, details: it.details || '', assignee: it.assignee || '', ai_steps: it.ai_steps || '', photo_paths: it.photo_paths || [] };
    saved.current = JSON.stringify(x);
    setEd(x);
    sign(x.photo_paths);
  };
  const upd = p => setEd(x => ({ ...x, ...p }));

  // Saves the open item. Returns it with its id, or null.
  const save = async x => {
    const it = x || ed;
    if (!it) return null;
    if (!it.title.trim() && !it.details.trim() && !it.photo_paths.length) return it;
    if (it.id && JSON.stringify(it) === saved.current) return it;
    const row = { title: it.title.trim() || 'Team item', details: it.details.trim() || null, assignee: it.assignee.trim() || null, due_date: it.due_date, status: it.status, photo_paths: it.photo_paths, ai_steps: it.ai_steps || null, updated_at: new Date().toISOString() };
    const r = it.id ? await supabase.from('life_team_items').update(row).eq('id', it.id).select().single() : await supabase.from('life_team_items').insert(row).select().single();
    if (r.error) {
      if (isMissing(r.error)) setMissing(true);
      else setErr('Could not save: ' + r.error.message);
      return null;
    }
    if (!it.id) track('team_item_add');
    const out = { ...it, id: r.data.id };
    saved.current = JSON.stringify(out);
    setEd(e => (e ? { ...e, id: r.data.id } : e));
    return out;
  };
  const back = async () => {
    const ok = await save();
    if (ok === null && !missing) return;
    setEd(null);
    load();
  };
  const close = async () => {
    if (ed) await save();
    setEd(null);
    onClose();
  };

  const addPhoto = async camera => {
    setErr('');
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return setErr('Permission is off. Turn it on in Settings > Life In Order.');
      const pick = camera ? await ImagePicker.launchCameraAsync({ quality: 0.6 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
      if (pick.canceled || !pick.assets || !pick.assets[0]) return;
      setBusy('Uploading the photo...');
      const it = await save(ed.title.trim() || ed.details.trim() || ed.photo_paths.length ? ed : { ...ed, title: 'Team item' });
      if (!it || !it.id) return setBusy('');
      const a = pick.assets[0];
      const raw = String(a.uri || '').split('?')[0].split('.').pop().toLowerCase();
      const ext = EXTS[raw] ? raw : 'jpg';
      const buf = await (await fetch(a.uri)).arrayBuffer();
      const path = userId + '/team/' + it.id + '-' + Date.now() + '.' + ext;
      const up = await supabase.storage.from('photos').upload(path, buf, { contentType: EXTS[ext], upsert: true });
      if (up.error) throw new Error(up.error.message);
      const next = { ...it, photo_paths: it.photo_paths.concat(path) };
      setUrls(u => ({ ...u, [path]: a.uri }));
      setEd(next);
      await save(next);
    } catch (e) {
      setErr('Upload failed: ' + String((e && e.message) || e));
    }
    setBusy('');
  };
  const dropPhoto = async p => {
    const itId = ed.id;
    const next = { ...ed, photo_paths: ed.photo_paths.filter(x => x !== p) };
    setEd(next);
    await save(next);
    deleteLater({
      id: p,
      title: ed.title,
      what: 'photo',
      run: () => supabase.storage.from('photos').remove([p]),
      undo: async () => {
        if (!itId) return;
        const r = await supabase.from('life_team_items').select('photo_paths').eq('id', itId).single();
        const paths = ((r.data && r.data.photo_paths) || []).filter(x => x !== p).concat(p);
        await supabase.from('life_team_items').update({ photo_paths: paths }).eq('id', itId);
        setEd(c => (c && c.id === itId ? { ...c, photo_paths: paths } : c));
        load();
      },
    });
  };
  // A marked-up photo takes the place of the original in this item. The original file is kept.
  const saveMarked = async (p, uri) => {
    setMarkP(null);
    setErr('');
    setBusy('Saving the marked-up photo...');
    try {
      const it = ed;
      const buf = await (await fetch(uri)).arrayBuffer();
      const path = userId + '/team/' + it.id + '-' + Date.now() + '-marked.jpg';
      const up = await supabase.storage.from('photos').upload(path, buf, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw new Error(up.error.message);
      track('photo_markup', { where: 'team' });
      const next = { ...it, photo_paths: it.photo_paths.map(x => (x === p ? path : x)) };
      setUrls(u => ({ ...u, [path]: uri }));
      setEd(next);
      await save(next);
    } catch (e) {
      setErr('Could not save the marked-up photo: ' + String((e && e.message) || e));
    }
    setBusy('');
  };

  const makeClear = async () => {
    track('team_make_clear');
    setErr('');
    if (!ed.title.trim() && !ed.details.trim() && !ed.photo_paths.length) return setErr('Write what you want done, or add a photo, first.');
    setBusy('Writing clear steps...');
    const opts = { body: { mode: 'team', text: [ed.title, ed.details].filter(x => x && x.trim()).join('\n'), photo_paths: ed.photo_paths, assignee: ed.assignee || null, today: toStr(new Date()) } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const { data, error } = await callAI(supabase, 'ai-sort', opts);
    setBusy('');
    if (data && data.aiOff) return setErr(AI_OFF);
    if (error || !data || !Array.isArray(data.steps) || !data.steps.length) {
      const m = String((data && (data.error || data.detail)) || (error && error.message) || '');
      return setErr(/mode/i.test(m) || !m ? 'The AI cannot do this yet. It needs a small update on the server, which is on its way.' : 'The AI could not write steps right now. ' + m);
    }
    const next = { ...ed, ai_steps: data.steps.map(x => String(x).replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean).join('\n') };
    if (!ed.title.trim() && data.title) next.title = String(data.title);
    setEd(next);
    save(next);
  };

  const share = async () => {
    track('team_share');
    const it = (await save()) || ed;
    const steps = stepsOf(it);
    let links = [];
    if (it.photo_paths.length) {
      const r = await supabase.storage.from('photos').createSignedUrls(it.photo_paths, 7 * 24 * 3600);
      if (!r.error && r.data) links = r.data.map(x => x.signedUrl).filter(Boolean);
    }
    const lines = [it.title.trim() || 'Team item'];
    if (it.assignee.trim()) lines.push('For: ' + it.assignee.trim());
    if (it.due_date) lines.push('Due: ' + dayLabel(it.due_date));
    if (it.details.trim()) lines.push('', it.details.trim());
    if (steps.length) lines.push('', 'Steps:', ...steps.map((x, i) => i + 1 + '. ' + x));
    if (links.length) lines.push('', links.length === 1 ? 'Photo (link works for 7 days):' : 'Photos (links work for 7 days):', ...links);
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };
  const pdf = async list => {
    track('team_share_pdf', { items: list.length });
    setErr('');
    setBusy('Making the PDF...');
    const day = niceDate(toStr(new Date()));
    const one = list.length === 1;
    const msg = await shareTeamPdf({ supabase, items: list, dayLabel, title: one ? list[0].title || 'Team item' : 'Team list', fileName: (one ? list[0].title || 'Team item' : 'Team list') + ' ' + day });
    setBusy('');
    if (!msg) return;
    // No PDF: share it as text instead.
    track('team_share');
    const text = list.map(it => [it.title || 'Team item', it.assignee ? 'For: ' + it.assignee : '', it.due_date ? 'Due: ' + dayLabel(it.due_date) : '', it.details || '', ...stepsOf(it).map((x, i) => i + 1 + '. ' + x)].filter(Boolean).join('\n')).join('\n\n');
    Share.share({ message: text }).catch(() => setErr(msg));
  };
  const pdfOne = async () => {
    const it = (await save()) || ed;
    pdf([it]);
  };
  const toggleDone = async it => {
    const next = { ...it, status: it.status === 'done' ? 'open' : 'done' };
    if (ed) setEd(next);
    const r = await supabase.from('life_team_items').update({ status: next.status, updated_at: new Date().toISOString() }).eq('id', it.id);
    if (r.error) setErr('Could not save: ' + r.error.message);
    if (!ed) load();
  };
  const remove = async row => {
    const it = row && row.id ? row : ed;
    if (ed) setEd(null);
    if (!it.id) return;
    setItems(c => c.filter(x => x.id !== it.id));
    deleteLater({
      id: it.id,
      title: it.title,
      what: 'Team item',
      undo: load,
      run: async () => {
        const r = await softDelete(supabase, 'life_team_items', it.id);
        if (r.error) setErr('Could not delete: ' + r.error.message);
      },
    });
  };

  const chip = (label, on, onPress) => (
    <Pressable key={label} onPress={onPress} accessibilityRole='button' accessibilityState={{ selected: on }} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginRight: 6, marginTop: 6, backgroundColor: on ? '#345249' : '#1d1f22', borderWidth: 1, borderColor: on ? '#78e2c3' : '#42464d' }}>
      <Text style={{ color: on ? '#78e2c3' : '#d2d6dc', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
  const label = t => <Text style={[s.small, { marginTop: 12, marginBottom: 4 }]}>{t}</Text>;

  const editor = () => {
    const t = toStr(new Date());
    const steps = stepsOf(ed);
    const picks = [null, t, addDays(t, 1), addDays(t, 2), addDays(t, 7)];
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Pressable onPress={back} accessibilityRole='button' hitSlop={8} style={{ paddingVertical: 8, paddingRight: 12 }}>
            <Text style={{ color: '#78e2c3', fontSize: 17 }}>{'\u2039 Team list'}</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          {!!ed.id && <Btn label={ed.status === 'done' ? 'Reopen' : 'Mark done'} color='#d2d6dc' onPress={() => toggleDone(ed)} />}
        </View>
        <Input style={[s.input, { fontSize: 18, fontWeight: '700' }]} placeholder='What needs doing? (for example, Fix the back fence)' placeholderTextColor='#b2b8c1' value={ed.title} onChangeText={v => upd({ title: v })} />
        <Input style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline placeholder='Write what you want done, how you want it, anything to watch out for.' placeholderTextColor='#b2b8c1' value={ed.details} onChangeText={v => upd({ details: v })} />
        <Input style={s.input} placeholder='Who is doing it? (optional)' placeholderTextColor='#b2b8c1' value={ed.assignee} onChangeText={v => upd({ assignee: v })} />
        {label('Due')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{picks.map(d => chip(d === addDays(t, 7) ? 'Next week' : dayLabel(d), ed.due_date === d, () => upd({ due_date: d })))}</View>
        {!!ed.due_date && picks.indexOf(ed.due_date) < 0 && <Text style={[s.small, { marginTop: 6 }]}>{'Due ' + dayLabel(ed.due_date)}</Text>}

        {label('Photos')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {ed.photo_paths.map(p => (
            <View key={p} style={{ marginRight: 8, marginBottom: 8 }}>
              <Pressable onPress={() => urls[p] && setMarkP(p)} onLongPress={() => holdMenu('Photo', [urls[p] && { label: 'Mark up', onPress: () => setMarkP(p) }, { label: 'Remove photo', danger: true, onPress: () => dropPhoto(p) }])} delayLongPress={400} accessibilityRole='button' accessibilityLabel='Mark up this photo' accessibilityHint='Press and hold for more'>
                {urls[p] ? <Image source={{ uri: urls[p] }} style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#1d1f22' }} /> : <View style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#1d1f22' }} />}
                <View style={{ position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: '#0000008c' }}>
                  <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>Mark up</Text>
                </View>
              </Pressable>
              <Pressable onPress={() => dropPhoto(p)} accessibilityRole='button' accessibilityLabel='Remove this photo' hitSlop={6} style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: '#0000008c', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>{'\u00d7'}</Text>
              </Pressable>
            </View>
          ))}
        </View>
        <View style={s.row}>
          <Btn label='Take photo' color='#d2d6dc' disabled={!!busy} onPress={() => addPhoto(true)} />
          <Btn label='Choose photo' color='#d2d6dc' disabled={!!busy} onPress={() => addPhoto(false)} />
        </View>

        {label('Steps for the team')}
        {steps.length > 0 ? steps.map((x, i) => (
          <View key={i} style={{ flexDirection: 'row', marginBottom: 6 }}>
            <Text style={[s.body, { width: 26, color: '#78e2c3', fontWeight: '700' }]}>{i + 1 + '.'}</Text>
            <Text style={[s.body, { flex: 1 }]}>{x}</Text>
          </View>
        )) : <Text style={s.muted}>Tap Make it clear and the AI turns your writing and photos into short numbered steps.</Text>}
        <View style={[s.row, { marginTop: 10 }]}>
          <Btn solid label={steps.length ? 'Redo the steps' : 'Make it clear'} disabled={!!busy} onPress={makeClear} />
          <Btn solid label='Share' disabled={!!busy} a11y='Share with your team as a PDF, for example by text message or AirDrop' onPress={pdfOne} />
        </View>
        <Markup visible={!!markP} uri={markP ? urls[markP] || '' : ''} onCancel={() => setMarkP(null)} onDone={u => saveMarked(markP, u)} />
        {!!ed.id && (
          <View style={[s.row, { marginTop: 18 }]}>
            <Btn label='Delete' color='#ff8a8a' onPress={remove} />
          </View>
        )}
      </View>
    );
  };

  const listView = () => {
    const openL = items.filter(x => x.status !== 'done');
    const doneL = items.filter(x => x.status === 'done');
    const row = it => (
      <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#36393f', borderRadius: 14, marginBottom: 8, paddingLeft: 4 }}>
        <Pressable onPress={() => toggleDone(it)} accessibilityRole='checkbox' accessibilityState={{ checked: it.status === 'done' }} accessibilityLabel={it.title} hitSlop={6} style={{ width: 44, height: 56, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#ffd180', backgroundColor: it.status === 'done' ? '#ffd180' : 'transparent' }} />
        </Pressable>
        <Pressable onPress={() => open(it)} onLongPress={() => holdMenu(it.title, [{ label: it.status === 'done' ? 'Reopen' : 'Mark done', onPress: () => toggleDone(it) }, { label: 'Edit', onPress: () => open(it) }, { label: 'Share', onPress: () => pdf([it]) }, { label: 'Delete', danger: true, onPress: () => remove(it) }])} delayLongPress={400} accessibilityRole='button' accessibilityHint='Press and hold for more' style={{ flex: 1, paddingVertical: 10, paddingRight: 14 }}>
          <Text style={[s.body, { fontSize: 17 }, it.status === 'done' && { color: '#b1b7c0', textDecorationLine: 'line-through' }]} numberOfLines={1}>{it.title}</Text>
          <Text style={s.small} numberOfLines={1}>{[it.assignee, it.due_date ? 'Due ' + dayLabel(it.due_date) : '', (it.photo_paths || []).length ? (it.photo_paths.length === 1 ? '1 photo' : it.photo_paths.length + ' photos') : '', it.ai_steps ? stepsOf(it).length + ' steps' : ''].filter(Boolean).join(' \u00b7 ') || 'Tap to add details'}</Text>
        </Pressable>
      </View>
    );
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Text style={[s.cardTitle, { flex: 1, marginBottom: 0 }]}>Team list</Text>
          {openL.length > 0 && <Btn label='Share' color='#7ab8ff' disabled={!!busy} a11y='Share the open list as a PDF' onPress={() => pdf(openL)} />}
          <Btn solid label={inline ? '+ New work item' : '+ New'} disabled={missing} onPress={() => open(blank(''))} />
        </View>
        {!inline && !!busy && <Text style={[s.small, { marginBottom: 6 }]}>{busy}</Text>}
        {!inline && !!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{err}</Text>}
        <Text style={[s.small, { marginBottom: 10 }]}>Work for your team: write it, add photos, let the AI make clear steps, then share it.</Text>
        {missing && <Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>{NEEDS_DB}</Text>}
        {ready && !missing && items.length === 0 && <Text style={s.muted}>{'Nothing yet. Tap ' + (inline ? '+ New work item' : '+ New') + ', or type "for the team: ..." in the bar.'}</Text>}
        {openL.map(row)}
        {doneL.length > 0 && <Text style={[s.small, { marginTop: 10, marginBottom: 6 }]}>{'Done (' + doneL.length + ')'}</Text>}
        {doneL.map(row)}
      </View>
    );
  };

  if (inline) {
    return (
      <View>
        {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
        {!!busy && <Text style={[s.small, { color: '#78e2c3', marginBottom: 8 }]}>{busy}</Text>}
        {ed ? (missing ? <View><Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>{NEEDS_DB}</Text>{editor()}</View> : editor()) : listView()}
      </View>
    );
  }
  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={close}>
      <View style={s.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 0.12 }} onPress={close} accessibilityRole='button' accessibilityLabel='Close Team list' />
          <SwipeSheet onClose={close}>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 34 }} keyboardShouldPersistTaps='handled'>
              {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
              {!!busy && <Text style={[s.small, { color: '#78e2c3', marginBottom: 8 }]}>{busy}</Text>}
              {ed ? (missing ? <View><Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>{NEEDS_DB}</Text>{editor()}</View> : editor()) : listView()}
            </ScrollView>
            <View style={{ paddingBottom: 12 }}><LaterBar /></View>
          </SwipeSheet>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
