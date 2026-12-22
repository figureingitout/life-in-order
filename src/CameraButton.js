import React, { useState, useRef } from 'react';
import { View, Text, Pressable, Modal, Image, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { s } from './styles';
import { Btn, Input } from './ui';
import { callAI } from './ai';
import { toStr, WEEKDAYS } from './util';
import { buzzPick, buzzLift } from './haptics';
import { track, photoStep } from './track';
import Markup from './Markup';
import Catch from './Catch';
import { openMenu } from './HoldMenu';
import { shrinkPhoto } from './shrink';

// The camera in the bar. Tap: take a picture, then Ask AI or Just save.
// Hold it, or tap twice quickly: see your photos.
export const savePhoto = async ({ supabase, userId, geminiKey, uri, note, read }) => {
  let id = null;
  const patch = fields => supabase.from('life_photos').update(fields).eq('id', id);
  try {
    const ins = await supabase.from('life_photos').insert({ title: 'Photo', note: String(note || '').trim().slice(0, 300) || null, secret: false, status: 'uploading' }).select('id').single();
    if (ins.error) throw new Error(ins.error.message);
    id = ins.data.id;
    const buf = await (await fetch(uri)).arrayBuffer();
    const path = userId + '/' + id + '.jpg';
    const up = await supabase.storage.from('photos').upload(path, buf, { contentType: 'image/jpeg', upsert: true });
    if (up.error) throw new Error(up.error.message);
    const u = await patch({ image_path: path, image_bytes: buf.byteLength, status: read ? 'queued' : 'done', error: null });
    if (u.error) throw new Error(u.error.message);
    track('photo_add', { from: 'bar', ai: !!read });
    if (read) {
      const now = new Date();
      const opts = { body: { photo_id: id, today: toStr(now), weekday: WEEKDAYS[now.getDay()] } };
      if (geminiKey) opts.headers = { 'x-gemini-key': geminiKey };
      // The Photos page shows the answer when it is ready.
      callAI(supabase, 'read-photo', opts).then(r => {
        if (r.error || (r.data && r.data.error)) patch({ status: 'error', error: (r.data && (r.data.detail || r.data.error)) || (r.error && r.error.message) || 'Could not read the photo.' });
      }).catch(() => {});
    }
    return { id };
  } catch (e) {
    const msg = 'Could not save the photo: ' + String((e && e.message) || e);
    if (id) await patch({ status: 'error', error: msg });
    return { err: msg };
  }
};

export default function CameraButton({ supabase, userId, geminiKey, onGallery, onSaved, inline, draft }) {
  const [shot, setShot] = useState(null); // the picture to save (marked up or not)
  const [raw, setRaw] = useState(null); // the picture just taken, while it is being marked up
  const [stage, setStage] = useState(null); // 'mark', then 'choose'
  // Marking up and the Ask AI / Just save choice share one pop-up, so no pop-up opens while another closes.
  const toChoose = uri => {
    photoStep('choose');
    setShot(uri);
    setStage('choose');
  };
  // Open the pop-up only once the camera has fully closed.
  const gotShot = uri => {
    photoStep('camera_back');
    // Whatever is typed in the bar becomes the question for this photo.
    setText((draft && draft.current ? String(draft.current) : '').slice(0, 300));
    setRaw(uri);
    // A plain timer: waiting for "interactions to finish" could wait forever and leave the screen stuck.
    setTimeout(() => { photoStep('markup_open'); setStage('mark'); }, 700);
  };
  const close = () => {
    setStage(null);
    setShot(null);
    setRaw(null);
  };
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const last = useRef(0);
  const wait = useRef(null);

  // From the photo library.
  const choose = async () => {
    setErr('');
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return onSaved({ err: 'Photo access is off. Turn it on in Settings > Life In Order.' });
      photoStep('library_open');
      const pick = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
      if (pick.canceled || !pick.assets || !pick.assets[0]) return undefined;
      gotShot((await shrinkPhoto(pick.assets[0])).uri);
    } catch (e) {
      onSaved({ err: 'Could not open your photos: ' + String((e && e.message) || e) });
    }
    return undefined;
  };
  const take = async () => {
    setErr('');
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return onSaved({ err: 'Camera access is off. Turn it on in Settings > Life In Order.' });
      photoStep('camera_open');
      const pick = await ImagePicker.launchCameraAsync({ quality: 0.6 });
      if (pick.canceled || !pick.assets || !pick.assets[0]) return undefined;
      gotShot((await shrinkPhoto(pick.assets[0])).uri);
    } catch (e) {
      // No camera (a simulator or computer): pick from the library instead.
      try {
        const pick = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
        if (pick.canceled || !pick.assets || !pick.assets[0]) return undefined;
        gotShot(pick.assets[0].uri);
      } catch (e2) {
        onSaved({ err: 'Could not open the camera: ' + String((e && e.message) || e) });
      }
    }
    return undefined;
  };
  // Tap: take a photo, choose one, or see your photos. The camera opens once the menu has closed.
  const tap = () => {
    buzzPick();
    const later = fn => () => setTimeout(fn, 450);
    const q = draft && draft.current && String(draft.current).trim();
    openMenu(q ? 'Add a photo to your question' : 'Photo', [
      { label: 'Take a photo', onPress: later(take) },
      { label: 'Choose from library', onPress: later(choose) },
      { label: 'See my photos', onPress: onGallery },
    ]);
  };
  const hold = () => {
    clearTimeout(wait.current);
    last.current = 0;
    buzzLift();
    onGallery();
  };
  const finish = async read => {
    if (busy) return;
    setErr('');
    setBusy(read ? 'Sending to the AI...' : 'Saving...');
    photoStep('save_start');
    const r = await savePhoto({ supabase, userId, geminiKey, uri: shot, note: text, read });
    setBusy('');
    if (r.err) return setErr(r.err);
    photoStep('save_done');
    const usedDraft = !!(draft && draft.current && text && String(draft.current).trim() === text.trim());
    if (usedDraft) draft.current = '';
    close();
    onSaved({ read, usedDraft });
    return undefined;
  };

  return (
    <View>
      <Pressable onPress={tap} onLongPress={hold} delayLongPress={350} accessibilityRole='button' accessibilityLabel='Camera' accessibilityHint='Tap to take or choose a photo. Press and hold to see your photos.' hitSlop={4} style={({ pressed }) => (inline ? { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 } : { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginLeft: 6, backgroundColor: '#2c2f34', opacity: pressed ? 0.6 : 1 })}>
        <Svg width={22} height={22} viewBox='0 0 24 24' color='#b3b9c2'>
          <Path d='M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z' stroke='currentColor' strokeWidth={2} fill='none' strokeLinejoin='round' />
          <Circle cx={12} cy={13} r={3.5} stroke='currentColor' strokeWidth={2} fill='none' />
        </Svg>
      </Pressable>
      <Modal visible={stage === 'mark' || (stage === 'choose' && !!shot)} animationType='slide' presentationStyle='fullScreen' onRequestClose={() => (stage === 'mark' ? toChoose(raw) : !busy && close())}>
        <Catch where='Camera' onClose={close}>
        {stage === 'mark' ? <Markup embedded visible uri={raw || ''} cancelLabel='Skip' onCancel={() => toChoose(raw)} onDone={u => toChoose(u)} /> : (
        <View style={[s.backdrop, { backgroundColor: '#111214' }]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#26282c', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 34 }}>
              {!!shot && <Image source={{ uri: shot }} style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: '#1d1f22' }} resizeMode='contain' />}
              <Input style={[s.input, { marginTop: 12 }]} value={text} onChangeText={setText} placeholder='Ask about it, or add a note (optional)' placeholderTextColor='#b2b8c1' maxLength={300} returnKeyType='done' />
              {!!err && <Text style={[s.small, { color: '#ff9797', marginTop: 6 }]}>{err}</Text>}
              {busy ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
                  <ActivityIndicator color='#78e2c3' />
                  <Text style={[s.small, { marginLeft: 10 }]}>{busy}</Text>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
                  <Btn label='Cancel' color='#d2d6dc' onPress={close} />
                  <View style={{ flex: 1 }} />
                  <Btn label='Just save' color='#b3b9c2' onPress={() => finish(false)} />
                  <Btn solid label='Ask AI' a11y='Save it and have the AI read it' onPress={() => finish(true)} />
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
        )}
        </Catch>
      </Modal>
    </View>
  );
}
