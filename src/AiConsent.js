import React from 'react';
import { SafeAreaView, View, Text, Pressable, ScrollView } from 'react-native';
import { s } from './styles';
import { openPrivacy } from './links';

const SENT = [
  ['What you type', 'When you add something or ask a question.'],
  ['Your tasks, appointments, notes and routines', 'When you ask a question or ask for a plan. This includes summaries and transcripts of recordings, and text from photos that are not marked Secret.'],
  ['Recordings and audio files', 'Each one you make or upload, with the voices of everyone in it.'],
  ['Photos', 'Each one you add on the Photos page, including ones marked Secret.'],
];

const Big = ({ label, solid, onPress }) => (
  <Pressable onPress={onPress} accessibilityRole='button' style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
    <View style={{ minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10, backgroundColor: solid ? '#78e2c3' : '#36393f' }}>
      <Text style={{ color: solid ? '#10241f' : '#edf1f8', fontSize: 17, fontWeight: '700' }}>{label}</Text>
    </View>
  </Pressable>
);

// Shown once, before anything is sent to the AI.
export default function AiConsent({ onAnswer }) {
  return (
    <SafeAreaView style={s.app}>
      <ScrollView contentContainerStyle={{ padding: 24, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
        <Text style={s.title} accessibilityRole='header'>Use Google's AI?</Text>
        <Text style={s.muted}>Life In Order can sort what you add, answer questions, write transcripts and read photos. To do that, it sends your information to Google Gemini, an AI service run by Google.</Text>
        <Text style={[s.cardTitle, { marginTop: 22 }]}>What is sent to Google</Text>
        {SENT.map(([what, when]) => (
          <View key={what} style={{ marginBottom: 14 }}>
            <Text style={[s.body, { fontWeight: '700' }]}>{what}</Text>
            <Text style={s.muted}>{when}</Text>
          </View>
        ))}
        <Text style={[s.muted, { marginBottom: 10 }]}>Separately, the app counts which screens and features are used, and any errors, to improve the app. That never includes what you write, and it is not shared or used for ads.</Text>
        <Text style={s.muted}>With a free Google key, Google may use what is sent to improve its products, and people at Google may read it. Do not send anything you would not want them to see.</Text>
        <Pressable onPress={openPrivacy} accessibilityRole='link' style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: '#78e2c3', fontSize: 15, fontWeight: '600' }}>Privacy policy</Text>
        </Pressable>
      </ScrollView>
      <View style={{ paddingHorizontal: 24, paddingTop: 10, paddingBottom: 12, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
        <Big solid label='Allow AI' onPress={() => onAnswer('yes')} />
        <Big label='Do not use AI' onPress={() => onAnswer('no')} />
        <Text style={[s.small, { textAlign: 'center' }]}>The rest of the app works without AI. You can change this in Settings.</Text>
      </View>
    </SafeAreaView>
  );
}
