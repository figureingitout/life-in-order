import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Image, KeyboardAvoidingView, Platform, Share } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { s } from './styles';
import { Btn, Input } from './ui';
import SwipeSheet from './SwipeSheet';
import { deleteLater, notGone, LaterBar } from './later';
import { softDelete, undelete } from './RecentlyDeleted';
import { track, photoStep } from './track';
import { callAI, AI_OFF } from './ai';
import { toStr, addDays, niceDate, WEEKDAYS } from './util';
import { shareReport, statusKey, STATUS_LABEL } from './teamPdf';
import Markup from './Markup';
import { holdMenu, openMenu } from './HoldMenu';
import { DotsBtn } from './MenuList';
import { shrinkPhoto } from './shrink';
import { useEdgeBack } from './EdgeBack';

// The Team page is a punch list: jobs (a site or project), each with punch items.
// Walk a site, snap each thing that needs fixing, mark it up, then share a PDF report.

const EXTS = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
const NEEDS_DB = 'The punch list needs a one-time database update before it can save. Ask for it to be applied.';
const isMissing = e => /life_team_items|life_team_jobs|job_id|does not exist|schema cache|42P01|42703|PGRST20[45]/i.test(String((e && (e.message || e.code)) || ''));
const STATUSES = [
  { k: 'open', c: '#ffd180' },
  { k: 'in_progress', c: '#7ab8ff' },
  { k: 'done', c: '#78e2c3' },
  { k: 'verified', c: '#c9a7ff' },
];
const stColor = v => (STATUSES.find(x => x.k === statusKey(v)) || STATUSES[0]).c;
const nextStatus = v => STATUSES[(STATUSES.findIndex(x => x.k === statusKey(v)) + 1) % STATUSES.length].k;
const isOpen = it => ['open', 'in_progress'].indexOf(statusKey(it.status)) >= 0;
const PRI = [
  { k: 'low', label: 'Low', c: '#7ab8ff' },
  { k: 'medium', label: 'Medium', c: '#ffd180' },
  { k: 'high', label: 'High', c: '#ff8a8a' },
];
const priOf = k => PRI.find(x => x.k === k);
const NO_JOB = 'none';
const dayLabel = ds => {
  const t = toStr(new Date());
  if (!ds) return 'No date';
  if (ds === t) return 'Today';
  if (ds === addDays(t, 1)) return 'Tomorrow';
  const d = new Date(ds + 'T12:00:00');
  return WEEKDAYS[d.getDay()].slice(0, 3) + ', ' + niceDate(ds);
};
const stepsOf = it => String(it.ai_steps || '').split('\n').map(x => x.trim()).filter(Boolean);
const distinct = list => {
  const out = [];
  list.forEach(v => {
    const t = String(v || '').trim();
    if (t && !out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t);
  });
  return out;
};

