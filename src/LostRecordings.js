import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Platform } from 'react-native';
import { Paths, Directory } from 'expo-file-system';
import { createAudioPlayer } from 'expo-audio';
import { s } from './styles';
import { Btn } from './ui';
import { sendAudio } from './UploadAudio';
import { track } from './track';

const AUDIO = /\.(m4a|mp4|aac|mp3|wav|caf|ogg|webm|flac)$/i;

// Audio files still on this phone: every recording made in the app stays in its storage after upload.
const localAudio = () => {
  const out = [];
  const walk = (dir, depth) => {
    let items = [];
    try {
      if (!dir.exists) return;
      items = dir.list();
    } catch (e) {
      return;
    }
    for (const it of items) {
      if (it instanceof Directory) {
        if (depth < 2) walk(it, depth + 1);
      } else if (AUDIO.test(it.name)) {
        let size = 0;
        let when = 0;
        try {
          size = it.size || 0;
          when = it.modificationTime || 0;
        } catch (e) {}
        if (size > 2000) out.push({ uri: it.uri, name: it.name, size, when });
      }
    }
  };
  for (const root of [Paths.cache, Paths.document]) walk(root, 0);
  return out.sort((a, b) => b.when - a.when);
};

const whenText = ms => (ms ? new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Unknown date');
const sizeText = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// Lists audio files on the phone that no saved recording uses, so a deleted one can be brought back.
export default function LostRecordings({ supabase, userId, geminiKey, onDone }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [playing, setPlaying] = useState(null);
  const player = useRef(null);
  const stop = () => {
    try {
      if (player.current) player.current.remove();
    } catch (e) {}
    player.current = null;
    setPlaying(null);
  };
  useEffect(() => stop, []);
  if (Platform.OS === 'web') return null;

  const scan = async () => {
    track('lost_recordings');
    setOpen(true);
    setMsg('');
    setList(null);
    const r = await supabase.from('life_recordings').select('audio_bytes');
    const used = new Set(((r && r.data) || []).map(x => x.audio_bytes).filter(Boolean));
    setList(localAudio().filter(f => !used.has(f.size)));
  };
  const play = f => {
    if (playing === f.uri) return stop();
    stop();
    try {
      player.current = createAudioPlayer({ uri: f.uri });
      player.current.play();
      setPlaying(f.uri);
    } catch (e) {
      setMsg('Could not play that file.');
    }
  };
  const restore = async f => {
    stop();
    setBusy(f.uri);
    setMsg('');
    const ext = (f.name.split('.').pop() || 'm4a').toLowerCase();
    const r = await sendAudio({ supabase, userId, geminiKey, uri: f.uri, ext, title: 'Restored ' + whenText(f.when) });
    setBusy('');
    if (r.err) return setMsg(r.err);
    setList(l => (l || []).filter(x => x.uri !== f.uri));
    setMsg('Restored. It is back in your recordings list, and the AI is writing it up again.');
    if (onDone) onDone();
  };

  if (!open) return <Btn label='Find lost recordings' color='#b3b9c2' onPress={scan} />;
  return (
    <View style={{ backgroundColor: '#36393f', borderRadius: 14, padding: 14, marginTop: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Text style={[s.body, { flex: 1, fontWeight: '700' }]}>Lost recordings</Text>
        <Btn label='Close' color='#d2d6dc' onPress={() => (stop(), setOpen(false))} />
      </View>
      <Text style={s.small}>Audio still saved on this phone that is not in your recordings list, such as one you deleted. Play it to check, then tap Restore.</Text>
      {list === null && <Text style={[s.muted, { marginTop: 10 }]}>Looking...</Text>}
      {list && list.length === 0 && <Text style={[s.muted, { marginTop: 10 }]}>No lost recordings on this phone. The phone may have cleared them to free up space.</Text>}
      {(list || []).map(f => (
        <View key={f.uri} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, borderTopWidth: 1, borderTopColor: '#42464d', paddingTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.body}>{whenText(f.when)}</Text>
            <Text style={s.small}>{sizeText(f.size)}</Text>
          </View>
          <Btn label={playing === f.uri ? 'Stop' : 'Play'} color='#d2d6dc' onPress={() => play(f)} />
          <Btn solid label={busy === f.uri ? 'Restoring...' : 'Restore'} disabled={!!busy} onPress={() => restore(f)} />
        </View>
      ))}
      {!!msg && <Text style={[s.small, { marginTop: 10, color: '#78e2c3' }]}>{msg}</Text>}
    </View>
  );
}
