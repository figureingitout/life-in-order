import React from 'react';
import { View, Text, Pressable, ActivityIndicator, Linking, Share } from 'react-native';
import { s } from './styles';
import { Btn, Input } from './ui';
import { KINDS, qOf, niceDate, rangeStr } from './util';

const SHOW_ROUTINES = false;

const ITEM_NAMES = { task: 'Task', event: 'Appointment', note: 'Note', recording: 'Recording', photo: 'Photo' };

export function AIPanel({ aiUndo, onRetry, aiAnswer, askAnswer, pickAnswer, aiErr, aiBusy, aiText, setAiText, askAI, openCount, aiSummary, aiOut, approve, reject, aiPlan, setAiPlan, approvePlan, approveAllPlan, aiRoutines, approveRoutine, rejectRoutine }) {
  return (
    <View>
      <Text style={s.cardTitle}>Ask AI</Text>
      <View>
        {!!aiErr && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{aiErr}</Text>}
        {!!onRetry && <View style={[s.row, { marginBottom: 8 }]}><Btn solid color='#78e2c3' label='Try again' onPress={onRetry} /></View>}
        {!!aiUndo && (
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#345249', borderRadius: 12, paddingLeft: 12, marginBottom: 10 }}>
            <Text style={[s.small, { flex: 1, color: '#edf1f8' }]} numberOfLines={2}>{aiUndo.label}</Text>
            <Pressable onPress={aiUndo.run} accessibilityRole='button' accessibilityLabel={'Undo. ' + aiUndo.label} style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' }}>
              <Text style={{ color: '#78e2c3', fontSize: 16, fontWeight: '700' }}>Undo</Text>
            </Pressable>
          </View>
        )}
        {!!aiAnswer && (
          <View accessibilityLiveRegion='polite' style={{ backgroundColor: '#345249', borderRadius: 14, padding: 14, marginBottom: 12 }}>
            <Text style={[s.small, { marginBottom: 6 }]}>{aiAnswer.q}</Text>
            <Text selectable style={[s.body, { lineHeight: 23 }]}>{aiAnswer.text}</Text>
            {(aiAnswer.items || []).filter(x => x && ITEM_NAMES[x.kind]).map(x => (
              <Pressable key={x.kind + x.id} onPress={() => pickAnswer(x)} accessibilityRole='button' style={({ pressed }) => ({ marginTop: 8, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ minHeight: 44, justifyContent: 'center', backgroundColor: '#36393f', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
                  <Text style={[s.small, { color: '#78e2c3' }]}>{ITEM_NAMES[x.kind]}</Text>
                  <Text style={s.body} numberOfLines={1}>{x.title}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
        {aiBusy && <ActivityIndicator color='#78e2c3' style={{ marginBottom: 8 }} />}
        <Input style={[s.input, { minHeight: 72 }]} multiline placeholder='Ask something else, or add something' placeholderTextColor='#b2b8c1' value={aiText} onChangeText={setAiText} />
        <Pressable disabled={aiBusy || !aiText.trim()} onPress={() => askAnswer(aiText)} accessibilityRole='button' accessibilityState={{ disabled: aiBusy || !aiText.trim() }} style={{ opacity: aiBusy || !aiText.trim() ? 0.4 : 1 }}>
          <View style={{ minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#78e2c3' }}>
            <Text style={{ color: '#10241f', fontSize: 17, fontWeight: '700' }}>Ask</Text>
          </View>
        </Pressable>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          {[['Plan my day', 'plan', openCount === 0], ['Review my tasks', 'review', openCount === 0], ['Sort list', 'sort', !aiText.trim()]].map(x => (
            <Pressable key={x[1]} disabled={aiBusy || x[2]} onPress={() => askAI(x[1])} accessibilityRole='button' style={{ minHeight: 44, justifyContent: 'center', opacity: aiBusy || x[2] ? 0.4 : 1 }}>
              <Text style={{ color: '#d2d6dc', fontSize: 15, fontWeight: '600' }}>{x[0]}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[s.small, { marginTop: 4, marginBottom: 12 }]}>Answers come from Google Gemini, which is sent your app's text, including transcripts. Secret photos are never sent.</Text>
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
              <Btn color='#d2d6dc' label='Reject' onPress={() => reject(sg)} />
            </View>
          </View>
        );
      })}

      {aiPlan.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Suggested schedule for today</Text>
          {aiPlan.map(p => (
            <View key={p.key} style={{ marginBottom: 12 }}>
              <Text style={[s.small, { color: '#78e2c3' }]}>{rangeStr(p.start_time, p.duration_min)}</Text>
              <Text style={s.body}>{p.title}</Text>
              <Text style={s.small}>{p.reason}</Text>
              <View style={s.row}>
                <Btn solid label='Add to schedule' onPress={() => approvePlan(p)} />
                <Btn label='Skip' color='#d2d6dc' onPress={() => setAiPlan(c => c.filter(x => x.key !== p.key))} />
              </View>
            </View>
          ))}
          <View style={s.row}>
            <Btn solid color='#78e2c3' label='Add all' onPress={approveAllPlan} />
            <Btn label='Clear' color='#d2d6dc' onPress={() => setAiPlan([])} />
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
            <Btn color='#d2d6dc' label='Reject' onPress={() => rejectRoutine(rt)} />
          </View>
        </View>
      ))}

    </View>
  );
}

export function KeyCard({ geminiKey, keyDraft, setKeyDraft, saveKey, clearKey }) {
  return (
    <View>
      <Text style={s.small}>{geminiKey ? 'Your own key is saved on this phone.' : 'Paste your own free key from aistudio.google.com/apikey. You do not need one if AI already works for you. It is kept on this phone and sent only with your AI requests.'}</Text>
      {!geminiKey && <Input style={[s.input, { marginTop: 10 }]} placeholder='Paste your key' placeholderTextColor='#b2b8c1' autoCapitalize='none' autoCorrect={false} secureTextEntry value={keyDraft} onChangeText={setKeyDraft} />}
      <View style={s.row}>
        {!geminiKey && <Btn solid disabled={!keyDraft.trim()} label='Save' onPress={saveKey} />}
        {!!geminiKey && <Btn color='#ff8a8a' label='Remove key' onPress={clearKey} />}
      </View>
    </View>
  );
}

export function PhoneCalendarCard({ feedToken, feedUrl, createFeed, resetFeed }) {
  return (
    <View>
      <Text style={s.small}>Shows your dated tasks and appointments in your phone's Calendar app. Changes there do not come back here.</Text>
      {!feedToken && <View style={s.row}><Btn solid label='Create my link' onPress={createFeed} /></View>}
      {!!feedToken && (
        <View>
          <View style={s.row}>
            <Btn solid label='Add to this iPhone' onPress={() => Linking.openURL(feedUrl.replace('https://', 'webcal://'))} />
            <Btn label='Reset link' color='#ff8a8a' onPress={resetFeed} />
          </View>
          <Text style={[s.small, { marginTop: 4 }]}>For Google Calendar, use Other calendars, From URL. Press and hold to copy. Anyone with this link can see your titles, so keep it private.</Text>
          <Text selectable style={[s.small, { color: '#78e2c3', marginTop: 6 }]}>{feedUrl}</Text>
        </View>
      )}
    </View>
  );
}

export function FeedbackPanel({ fbKind, setFbKind, fbText, setFbText, fbMsg, fbBusy, sendFeedback }) {
  return (
    <View>
      <Text style={s.cardTitle}>Feedback</Text>
      <Text style={s.small}>Your screen, app version and last error are sent with it.</Text>
      <View style={s.row}>
        {KINDS.map(k => (
          <Btn key={k.id} label={k.label} color='#d2d6dc' solid={fbKind === k.id} onPress={() => setFbKind(k.id)} />
        ))}
      </View>
      <Input style={[s.input, { minHeight: 120, marginTop: 8 }]} multiline placeholder='What would make this better, or what went wrong?' placeholderTextColor='#b2b8c1' value={fbText} onChangeText={setFbText} />
      {!!fbMsg && <Text style={[s.small, { marginBottom: 8, color: fbMsg.indexOf('Thanks') === 0 ? '#78e2c3' : '#ff9797' }]}>{fbMsg}</Text>}
      {fbBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid disabled={!fbText.trim()} label='Send' onPress={sendFeedback} />}
    </View>
  );
}

export function SiriPanel({ siriToken, siriUrl, createSiri, resetSiri, removeSiri }) {
  return (
    <View>
      <Text style={s.cardTitle}>Siri and Shortcuts</Text>
      <Text style={s.muted}>Say "Hey Siri, Add to Life In Order", then speak. The AI files it as a task in one of your boxes, or as an appointment on your calendar if it has a clock time. You set this up once in the Shortcuts app.</Text>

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
          <Text selectable style={[s.small, { color: '#78e2c3', marginTop: 4 }]}>{siriToken}</Text>
          <View style={s.row}>
            <Btn label='Copy address' color='#78e2c3' onPress={() => Share.share({ message: siriUrl })} />
            <Btn label='Copy key' color='#78e2c3' onPress={() => Share.share({ message: siriToken })} />
            <Btn label='Open Shortcuts' color='#7ab8ff' onPress={() => Linking.openURL('shortcuts://')} />
            <Btn label='Reset key' color='#ff8a8a' onPress={resetSiri} />
            <Btn label='Remove key' color='#ff8a8a' onPress={removeSiri} />
          </View>
          <Text style={[s.small, { marginTop: 6 }]}>The key can only add items. It cannot read, edit or delete anything. Keep it private, and reset it if it leaks.</Text>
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
