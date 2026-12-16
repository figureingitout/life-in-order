import React from 'react';
import { View, Text, Pressable, ActivityIndicator, Linking, Share } from 'react-native';
import { s } from './styles';
import { Btn, Input } from './ui';
import { KINDS, qOf, niceDate, rangeStr } from './util';

const SHOW_ROUTINES = false;

const ITEM_NAMES = { task: 'Task', event: 'Appointment', note: 'Note', recording: 'Recording', photo: 'Photo' };

export function AIPanel({ aiAnswer, askAnswer, pickAnswer, aiErr, aiBusy, aiText, setAiText, askAI, openCount, aiSummary, aiOut, approve, reject, aiPlan, setAiPlan, approvePlan, approveAllPlan, aiRoutines, approveRoutine, rejectRoutine, geminiKey, keyDraft, setKeyDraft, saveKey, clearKey }) {
  return (
    <View>
      <Text style={s.cardTitle}>Ask AI</Text>
      <Text style={s.muted}>{(SHOW_ROUTINES ? 'Sort a longer brain dump, review the matrix, plan your day hour by hour, or get routine ideas.' : 'Ask about anything in the app, sort a list, review your boxes, or plan your day.') + ' The assistant only suggests, and nothing changes until you approve it. Ask sends your question to Google Gemini with your tasks, appointments, notes, recording transcripts and photo text. Photos marked secret are never sent.'}</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Ask the assistant</Text>
        {!!aiErr && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{aiErr}</Text>}
        {!!aiAnswer && (
          <View accessibilityLiveRegion='polite' style={{ backgroundColor: '#243b39', borderRadius: 14, padding: 14, marginBottom: 12 }}>
            <Text style={[s.small, { marginBottom: 6 }]}>{aiAnswer.q}</Text>
            <Text selectable style={[s.body, { lineHeight: 23 }]}>{aiAnswer.text}</Text>
            {(aiAnswer.items || []).filter(x => x && ITEM_NAMES[x.kind]).map(x => (
              <Pressable key={x.kind + x.id} onPress={() => pickAnswer(x)} accessibilityRole='button' style={({ pressed }) => ({ marginTop: 8, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ minHeight: 44, justifyContent: 'center', backgroundColor: '#172133', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                  <Text style={[s.small, { color: '#78e2c3' }]}>{ITEM_NAMES[x.kind]}</Text>
                  <Text style={s.body} numberOfLines={1}>{x.title}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
        {aiBusy && <ActivityIndicator color='#78e2c3' style={{ marginBottom: 8 }} />}
        <Input style={[s.input, { minHeight: 100 }]} multiline placeholder={SHOW_ROUTINES ? 'A brain dump to sort, a routine goal, or notes about your day...' : 'Ask a question, or type a list to sort...'} placeholderTextColor='#8693a8' value={aiText} onChangeText={setAiText} />
        <View style={s.row}>
          <Btn solid disabled={aiBusy || !aiText.trim()} label='Ask' onPress={() => askAnswer(aiText)} />
          <Btn disabled={aiBusy || !aiText.trim()} label='Sort it' onPress={() => askAI('sort')} />
          <Btn disabled={aiBusy || openCount === 0} label='Review my matrix' color='#b8c5d8' onPress={() => askAI('review')} />
          <Btn disabled={aiBusy || openCount === 0} label='Plan my day' color='#ffd180' onPress={() => askAI('plan')} />
          {SHOW_ROUTINES && <Btn disabled={aiBusy || !aiText.trim()} label='Suggest a routine' color='#b6afff' onPress={() => askAI('routine')} />}
        </View>
      </View>

      {!!aiSummary && <Text style={[s.muted, { marginBottom: 8 }]}>{aiSummary}</Text>}

      {aiOut.map(sg => {
        const q = qOf(sg.quadrant);
        return (
          <View key={sg.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: q.color }]}>
            <Text style={s.body}>{sg.title}</Text>
            <Text style={[s.small, { color: q.color }]}>{q.action + ' - ' + sg.area + (sg.due_date ? ' - due ' + niceDate(sg.due_date) : '') + (sg.task_id ? ' - move existing task' : ' - new task')}</Text>
            <Text style={[s.small, { marginTop: 4 }]}>{sg.reason}</Text>
            <View style={[s.row, { marginTop: 8 }]}>
              <Btn solid color={q.color} label='Approve' onPress={() => approve(sg)} />
              <Btn color='#b8c5d8' label='Reject' onPress={() => reject(sg)} />
            </View>
          </View>
        );
      })}

      {aiPlan.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Suggested schedule for today</Text>
          {aiPlan.map(p => (
            <View key={p.key} style={{ marginBottom: 12 }}>
              <Text style={[s.small, { color: '#ffd180' }]}>{rangeStr(p.start_time, p.duration_min)}</Text>
              <Text style={s.body}>{p.title}</Text>
              <Text style={s.small}>{p.reason}</Text>
              <View style={s.row}>
                <Btn solid label='Add to schedule' onPress={() => approvePlan(p)} />
                <Btn label='Skip' color='#b8c5d8' onPress={() => setAiPlan(c => c.filter(x => x.key !== p.key))} />
              </View>
            </View>
          ))}
          <View style={s.row}>
            <Btn solid color='#ffd180' label='Add all' onPress={approveAllPlan} />
            <Btn label='Clear' color='#b8c5d8' onPress={() => setAiPlan([])} />
          </View>
        </View>
      )}

      {(SHOW_ROUTINES ? aiRoutines : []).map(rt => (
        <View key={rt.key} style={[s.task, { borderLeftWidth: 4, borderLeftColor: '#b6afff' }]}>
          <Text style={s.body}>{rt.title}</Text>
          {(rt.steps || []).map((st, i2) => (
            <Text key={i2} style={s.small}>{(i2 + 1) + '. ' + st}</Text>
          ))}
          <Text style={[s.small, { marginTop: 4 }]}>{rt.reason}</Text>
          <View style={[s.row, { marginTop: 8 }]}>
            <Btn solid color='#b6afff' label='Add routine' onPress={() => approveRoutine(rt)} />
            <Btn color='#b8c5d8' label='Reject' onPress={() => rejectRoutine(rt)} />
          </View>
        </View>
      ))}

      <View style={s.card}>
        <Text style={s.cardTitle}>Your own Gemini key</Text>
        <Text style={s.small}>{geminiKey ? 'A personal key is saved on this phone and used for your AI requests.' : 'Optional for the owner. Required for everyone else. Get a free key at aistudio.google.com/apikey. It stays on this phone and is never saved on the server.'}</Text>
        {!geminiKey && (
          <Input style={[s.input, { marginTop: 10 }]} placeholder='Paste your Gemini API key' placeholderTextColor='#8693a8' autoCapitalize='none' autoCorrect={false} secureTextEntry value={keyDraft} onChangeText={setKeyDraft} />
        )}
        <View style={s.row}>
          {!geminiKey && <Btn solid disabled={!keyDraft.trim()} label='Save key' onPress={saveKey} />}
          {!!geminiKey && <Btn color='#ff6b6b' label='Remove key' onPress={clearKey} />}
        </View>
      </View>
    </View>
  );
}

export function FeedbackPanel({ fbKind, setFbKind, fbText, setFbText, fbMsg, fbBusy, sendFeedback }) {
  return (
    <View>
      <Text style={s.cardTitle}>Feedback</Text>
      <Text style={s.small}>Sent with the screen you were on, the app version, and the last error shown, if any.</Text>
      <View style={s.row}>
        {KINDS.map(k => (
          <Btn key={k.id} label={k.label} color='#b8c5d8' solid={fbKind === k.id} onPress={() => setFbKind(k.id)} />
        ))}
      </View>
      <Input style={[s.input, { minHeight: 120, marginTop: 8 }]} multiline placeholder='What would make this better, or what went wrong?' placeholderTextColor='#8693a8' value={fbText} onChangeText={setFbText} />
      {!!fbMsg && <Text style={[s.small, { marginBottom: 8, color: fbMsg.indexOf('Thanks') === 0 ? '#78e2c3' : '#ff9797' }]}>{fbMsg}</Text>}
      {fbBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid disabled={!fbText.trim()} label='Send' onPress={sendFeedback} />}
    </View>
  );
}

export function SiriPanel({ siriToken, siriUrl, createSiri, resetSiri }) {
  return (
    <View>
      <Text style={s.cardTitle}>Siri and Shortcuts</Text>
      <Text style={s.muted}>Say "Hey Siri, Add to Life In Order", then speak. The AI files it as a task in your matrix, or as an appointment on your calendar if it has a clock time. You set this up once in the Shortcuts app.</Text>

      {!siriToken && (
        <View style={s.row}>
          <Btn solid label='Create my Siri key' onPress={createSiri} />
        </View>
      )}

      {!!siriToken && (
        <View style={s.card}>
          <Text style={s.small}>Web address (for the Shortcut)</Text>
          <Text selectable style={[s.small, { color: '#78e2c3', marginTop: 4, marginBottom: 8 }]}>{siriUrl}</Text>
          <Text style={s.small}>Your Siri key</Text>
          <Text selectable style={[s.small, { color: '#ffd180', marginTop: 4 }]}>{siriToken}</Text>
          <View style={s.row}>
            <Btn label='Copy address' color='#78e2c3' onPress={() => Share.share({ message: siriUrl })} />
            <Btn label='Copy key' color='#ffd180' onPress={() => Share.share({ message: siriToken })} />
            <Btn label='Open Shortcuts' color='#7ab8ff' onPress={() => Linking.openURL('shortcuts://')} />
            <Btn label='Reset key' color='#ff6b6b' onPress={resetSiri} />
          </View>
          <Text style={[s.small, { marginTop: 6, color: '#ffd180' }]}>The key can only add items. It cannot read, edit or delete anything. Keep it private, and reset it if it leaks.</Text>
        </View>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Set it up (about 3 minutes)</Text>
        <Text style={s.body}>1. Open Shortcuts, tap +, and name the shortcut Add to Life In Order. That name is what you say to Siri.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>2. Add the action Dictate Text.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>3. Add Get Contents of URL. Paste the web address above. Tap Show More, set Method to POST, add the header x-siri-token with your key as the value, set Request Body to JSON, and add a Text field named text whose value is the Dictated Text variable.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>4. Add Get Dictionary Value, set to get the value for message from Contents of URL.</Text>
        <Text style={[s.body, { marginTop: 8 }]}>5. Add Speak Text (or Show Result) with that value so Siri tells you what it added.</Text>
        <Text style={[s.small, { marginTop: 10 }]}>Tip: put this shortcut on your Action Button or Lock Screen. Times are read in Central time unless you add a Date field to the JSON. For someone else's account, also add the header x-gemini-key with that account's own Gemini key.</Text>
      </View>
    </View>
  );
}
