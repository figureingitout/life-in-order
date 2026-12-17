import React, { useState } from 'react';
import { View, Text, Modal, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { s } from './styles';
import { Btn, Input } from './ui';
import SwipeSheet from './SwipeSheet';
import { callAI } from './ai';
import { toStr, niceDate, WEEKDAYS } from './util';
import { parseCallTranscript } from './importParse';
import { track } from './track';

const MAX = 400000;
const readFile = async uri => {
  if (Platform.OS === 'web') return (await fetch(uri)).text();
  return new File(uri).text();
};

// Brings in a transcript from a video call (Zoom, Teams, Google Meet), as a file or pasted text.
// It shows up with the recordings, and the AI writes the summary and suggestions.
export default function ImportTranscript({ supabase, geminiKey, onDone, openRef }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const parsed = text.trim() ? parseCallTranscript(text) : null;

  const close = () => {
    if (busy) return;
    setOpen(false);
    setText('');
    setErr('');
  };
  const pick = async () => {
    setErr('');
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['text/vtt', 'text/plain', 'application/x-subrip', 'text/*', 'public.plain-text', '*/*'], copyToCacheDirectory: true, multiple: false });
      if (r.canceled || !r.assets || !r.assets[0]) return;
      const f = r.assets[0];
      if (!/\.(vtt|srt|txt|text)$/i.test(String(f.name || '')) && !/^text\//.test(String(f.mimeType || ''))) return (setOpen(true), setErr('Pick a .vtt, .srt or .txt transcript. Word files are not supported yet: open it and paste the text instead.'));
      const body = await readFile(f.uri);
      if (!String(body).trim()) return (setOpen(true), setErr('That file is empty.'));
      setText(String(body).slice(0, MAX));
      setOpen(true);
    } catch (e) {
      setErr('Could not read that file: ' + String((e && e.message) || e));
      setOpen(true);
    }
  };
  const save = async () => {
    if (!parsed || !parsed.text) return setErr('Nothing to import yet. Pick a file or paste the transcript.');
    setErr('');
    setBusy('Saving...');
    const now = new Date();
    const speakers = parsed.names.filter(n => !/^speaker\s*\d+$/i.test(n)).map(n => ({ label: n, reason: 'From the transcript' }));
    const ins = await supabase
      .from('life_recordings')
      .insert({ title: 'Imported ' + niceDate(toStr(now)), audio_path: null, duration_sec: parsed.duration || null, transcript: parsed.text, status: 'done', consent_at: now.toISOString(), speakers: speakers.length ? speakers : null })
      .select('id')
      .single();
    if (ins.error) {
      setBusy('');
      return setErr('Could not save: ' + ins.error.message);
    }
    track('transcript_import', { turns: parsed.turns });
    setBusy('AI is reading it...');
    const opts = { body: { recording_id: ins.data.id, today: toStr(now), weekday: WEEKDAYS[now.getDay()], import: true } };
    if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
    let note = '';
    try {
      const r = await callAI(supabase, 'process-recording', opts);
      if (r.error || (r.data && r.data.error)) note = 'Saved. The AI could not write the summary yet.';
    } catch (e) {
      note = 'Saved. The AI could not write the summary yet.';
    }
    setBusy('');
    setOpen(false);
    setText('');
    if (onDone) onDone(note);
  };

  if (openRef) openRef.current = file => {
    // A file is picked first, then the sheet opens with it (two pop-ups at once do not open on iPhone).
    if (file) pick();
    else setOpen(true);
  };
  return (
    <View>
      {openRef ? null : <Btn label='Import transcript' color='#b3b9c2' onPress={() => setOpen(true)} />}
      <Modal visible={open} animationType='slide' transparent onRequestClose={close}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable style={{ flex: 0.1 }} onPress={close} accessibilityRole='button' accessibilityLabel='Close' />
            <SwipeSheet onClose={close}>
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps='handled'>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                  <Btn label='Cancel' color='#d2d6dc' onPress={close} />
                  <Text style={[s.cardTitle, { flex: 1, textAlign: 'center', marginBottom: 0 }]}>Import transcript</Text>
                  <Btn solid label={busy || 'Import'} disabled={!!busy || !parsed || !parsed.text} onPress={save} />
                </View>
                <Text style={s.small}>From Zoom, Teams or Google Meet. Download the transcript (.vtt, .srt or .txt) and pick it, or paste the text below.</Text>
                <View style={s.row}>
                  <Btn solid label='Pick a file' onPress={pick} />
                </View>
                <Input style={[s.input, { marginTop: 10, minHeight: 160, textAlignVertical: 'top' }]} multiline value={text} onChangeText={v => setText(v.slice(0, MAX))} placeholder={'Or paste it here, like\nBaker: Can you send the quote?\nSam: Yes, by Friday.'} placeholderTextColor='#b2b8c1' />
                {!!parsed && (
                  <Text style={[s.small, { marginTop: 8, color: parsed.turns ? '#78e2c3' : '#d2d6dc' }]}>
                    {parsed.turns ? parsed.turns + (parsed.turns === 1 ? ' part' : ' parts') + ' from ' + parsed.names.join(', ') : 'No text found.'}
                  </Text>
                )}
                {!!err && <Text style={[s.small, { marginTop: 8, color: '#ff9797' }]}>{err}</Text>}
              </ScrollView>
            </SwipeSheet>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}