// inline: shown as a page of Today instead of a sheet.
export default function TeamList({ visible, onClose, supabase, userId, geminiKey, req, inline }) {
  const [jobs, setJobs] = useState([]);
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [jobKey, setJobKey] = useState(''); // '' = the jobs list, NO_JOB = items not in a job, or a job id
  const [jobEd, setJobEd] = useState(null); // the job being edited
  const [ed, setEd] = useState(null); // the item being edited
  const [markP, setMarkP] = useState(null); // a saved photo being marked up
  const [shot, setShot] = useState(null); // a new walk-through photo waiting for markup
  const [more, setMore] = useState(false); // show the AI steps part of the editor
  const [fStatus, setFStatus] = useState('all');
  const [fWho, setFWho] = useState('');
  const [fWhere, setFWhere] = useState('');
  const [urls, setUrls] = useState({});
  const saved = useRef('');
  const lastLoc = useRef('');

  const liveJobs = notGone(jobs);
  const keyOf = it => (it.job_id && liveJobs.some(j => j.id === it.job_id) ? it.job_id : NO_JOB);
  const job = jobKey && jobKey !== NO_JOB ? liveJobs.find(j => j.id === jobKey) || null : null;
  const jobName = k => (k === NO_JOB ? 'Running list' : (liveJobs.find(j => j.id === k) || {}).name || 'Job');
  const inJob = k => items.filter(it => keyOf(it) === k);
  const numbers = k => {
    const n = {};
    inJob(k).forEach((it, i) => { n[it.id] = i + 1; });
    return n;
  };

  const load = async () => {
    const [ir, jr] = await Promise.all([
      supabase.from('life_team_items').select('*').is('deleted_at', null).order('created_at', { ascending: true }),
      supabase.from('life_team_jobs').select('*').is('deleted_at', null).order('updated_at', { ascending: false }),
    ]);
    setReady(true);
    const e = ir.error || jr.error;
    if (e) {
      if (isMissing(e)) setMissing(true);
      else setErr('Could not load the punch list: ' + e.message);
      return;
    }
    setMissing(false);
    setItems(notGone(ir.data));
    setJobs(jr.data || []);
    sign((ir.data || []).map(it => (it.photo_paths || [])[0]).filter(Boolean));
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
    const need = (paths || []).filter(p => p && !urls[p]);
    if (!need.length) return;
    const r = await supabase.storage.from('photos').createSignedUrls(need, 3600);
    if (r.error || !r.data) return;
    setUrls(u => {
      const n = { ...u };
      r.data.forEach(x => { if (x.signedUrl) n[x.path] = x.signedUrl; });
      return n;
    });
  };
  const blank = text => ({ id: null, title: text || '', details: '', assignee: '', due_date: null, status: 'open', photo_paths: [], ai_steps: '', job_id: jobKey && jobKey !== NO_JOB ? jobKey : null, location: lastLoc.current, priority: null });
  const open = it => {
    const x = { ...blank(), ...it, details: it.details || '', assignee: it.assignee || '', ai_steps: it.ai_steps || '', photo_paths: it.photo_paths || [], location: it.location || '', status: statusKey(it.status) };
    saved.current = JSON.stringify(x);
    setMore(!!x.ai_steps);
    setEd(x);
    sign(x.photo_paths);
  };
  const upd = p => setEd(x => ({ ...x, ...p }));

  // Saves the open item. Returns it with its id, or null. force: save even when it is empty.
  const save = async (x, force) => {
    const it = x || ed;
    if (!it) return null;
    if (!force && !it.title.trim() && !it.details.trim() && !it.photo_paths.length) return it;
    if (it.id && JSON.stringify(it) === saved.current) return it;
    const row = {
      title: it.title.trim() || 'Punch item',
      details: it.details.trim() || null,
      assignee: it.assignee.trim() || null,
      due_date: it.due_date,
      status: statusKey(it.status),
      photo_paths: it.photo_paths,
      ai_steps: it.ai_steps || null,
      job_id: it.job_id || null,
      location: (it.location || '').trim().slice(0, 120) || null,
      priority: it.priority || null,
      updated_at: new Date().toISOString(),
    };
    const r = it.id ? await supabase.from('life_team_items').update(row).eq('id', it.id).select().single() : await supabase.from('life_team_items').insert(row).select().single();
    if (r.error) {
      if (isMissing(r.error)) setMissing(true);
      else setErr('Could not save: ' + r.error.message);
      return null;
    }
    if (!it.id) track('team_item_add', { job: !!it.job_id });
    if (row.location) lastLoc.current = row.location;
    const out = { ...it, id: r.data.id };
    saved.current = JSON.stringify(out);
    setItems(c => (c.some(y => y.id === r.data.id) ? c.map(y => (y.id === r.data.id ? r.data : y)) : c.concat(r.data)));
    setEd(e => (e ? { ...e, id: r.data.id } : e));
    return out;
  };
  const back = async () => {
    const ok = await save();
    if (ok === null && !missing) return;
    setEd(null);
    load();
  };
  // Swipe from the left edge goes back one step: item, then job, then the list of jobs.
  useEdgeBack(!!visible && !!inline && !!(ed || jobEd || jobKey), () => (ed ? back() : jobEd ? setJobEd(null) : setJobKey('')));
  const close = async () => {
    if (ed) await save();
    setEd(null);
    onClose();
  };

  const upload = async (it, uri, ext) => {
    const e = EXTS[ext] ? ext : 'jpg';
    const buf = await (await fetch(uri)).arrayBuffer();
    const path = userId + '/team/' + it.id + '-' + Date.now() + '.' + e;
    const up = await supabase.storage.from('photos').upload(path, buf, { contentType: EXTS[e], upsert: true });
    if (up.error) throw new Error(up.error.message);
    setUrls(u => ({ ...u, [path]: uri }));
    return path;
  };
  const pick = async camera => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErr('Permission is off. Turn it on in Settings > Life In Order.');
      return null;
    }
    const got = camera ? await ImagePicker.launchCameraAsync({ quality: 0.6 }) : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
    if (got.canceled || !got.assets || !got.assets[0]) return null;
    return shrinkPhoto(got.assets[0]);
  };

  const addPhoto = async camera => {
    setErr('');
    try {
      const a = await pick(camera);
      if (!a) return;
      setBusy('Uploading the photo...');
      const it = await save(ed, true);
      if (!it || !it.id) return setBusy('');
      const path = await upload(it, a.uri, String(a.uri || '').split('?')[0].split('.').pop().toLowerCase());
      const next = { ...it, photo_paths: it.photo_paths.concat(path) };
      setEd(next);
      await save(next);
    } catch (e) {
      setErr('Upload failed: ' + String((e && e.message) || e));
    }
    setBusy('');
  };

  // Walk-through: take a photo, mark it up, then fill in the quick fields.
  const walk = async () => {
    setErr('');
    if (ed) {
      const ok = await save();
      if (ok === null && !missing) return;
    }
    let a = null;
    try {
      a = await pick(true);
    } catch (e) {
      a = null;
    }
    if (!a) {
      open(blank(''));
      return;
    }
    setEd(null);
    photoStep('team_camera_back');
    // Open the markup once the camera has closed. A plain timer: waiting for "interactions to finish" could wait forever.
    setTimeout(() => setShot(a.uri), 700);
  };
  const finishShot = async uri => {
    setShot(null);
    if (!uri) return;
    setErr('');
    setBusy('Saving the photo...');
    try {
      const it = await save(blank(''), true);
      if (!it || !it.id) return setBusy('');
      const path = await upload(it, uri, 'jpg');
      const next = { ...it, photo_paths: [path] };
      open(next);
      await save(next);
      track('team_walk_photo');
    } catch (e) {
      setErr('Could not save the photo: ' + String((e && e.message) || e));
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
    if (!ed.title.trim() && !ed.details.trim() && !ed.photo_paths.length) return setErr('Write what needs doing, or add a photo, first.');
    setBusy('Writing clear steps...');
    const opts = { body: { mode: 'team', text: [ed.title, ed.location ? 'Location: ' + ed.location : '', ed.details].filter(x => x && x.trim()).join('\n'), photo_paths: ed.photo_paths, assignee: ed.assignee || null, today: toStr(new Date()) } };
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

  // A PDF report: the whole job, one person's items, or one item.
  const report = async (list, { title, sub, k }) => {
    track('team_share_pdf', { items: list.length, who: !!sub });
    setErr('');
    setBusy('Making the report...');
    const day = niceDate(toStr(new Date()));
    const j = k && k !== NO_JOB ? liveJobs.find(x => x.id === k) : null;
    const msg = await shareReport({ supabase, items: list, title, sub, job: j, dayLabel, nums: k ? numbers(k) : null, fileName: [title, sub, day].filter(Boolean).join(' ') });
    setBusy('');
    if (!msg) return;
    // No PDF: share it as text instead.
    const text = [title + (sub ? ' - ' + sub : '')].concat(list.map(it => [(it.location ? it.location + ': ' : '') + (it.title || 'Punch item'), 'Status: ' + STATUS_LABEL[statusKey(it.status)], it.assignee ? 'For: ' + it.assignee : '', it.due_date ? 'Due: ' + dayLabel(it.due_date) : '', it.details || ''].filter(Boolean).join('\n'))).join('\n\n');
    Share.share({ message: text }).catch(() => setErr(msg));
  };
  const reportMenu = k => {
    const list = inJob(k);
    if (!list.length) return setErr('Add an item first, then share the report.');
    const who = distinct(list.map(x => x.assignee));
    const name = jobName(k);
    const opts = [{ label: 'Whole job', onPress: () => report(list, { title: name, k }) }];
    if (list.some(isOpen) && list.some(x => !isOpen(x))) opts.push({ label: 'Only unfinished items', onPress: () => report(list.filter(isOpen), { title: name, sub: 'Unfinished items', k }) });
    who.forEach(w => opts.push({ label: 'Just ' + w + "'s items", onPress: () => report(list.filter(x => String(x.assignee || '').trim().toLowerCase() === w.toLowerCase()), { title: name, sub: 'For ' + w, k }) }));
    if (opts.length === 1) return opts[0].onPress();
    holdMenu('Share a report', opts);
  };
  const shareOne = async () => {
    const it = (await save()) || ed;
    const k = keyOf(it);
    report([it], { title: it.title || 'Punch item', sub: k === NO_JOB ? '' : jobName(k), k });
  };

  const setStatus = async (it, st) => {
    const next = { ...it, status: st };
    if (ed && ed.id === it.id) setEd(next);
    setItems(c => c.map(x => (x.id === it.id ? { ...x, status: st } : x)));
    const r = await supabase.from('life_team_items').update({ status: st, updated_at: new Date().toISOString() }).eq('id', it.id);
    if (r.error) {
      setErr('Could not save: ' + r.error.message);
      load();
    }
  };
  const remove = async row => {
    const it = row && row.id ? row : ed;
    if (ed) setEd(null);
    if (!it.id) return;
    setItems(c => c.filter(x => x.id !== it.id));
    deleteLater({
      id: it.id,
      title: it.title,
      what: 'punch item',
      undo: load,
      run: async () => {
        const r = await softDelete(supabase, 'life_team_items', it.id);
        if (r.error) setErr('Could not delete: ' + r.error.message);
      },
    });
  };

  // Jobs
  const saveJob = async () => {
    const j = jobEd;
    if (!j.name.trim()) return setErr('Give the job a name first.');
    setErr('');
    const row = { name: j.name.trim().slice(0, 200), address: j.address.trim().slice(0, 300) || null, client: j.client.trim().slice(0, 200) || null, updated_at: new Date().toISOString() };
    const r = j.id ? await supabase.from('life_team_jobs').update(row).eq('id', j.id).select().single() : await supabase.from('life_team_jobs').insert(row).select().single();
    if (r.error) {
      if (isMissing(r.error)) setMissing(true);
      else setErr('Could not save the job: ' + r.error.message);
      return;
    }
    if (!j.id) track('team_job_add');
    setJobs(c => [r.data].concat(c.filter(x => x.id !== r.data.id)));
    setJobEd(null);
    openJob(r.data.id);
  };
  const removeJob = j => {
    setJobEd(null);
    setJobKey('');
    setJobs(c => c.filter(x => x.id !== j.id));
    deleteLater({
      id: j.id,
      title: j.name,
      what: 'job',
      undo: load,
      run: async () => {
        const r = await softDelete(supabase, 'life_team_jobs', j.id);
        if (r.error) {
          setErr('Could not delete the job: ' + r.error.message);
          undelete(supabase, 'life_team_jobs', j.id);
        }
      },
    });
  };
  const openJob = k => {
    setFStatus('all');
    setFWho('');
    setFWhere('');
    lastLoc.current = '';
    setJobKey(k);
  };

  const chip = (label, on, onPress, color, key) => (
    <Pressable key={key || label} onPress={onPress} accessibilityRole='button' accessibilityState={{ selected: on }} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginRight: 6, marginTop: 6, backgroundColor: on ? '#345249' : '#1d1f22', borderWidth: 1, borderColor: on ? color || '#78e2c3' : '#42464d' }}>
      <Text style={{ color: on ? color || '#78e2c3' : '#d2d6dc', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
  const statusPill = (it, big) => {
    const st = statusKey(it.status);
    const c = stColor(st);
    return (
      <Pressable onPress={() => setStatus(it, nextStatus(st))} accessibilityRole='button' accessibilityLabel={'Status ' + STATUS_LABEL[st] + '. Tap to change to ' + STATUS_LABEL[nextStatus(st)]} hitSlop={8} style={{ paddingHorizontal: big ? 14 : 10, paddingVertical: big ? 8 : 5, borderRadius: 20, borderWidth: 1.5, borderColor: c, backgroundColor: '#1d1f22' }}>
        <Text style={{ color: c, fontSize: big ? 15 : 13, fontWeight: '700' }}>{STATUS_LABEL[st]}</Text>
      </Pressable>
    );
  };
  const label = t => <Text style={[s.small, { marginTop: 14, marginBottom: 2 }]}>{t}</Text>;
  const backLink = (text, onPress) => (
    <Pressable onPress={onPress} accessibilityRole='button' hitSlop={8} style={{ paddingVertical: 8, paddingRight: 12, flexShrink: 1 }}>
      <Text style={{ color: '#78e2c3', fontSize: 17 }} numberOfLines={1}>{'‹ ' + text}</Text>
    </Pressable>
  );

  const editor = () => {
    const t = toStr(new Date());
    const steps = stepsOf(ed);
    const picks = [null, t, addDays(t, 1), addDays(t, 2), addDays(t, 7)];
    const k = keyOf(ed);
    const here = inJob(k);
    const locs = distinct(here.slice().reverse().map(x => x.location)).slice(0, 8);
    const people = distinct(items.slice().reverse().map(x => x.assignee)).slice(0, 8);
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          {backLink(jobKey ? jobName(jobKey) : 'Jobs', back)}
          <View style={{ flex: 1 }} />
          {!!ed.id && statusPill(ed, true)}
        </View>
        <Input style={[s.input, { fontSize: 18, fontWeight: '700' }]} placeholder='What needs fixing? (for example, Touch up paint by door)' placeholderTextColor='#b2b8c1' value={ed.title} onChangeText={v => upd({ title: v })} />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
          {ed.photo_paths.map(p => (
            <View key={p} style={{ marginRight: 8, marginBottom: 8 }}>
              <Pressable onPress={() => urls[p] && setMarkP(p)} onLongPress={() => holdMenu('Photo', [urls[p] && { label: 'Mark up', onPress: () => setMarkP(p) }, { label: 'Remove photo', danger: true, onPress: () => dropPhoto(p) }])} delayLongPress={400} accessibilityRole='button' accessibilityLabel='Mark up this photo' accessibilityHint='Press and hold for more'>
                {urls[p] ? <Image source={{ uri: urls[p] }} style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#1d1f22' }} /> : <View style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#1d1f22' }} />}
                <View style={{ position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: '#0000008c' }}>
                  <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '700' }}>Mark up</Text>
                </View>
              </Pressable>
              <Pressable onPress={() => dropPhoto(p)} accessibilityRole='button' accessibilityLabel='Remove this photo' hitSlop={6} style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 13, backgroundColor: '#0000008c', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>{'×'}</Text>
              </Pressable>
            </View>
          ))}
        </View>
        <View style={s.row}>
          <Btn label='Take photo' color='#d2d6dc' disabled={!!busy} onPress={() => addPhoto(true)} />
          <Btn label='Choose photo' color='#d2d6dc' disabled={!!busy} onPress={() => addPhoto(false)} />
        </View>

        {label('Where')}
        <Input style={s.input} placeholder='Location (for example, Kitchen, Unit 4, North wall)' placeholderTextColor='#b2b8c1' value={ed.location} onChangeText={v => upd({ location: v })} />
        {locs.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -4 }}>{locs.map(v => chip(v, ed.location.trim().toLowerCase() === v.toLowerCase(), () => upd({ location: v })))}</View>}

        {label('Who')}
        <Input style={s.input} placeholder='Who is fixing it? (optional)' placeholderTextColor='#b2b8c1' value={ed.assignee} onChangeText={v => upd({ assignee: v })} />
        {people.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -4 }}>{people.map(v => chip(v, ed.assignee.trim().toLowerCase() === v.toLowerCase(), () => upd({ assignee: v })))}</View>}

        {label('Priority')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {chip('None', !ed.priority, () => upd({ priority: null }))}
          {PRI.map(p => chip(p.label, ed.priority === p.k, () => upd({ priority: p.k }), p.c))}
        </View>

        {label('Status')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{STATUSES.map(x => chip(STATUS_LABEL[x.k], statusKey(ed.status) === x.k, () => upd({ status: x.k }), x.c))}</View>

        {label('Due')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{picks.map(d => chip(d === addDays(t, 7) ? 'Next week' : dayLabel(d), ed.due_date === d, () => upd({ due_date: d }), null, 'd' + d))}</View>
        {!!ed.due_date && picks.indexOf(ed.due_date) < 0 && <Text style={[s.small, { marginTop: 6 }]}>{'Due ' + dayLabel(ed.due_date)}</Text>}

        {label('Notes')}
        <Input style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]} multiline placeholder='Anything else: how to fix it, what to watch out for.' placeholderTextColor='#b2b8c1' value={ed.details} onChangeText={v => upd({ details: v })} />

        {liveJobs.length > 0 && label('Job')}
        {liveJobs.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {liveJobs.map(j => chip(j.name, ed.job_id === j.id, () => upd({ job_id: j.id }), null, j.id))}
            {chip('Running list', keyOf(ed) === NO_JOB, () => upd({ job_id: null }), null, NO_JOB)}
          </View>
        )}

        {more ? (
          <View>
            {label('Steps for the team (AI)')}
            {steps.length > 0 ? steps.map((x, i) => (
              <View key={i} style={{ flexDirection: 'row', marginBottom: 6 }}>
                <Text style={[s.body, { width: 26, color: '#78e2c3', fontWeight: '700' }]}>{i + 1 + '.'}</Text>
                <Text style={[s.body, { flex: 1 }]}>{x}</Text>
              </View>
            )) : <Text style={s.muted}>The AI turns your writing and photos into short numbered steps.</Text>}
            <View style={[s.row, { marginTop: 6 }]}>
              <Btn label={steps.length ? 'Redo the steps' : 'Write steps with AI'} color='#d2d6dc' disabled={!!busy} onPress={makeClear} />
            </View>
          </View>
        ) : (
          <View style={[s.row, { marginTop: 10 }]}>
            <Btn label='AI steps (optional)' color='#d2d6dc' onPress={() => setMore(true)} />
          </View>
        )}

        <View style={[s.row, { marginTop: 14 }]}>
          <Btn solid label='Save + next item' disabled={!!busy} a11y='Save this item and take a photo of the next one' onPress={walk} />
          <Btn label='Share' color='#7ab8ff' disabled={!!busy} a11y='Share this item as a PDF' onPress={shareOne} />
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

  const jobEditor = () => (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>{backLink(jobEd.id ? jobEd.name || 'Job' : 'Jobs', () => setJobEd(null))}</View>
      <Text style={[s.cardTitle, { marginBottom: 6 }]}>{jobEd.id ? 'Edit' : 'New job or list'}</Text>
      {!jobEd.id && <Text style={[s.small, { marginBottom: 8 }]}>For a plain list, just give it a name.</Text>}
      <Input style={[s.input, { fontSize: 18, fontWeight: '700' }]} placeholder='Name (for example, Smith kitchen remodel)' placeholderTextColor='#b2b8c1' value={jobEd.name} onChangeText={v => setJobEd(j => ({ ...j, name: v }))} />
      <Input style={s.input} placeholder='Address (optional)' placeholderTextColor='#b2b8c1' value={jobEd.address} onChangeText={v => setJobEd(j => ({ ...j, address: v }))} />
      <Input style={s.input} placeholder='Client (optional)' placeholderTextColor='#b2b8c1' value={jobEd.client} onChangeText={v => setJobEd(j => ({ ...j, client: v }))} />
      <View style={[s.row, { marginTop: 8 }]}>
        <Btn solid label={jobEd.id ? 'Save' : 'Create'} onPress={saveJob} />
        {!!jobEd.id && <Btn label='Delete' color='#ff8a8a' onPress={() => removeJob(jobEd)} />}
      </View>
      {!!jobEd.id && <Text style={[s.small, { marginTop: 10 }]}>Deleting it keeps its items. They move to the Running list.</Text>}
    </View>
  );

  const countLine = list => {
    const c = { open: 0, in_progress: 0, done: 0, verified: 0 };
    list.forEach(it => { c[statusKey(it.status)] += 1; });
    return STATUSES.filter(x => c[x.k]).map(x => c[x.k] + ' ' + STATUS_LABEL[x.k].toLowerCase()).join(' · ') || 'No items yet';
  };

  const jobsView = () => {
    const loose = inJob(NO_JOB);
    const card = (k, name, sub, list, j) => (
      <Pressable key={k} onPress={() => openJob(k)} onLongPress={() => holdMenu(name, [{ label: 'Open', onPress: () => openJob(k) }, list.length > 0 && { label: 'Share report', onPress: () => reportMenu(k) }, j && { label: 'Edit job', onPress: () => setJobEd({ id: j.id, name: j.name || '', address: j.address || '', client: j.client || '' }) }, j && { label: 'Delete job', danger: true, onPress: () => removeJob(j) }])} delayLongPress={400} accessibilityRole='button' accessibilityHint='Press and hold for more' style={{ backgroundColor: '#36393f', borderRadius: 14, marginBottom: 8, padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[s.body, { fontSize: 17, fontWeight: '700', flex: 1 }]} numberOfLines={1}>{name}</Text>
          {list.some(isOpen) && <View style={{ minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, backgroundColor: '#ffd180', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#1d1f22', fontWeight: '800', fontSize: 13 }}>{list.filter(isOpen).length}</Text></View>}
        </View>
        {!!sub && <Text style={s.small} numberOfLines={1}>{sub}</Text>}
        <Text style={[s.small, { marginTop: 4 }]}>{countLine(list)}</Text>
      </Pressable>
    );
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Text style={[s.cardTitle, { flex: 1, marginBottom: 0 }]}>Punch list</Text>
          <Btn solid label='+ New list' disabled={missing} a11y='Start a new job or list' onPress={() => { setErr(''); setJobEd({ id: null, name: '', address: '', client: '' }); }} />
        </View>
        <Text style={[s.small, { marginBottom: 10 }]}>Walk a job, snap each thing that needs fixing, mark it up, then share a PDF report.</Text>
        {missing && <Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>{NEEDS_DB}</Text>}
        {!missing && card(NO_JOB, 'Running list', 'Quick things that are not part of a job', loose, null)}
        {liveJobs.map(j => card(j.id, j.name, [j.address, j.client].filter(Boolean).join(' · '), inJob(j.id), j))}
        {ready && !missing && liveJobs.length === 0 && <Text style={s.muted}>Tap + New list to start a job or a named list.</Text>}
      </View>
    );
  };

  const jobView = () => {
    const all = inJob(jobKey);
    const nums = numbers(jobKey);
    const c = { open: 0, in_progress: 0, done: 0, verified: 0 };
    all.forEach(it => { c[statusKey(it.status)] += 1; });
    const who = distinct(all.map(x => x.assignee));
    const where = distinct(all.map(x => x.location));
    const list = all.filter(it => (fStatus === 'all' || statusKey(it.status) === fStatus) && (!fWho || String(it.assignee || '').trim().toLowerCase() === fWho.toLowerCase()) && (!fWhere || String(it.location || '').trim().toLowerCase() === fWhere.toLowerCase()));
    const groups = {};
    list.forEach(it => {
      const k = String(it.location || '').trim() || 'No location';
      (groups[k] = groups[k] || []).push(it);
    });
    const keys = Object.keys(groups).sort((a, b) => (a === 'No location') - (b === 'No location') || a.localeCompare(b));
    const itemMenu = it => STATUSES.filter(x => x.k !== statusKey(it.status)).map(x => ({ label: 'Mark ' + STATUS_LABEL[x.k].toLowerCase(), onPress: () => setStatus(it, x.k) })).concat([{ label: 'Edit', onPress: () => open(it) }, { label: 'Share', onPress: () => report([it], { title: it.title || 'Punch item', sub: jobName(jobKey), k: jobKey }) }, { label: 'Delete', danger: true, onPress: () => remove(it) }]);
    const row = it => {
      const p = (it.photo_paths || [])[0];
      const pr = priOf(it.priority);
      return (
        <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#36393f', borderRadius: 14, marginBottom: 8, padding: 8 }}>
          <Pressable onPress={() => open(it)} onLongPress={() => holdMenu(it.title, itemMenu(it))} delayLongPress={400} accessibilityRole='button' accessibilityHint='Press and hold for more' style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            {p && urls[p] ? <Image source={{ uri: urls[p] }} style={{ width: 52, height: 52, borderRadius: 8, backgroundColor: '#1d1f22' }} /> : <View style={{ width: 52, height: 52, borderRadius: 8, backgroundColor: '#1d1f22', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#b3b9c2', fontSize: 13 }}>{'#' + nums[it.id]}</Text></View>}
            <View style={{ flex: 1, marginLeft: 10, marginRight: 8 }}>
              <Text style={[s.body, { fontSize: 16 }, !isOpen(it) && { color: '#b1b7c0' }]} numberOfLines={2}><Text style={{ color: '#b3b9c2' }}>{'#' + nums[it.id] + '  '}</Text>{it.title}</Text>
              {(pr || it.assignee || it.due_date) ? (
                <Text style={s.small} numberOfLines={1}>
                  {pr ? <Text style={{ color: pr.c, fontWeight: '700' }}>{pr.label + (it.assignee || it.due_date ? ' · ' : '')}</Text> : null}
                  {[it.assignee, it.due_date ? 'Due ' + dayLabel(it.due_date) : ''].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
          </Pressable>
          {statusPill(it)}
          <DotsBtn label={'More for ' + (it.title || 'this item')} onPress={() => openMenu(it.title || 'Punch item', itemMenu(it))} />
        </View>
      );
    };
    const tile = x => (
      <Pressable key={x.k} onPress={() => setFStatus(f => (f === x.k ? 'all' : x.k))} accessibilityRole='button' accessibilityState={{ selected: fStatus === x.k }} accessibilityLabel={c[x.k] + ' ' + STATUS_LABEL[x.k]} style={{ flex: 1, marginRight: 6, paddingVertical: 8, borderRadius: 12, alignItems: 'center', backgroundColor: fStatus === x.k ? '#2a2d32' : '#1d1f22', borderWidth: 1.5, borderColor: fStatus === x.k ? x.c : '#42464d' }}>
        <Text style={{ color: x.c, fontSize: 20, fontWeight: '800' }}>{c[x.k]}</Text>
        <Text style={{ color: '#d2d6dc', fontSize: 12 }} numberOfLines={1}>{STATUS_LABEL[x.k]}</Text>
      </Pressable>
    );
    const filtered = fStatus !== 'all' || fWho || fWhere;
    return (
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {backLink('Jobs', () => setJobKey(''))}
          <View style={{ flex: 1 }} />
          {job && <Btn label='Edit job' color='#d2d6dc' onPress={() => setJobEd({ id: job.id, name: job.name || '', address: job.address || '', client: job.client || '' })} />}
        </View>
        <Text style={[s.cardTitle, { marginBottom: 2 }]} numberOfLines={2}>{jobName(jobKey)}</Text>
        {job && (job.address || job.client) ? <Text style={[s.small, { marginBottom: 6 }]}>{[job.address, job.client].filter(Boolean).join(' · ')}</Text> : null}
        <View style={{ flexDirection: 'row', marginTop: 8, marginRight: -6 }}>{STATUSES.map(tile)}</View>
        <View style={[s.row, { marginTop: 10 }]}>
          <Btn solid label='+ Add item' disabled={missing || !!busy} a11y='Take a photo of something that needs fixing' onPress={walk} />
          <Btn label='+ Without photo' color='#d2d6dc' disabled={missing || !!busy} a11y='Add an item by typing' onPress={() => { setErr(''); open(blank('')); }} />
          <Btn label='Share report' color='#7ab8ff' disabled={!!busy || !all.length} a11y='Share a PDF report of this job' onPress={() => reportMenu(jobKey)} />
        </View>
        {(who.length > 1 || where.length > 1) && (
          <View style={{ marginTop: 6 }}>
            {who.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled'>{[chip('Anyone', !fWho, () => setFWho(''), null, 'w-any')].concat(who.map(w => chip(w, fWho.toLowerCase() === w.toLowerCase(), () => setFWho(w), null, 'w-' + w)))}</ScrollView>}
            {where.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps='handled'>{[chip('Everywhere', !fWhere, () => setFWhere(''), null, 'l-any')].concat(where.map(w => chip(w, fWhere.toLowerCase() === w.toLowerCase(), () => setFWhere(w), null, 'l-' + w)))}</ScrollView>}
          </View>
        )}
        {filtered ? (
          <Pressable onPress={() => { setFStatus('all'); setFWho(''); setFWhere(''); }} accessibilityRole='button' style={{ marginTop: 8 }}>
            <Text style={[s.small, { color: '#78e2c3' }]}>{'Showing ' + list.length + ' of ' + all.length + ' · Show all'}</Text>
          </Pressable>
        ) : null}
        {all.length === 0 && <Text style={[s.muted, { marginTop: 14 }]}>Nothing here yet. Tap + Add item, take a photo of what needs fixing, mark it up, and fill in where and who.</Text>}
        {keys.map(k => (
          <View key={k} style={{ marginTop: 14 }}>
            <Text style={[s.small, { marginBottom: 6, fontWeight: '700', color: '#d2d6dc' }]}>{k + '  ·  ' + groups[k].length}</Text>
            {groups[k].map(row)}
          </View>
        ))}
      </View>
    );
  };

  const body = () => {
    if (ed) return missing ? <View><Text style={[s.small, { color: '#ffd180', marginBottom: 10 }]}>{NEEDS_DB}</Text>{editor()}</View> : editor();
    if (jobEd) return jobEditor();
    if (jobKey && (jobKey === NO_JOB || job)) return jobView();
    return jobsView();
  };
  const shotEl = <Markup visible={!!shot} uri={shot || ''} cancelLabel='Skip' onCancel={() => finishShot(shot)} onDone={u => finishShot(u)} />;

  if (inline) {
    return (
      <View>
        {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
        {!!busy && <Text style={[s.small, { color: '#78e2c3', marginBottom: 8 }]}>{busy}</Text>}
        {body()}
        {shotEl}
      </View>
    );
  }
  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={close}>
      <View style={s.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 0.12 }} onPress={close} accessibilityRole='button' accessibilityLabel='Close the punch list' />
          <SwipeSheet onClose={close}>
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 34 }} keyboardShouldPersistTaps='handled'>
              {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{err}</Text>}
              {!!busy && <Text style={[s.small, { color: '#78e2c3', marginBottom: 8 }]}>{busy}</Text>}
              {body()}
            </ScrollView>
            <View style={{ paddingBottom: 12 }}><LaterBar /></View>
          </SwipeSheet>
          {shotEl}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
