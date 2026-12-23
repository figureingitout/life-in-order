import React, { useState } from 'react';
import { SafeAreaView, View, Text, Pressable, ScrollView, Modal, ActivityIndicator, Linking, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { s } from './styles';
import { Input } from './ui';
import { buzzPick } from './haptics';

// First-time help: a short setup, a first try of the AI, a guide you can replay, and which pages to show.
// Everything here is kept on this phone.
const STORE = 'life_in_order_setup';
const BASE = { done: false, profile: null, hidden: [], tourOffered: false };
let setup = BASE;
export const loadSetup = async () => {
  try {
    const v = JSON.parse((await AsyncStorage.getItem(STORE)) || 'null');
    setup = v ? { ...BASE, ...v, hidden: Array.isArray(v.hidden) ? v.hidden : [] } : BASE;
  } catch (e) {
    setup = BASE;
  }
  return setup;
};
export const saveSetup = p => {
  setup = { ...setup, ...p };
  AsyncStorage.setItem(STORE, JSON.stringify(setup)).catch(() => {});
  return setup;
};

// Pages and tabs you can hide. Day, Today and Settings always stay.
export const HIDEABLE = [
  { id: 'notes', label: 'Notes', where: 'page' },
  { id: 'reminders', label: 'Reminders', where: 'page' },
  { id: 'team', label: 'Team', where: 'page', note: 'Jobs and punch lists for work' },
  { id: 'matrix', label: 'Matrix', where: 'page' },
  { id: 'Report', label: 'Report', where: 'tab' },
  { id: 'Audio', label: 'Audio', where: 'tab', note: 'Recordings and transcripts' },
];
export const PROFILES = [
  { id: 'personal', label: 'Personal life', sub: 'Your day, notes, reminders and what matters most.', hidden: ['team'] },
  { id: 'work', label: 'Work', sub: 'Jobs, team lists, meetings and recordings.', hidden: [] },
  { id: 'both', label: 'Both', sub: 'Everything. You can hide pages later in Settings.', hidden: [] },
];

const ln = { stroke: 'currentColor', strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const PICS = {
  bar: <><Rect x='2' y='8' width='20' height='8' rx='4' {...ln} /><Path d='M6 12h7' {...ln} /></>,
  camera: <><Path d='M4 8h3l2-2h6l2 2h3v11H4z' {...ln} /><Circle cx='12' cy='13' r='3.5' {...ln} /></>,
  mic: <><Rect x='9' y='3' width='6' height='11' rx='3' {...ln} /><Path d='M5 11a7 7 0 0 0 14 0M12 18v3' {...ln} /></>,
  matrix: <Path d='M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' {...ln} />,
  hold: <><Path d='M9 11V5a1.5 1.5 0 0 1 3 0v5M12 10V4a1.5 1.5 0 0 1 3 0v6M15 10V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7s-5-2-7-5l-1.5-2.5a1.5 1.5 0 0 1 2.5-1.6L9 12' {...ln} /></>,
  sun: <><Circle cx='12' cy='12' r='4' {...ln} /><Path d='M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5' {...ln} /></>,
};
const CARDS = [
  { pic: 'bar', title: 'Ask or add anything', text: 'Type in the bar at the bottom. "Dentist Friday at 3" becomes an appointment, "call Sam" becomes a task, and a question gets an answer. Every add has Undo.' },
  { pic: 'camera', title: 'Snap it', text: 'Tap the camera in the bar to take a photo of a bill, a flyer or a job. Mark it up, and the AI can read dates and to-dos from it.' },
  { pic: 'mic', title: 'Record a meeting', text: 'Tap Audio at the bottom to record. You get a transcript, a short summary and suggested tasks. The Record widget starts it in one tap.' },
  { pic: 'matrix', title: 'What matters most', text: 'The Matrix sorts tasks into four boxes: do now, schedule, hand off or limit, and reconsider. Swipe the pages under the title to find it.' },
  { pic: 'hold', title: 'Press and hold', text: 'Hold a task to drag it to a time or another box. Hold Settings to arrange the tabs. Swipe left and right to move between Day, Notes, Reminders and more.' },
  { pic: 'sun', title: 'Start each day', text: 'In Settings, under Reminders, you can turn on a morning summary with your top three things for the day.' },
];

const Pic = ({ k, size }) => (
  <View style={{ width: size || 64, height: size || 64, borderRadius: 18, backgroundColor: '#2f4a43', alignItems: 'center', justifyContent: 'center' }}>
    <Svg width={(size || 64) * 0.5} height={(size || 64) * 0.5} viewBox='0 0 24 24' color='#78e2c3'>{PICS[k]}</Svg>
  </View>
);
const Big = ({ label, solid, onPress, disabled }) => (
  <Pressable onPress={onPress} disabled={disabled} accessibilityRole='button' accessibilityState={{ disabled: !!disabled }} style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.6 : 1 })}>
    <View style={{ minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10, backgroundColor: solid ? '#78e2c3' : '#36393f' }}>
      <Text style={{ color: solid ? '#10241f' : '#edf1f8', fontSize: 17, fontWeight: '700' }}>{label}</Text>
    </View>
  </Pressable>
);
const Dots = ({ n, at }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 18 }} accessibilityLabel={'Step ' + (at + 1) + ' of ' + n}>
    {Array.from({ length: n }).map((_, i) => <View key={i} style={{ width: i === at ? 18 : 7, height: 7, borderRadius: 4, marginHorizontal: 3, backgroundColor: i === at ? '#78e2c3' : '#4a4e56' }} />)}
  </View>
);

