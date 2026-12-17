import React, { useState } from 'react';
import { View, Text } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Btn } from './ui';
import { callAI } from './ai';
import { toStr, WEEKDAYS } from './util';
import { track } from './track';

const MIME = { m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac', caf: 'audio/x-caf' };

// Makes a new recording from an audio file: saves it, uploads it and starts the AI. -> { id } or { err }
export const sendAudio = async ({ supabase, userId, geminiKey, uri, ext, title }) => {
  let id = null;
  try {
    const ins = await supabase.from('life_recordings').insert({ title, duration_sec: 0, consent_at: new Date().toISOString() }).select('id').single();
    if (ins.error) throw new Error(ins.error.message);
    id = ins.data.id;
    const res = await fetch(uri);
    const buf = await res.arrayBuffer();
    const path = userId + '/' + id + '.' + ext;
    const up = await supabase.storage.from('recordings').upload(path, buf, { contentType: MIME[ext] || 'audio/mp4', upsert: true });
    if (up.error) throw new Error(up.error.message);
    const u = await supabase.from('life_recordings').update({ audio_path: path, audio_bytes: buf.byteLength, status: 'queued', error: null }).eq('id', id);
    if (u.error) throw new Error(u.error.message);
    const now = new Date();
    const opts = { body: { recording_id: id, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    const r = await callAI(supabase, 'process-recording', opts);
    if (r.error || (r.data && r.data.error)) {
      const msg = (r.data && (r.data.detail || r.data.error)) || (r.error && r.error.message) || 'Could not start processing.';
      await supabase.from('life_recordings').update({ status: 'error', error: msg }).eq('id', id);
      return { id, err: 'Saved, but the AI could not write it up: ' + msg };
    }
    return { id };
  } catch (e) {
    const msg = 'Upload failed: ' + String((e && e.message) || e);
    if (id) await supabase.from('life_recordings').update({ status: 'error', error: msg }).eq('id', id);
    return { err: msg };
  }
};

export default function UploadAudio({ supabase, userId, geminiKey, onDone, startRef }) {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const run = async () => {
    if (busy) return;
    setErr('');
    try {
      const pick = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true, multiple: false });
      if (pick.canceled || !pick.assets || !pick.assets[0]) return;
      const f = pick.assets[0];
      const name = String(f.name || 'Uploaded audio');
      const ext = (name.split('.').pop() || 'm4a').toLowerCase().replace(/[^a-z0-9]/g, '') || 'm4a';
      const title = name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Uploaded audio';
      setBusy('Uploading audio...');
      track('recording_upload');
      const r = await sendAudio({ supabase, userId, geminiKey, uri: f.uri, ext, title });
      if (r.err) setErr(r.err);
    } catch (e) {
      setErr('Upload failed: ' + String((e && e.message) || e));
    }
    setBusy('');
    if (onDone) onDone();
  };

  if (startRef) startRef.current = run;
  return (
    <View>
      {startRef ? !!busy && <Text style={{ color: '#d2d6dc', fontSize: 13, marginTop: 4 }}>{busy}</Text> : <Btn label={busy || 'Upload audio'} color='#7ab8ff' onPress={run} />}
      {!!err && <Text style={{ color: '#ff9797', fontSize: 13, marginTop: 4 }}>{err}</Text>}
    </View>
  );
}