// The guide: a few calm cards. Skip any time. Settings > How to use Life In Order shows it again.
export function Tour({ visible, onClose }) {
  const [i, setI] = useState(0);
  const c = CARDS[i];
  const last = i === CARDS.length - 1;
  const close = () => {
    setI(0);
    onClose();
  };
  return (
    <Modal visible={!!visible} animationType='fade' transparent onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: '#000000b3', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: '#26282c', borderRadius: 22, padding: 22, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <Dots n={CARDS.length} at={i} />
          <View style={{ alignItems: 'center', marginBottom: 14 }}><Pic k={c.pic} /></View>
          <Text style={[s.cardTitle, { textAlign: 'center', fontSize: 22 }]} accessibilityRole='header'>{c.title}</Text>
          <Text style={{ color: '#d2d6dc', fontSize: 16, lineHeight: 23, textAlign: 'center', marginBottom: 20 }}>{c.text}</Text>
          <Big solid label={last ? 'Start using it' : 'Next'} onPress={() => { buzzPick(); if (last) close(); else setI(i + 1); }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Pressable onPress={() => setI(Math.max(0, i - 1))} disabled={i === 0} accessibilityRole='button' style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, opacity: i === 0 ? 0 : 1 }}>
              <Text style={{ color: '#d2d6dc', fontSize: 15, fontWeight: '600' }}>Back</Text>
            </Pressable>
            {!last && (
              <Pressable onPress={close} accessibilityRole='button' style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
                <Text style={{ color: '#d2d6dc', fontSize: 15, fontWeight: '600' }}>Skip</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

// First-time setup for a new account: what it is for, one try of the AI, then the guide.
// onTry(text) adds it with the AI and returns { title, sub } or { err }.
export function Setup({ aiOn, onTry, onDone }) {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const finish = tour => onDone({ profile: profile || 'both', tour });
  const tryIt = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setRes(null);
    const r = await onTry(t);
    setBusy(false);
    setRes(r);
  };
  return (
    <SafeAreaView style={s.app}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 40, maxWidth: 620, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps='handled'>
          <Dots n={3} at={step} />
          {step === 0 && (
            <>
              <Text style={s.title} accessibilityRole='header'>Welcome to Life In Order</Text>
              <Text style={[s.muted, { marginBottom: 20 }]}>What will you use it for? This only picks which pages show first. You can change it any time in Settings.</Text>
              {PROFILES.map(p => (
                <Pressable key={p.id} onPress={() => { buzzPick(); setProfile(p.id); }} accessibilityRole='radio' accessibilityState={{ checked: profile === p.id }} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                  <View style={{ backgroundColor: '#36393f', borderRadius: 16, padding: 16, marginBottom: 10, borderWidth: 2, borderColor: profile === p.id ? '#78e2c3' : 'transparent' }}>
                    <Text style={{ color: '#f5f7fb', fontSize: 18, fontWeight: '700' }}>{p.label}</Text>
                    <Text style={{ color: '#b4bac3', fontSize: 14, marginTop: 3 }}>{p.sub}</Text>
                  </View>
                </Pressable>
              ))}
              <View style={{ height: 10 }} />
              <Big solid label='Next' disabled={!profile} onPress={() => setStep(1)} />
            </>
          )}
          {step === 1 && (
            <>
              <Text style={s.title} accessibilityRole='header'>Try it once</Text>
              <Text style={[s.muted, { marginBottom: 16 }]}>Type something you need to do, the way you would say it. The AI turns it into a task or an appointment, with the day and time filled in.</Text>
              {aiOn ? (
                <>
                  <Input style={s.input} value={text} onChangeText={setText} placeholder='For example: call the dentist Friday at 3' placeholderTextColor='#8d939c' returnKeyType='done' onSubmitEditing={tryIt} editable={!busy} accessibilityLabel='Something to add' />
                  {busy && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                      <ActivityIndicator color='#78e2c3' />
                      <Text style={{ color: '#d2d6dc', fontSize: 15, marginLeft: 10 }}>Working on it...</Text>
                    </View>
                  )}
                  {!!res && !res.err && (
                    <View style={{ backgroundColor: '#345249', borderRadius: 14, padding: 14, marginBottom: 12 }}>
                      <Text style={{ color: '#78e2c3', fontSize: 14, fontWeight: '700' }}>{res.title}</Text>
                      <Text style={{ color: '#edf1f8', fontSize: 16, marginTop: 4 }}>{res.sub}</Text>
                      <Text style={{ color: '#d2d6dc', fontSize: 13, marginTop: 6 }}>That's it. You'll find it in your day.</Text>
                    </View>
                  )}
                  {!!res && !!res.err && (
                    <View style={{ backgroundColor: '#4a3035', borderRadius: 14, padding: 14, marginBottom: 12 }}>
                      <Text style={{ color: '#ffb3b3', fontSize: 15 }}>{res.err}</Text>
                      <Text style={{ color: '#d2d6dc', fontSize: 13, marginTop: 6 }}>If the AI is not working yet, you can add a free Google key in Settings, under AI.</Text>
                      <Pressable onPress={() => Linking.openURL('https://aistudio.google.com/apikey').catch(() => {})} accessibilityRole='link' style={{ minHeight: 40, justifyContent: 'center' }}>
                        <Text style={{ color: '#78e2c3', fontSize: 14, fontWeight: '700' }}>Get a free key from Google</Text>
                      </Pressable>
                    </View>
                  )}
                  {!(res && !res.err) && <Big solid label='Add it' disabled={!text.trim() || busy} onPress={tryIt} />}
                </>
              ) : (
                <View style={{ backgroundColor: '#36393f', borderRadius: 14, padding: 14, marginBottom: 16 }}>
                  <Text style={{ color: '#d2d6dc', fontSize: 15, lineHeight: 22 }}>AI is off, so this step is skipped. You can still add tasks and pick their box yourself. Turn AI on any time in Settings.</Text>
                </View>
              )}
              <Big solid={!!res && !res.err} label={res && !res.err ? 'Next' : 'Skip for now'} onPress={() => setStep(2)} />
            </>
          )}
          {step === 2 && (
            <>
              <Text style={s.title} accessibilityRole='header'>A quick guide?</Text>
              <Text style={[s.muted, { marginBottom: 20 }]}>Six short cards show the main things: the bar, the camera, recording, the Matrix and press-and-hold. It takes about a minute. You can see it again in Settings.</Text>
              <Big solid label='Show me' onPress={() => finish(true)} />
              <Big label='Not now' onPress={() => finish(false)} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// For people who used the app before the guide existed: offered once, in a small banner.
export function TourBanner({ onTour, onClose }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2f4a43', borderRadius: 14, paddingLeft: 14, marginBottom: 8 }}>
      <Text style={{ flex: 1, color: '#edf1f8', fontSize: 14 }}>New: a one-minute guide to the app.</Text>
      <Pressable onPress={onTour} accessibilityRole='button' style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' }}>
        <Text style={{ color: '#78e2c3', fontSize: 15, fontWeight: '800' }}>Take the tour</Text>
      </Pressable>
      <Pressable onPress={onClose} accessibilityRole='button' accessibilityLabel='Not now' style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
        <Text style={{ color: '#b4bac3', fontSize: 18 }}>{'\u00d7'}</Text>
      </Pressable>
    </View>
  );
}

// What an empty page is for, and one way to start.
export function Empty({ pic, title, text, action, onPress }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 26, paddingHorizontal: 10 }}>
      {!!pic && <View style={{ marginBottom: 12 }}><Pic k={pic} size={52} /></View>}
      <Text style={{ color: '#f5f7fb', fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 6 }}>{title}</Text>
      <Text style={{ color: '#b4bac3', fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 420 }}>{text}</Text>
      {!!action && (
        <Pressable onPress={onPress} accessibilityRole='button' style={({ pressed }) => ({ marginTop: 14, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: '#78e2c3' }}>
            <Text style={{ color: '#10241f', fontSize: 15, fontWeight: '800' }}>{action}</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}
