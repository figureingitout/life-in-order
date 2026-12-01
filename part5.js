  const renderAI = () => (
    <View>
      <Text style={s.cardTitle}>Ask AI</Text>
      <Text style={s.muted}>Sort a longer brain dump, review the matrix, plan your day hour by hour, or get routine ideas. The assistant only suggests, and nothing changes until you approve it. Text you send goes to Google Gemini, so keep sensitive details out.</Text>

      <View style={s.card}>
        <Text style={s.cardTitle}>Ask the assistant</Text>
        {!!aiErr && <Text style={[s.small, { color: '#ff9797', marginBottom: 8 }]}>{aiErr}</Text>}
        {aiBusy && <ActivityIndicator color='#78e2c3' style={{ marginBottom: 8 }} />}
        <Input style={[s.input, { minHeight: 100 }]} multiline placeholder='A brain dump to sort, a routine goal, or notes about your day...' placeholderTextColor='#8693a8' value={aiText} onChangeText={setAiText} />
        <View style={s.row}>
          <Btn solid disabled={aiBusy || !aiText.trim()} label='Sort it' onPress={() => askAI('sort')} />
          <Btn disabled={aiBusy || openCount === 0} label='Review my matrix' color='#b8c5d8' onPress={() => askAI('review')} />
          <Btn disabled={aiBusy || openCount === 0} label='Plan my day' color='#ffd180' onPress={() => askAI('plan')} />
          <Btn disabled={aiBusy || !aiText.trim()} label='Suggest a routine' color='#b6afff' onPress={() => askAI('routine')} />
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

      {aiRoutines.map(rt => (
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

  const renderFeedback = () => (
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

  const renderSiri = () => (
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

  const pq = placed ? qOf(placed.q) : null;

  return (
    <SafeAreaView style={s.app}>
      <StatusBar barStyle='light-content' />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[s.inner, { flexGrow: 1, justifyContent: 'flex-end' }]}
          keyboardShouldPersistTaps='handled'
        >
          <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
            <Btn label={'Sign out ' + (session.user.email || '')} color='#92a2b9' onPress={() => supabase.auth.signOut()} />
          </View>
          {!!err && <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{err}</Text>}

          {tab === 'Today' && renderToday()}

          {tab === 'Matrix' && (quad ? renderQuadrant() : renderMatrix())}

          {tab === 'Calendar' && renderCalendar()}

          {tab === 'Report' && renderReport()}

          {tab === 'Routines' && (
            <View>
              <Text style={s.muted}>Routines are saved to your account. Tap a step to check it off.</Text>
              {routines.length === 0 && <Text style={[s.muted, { marginTop: 12 }]}>No routines yet. Create one below, or ask the AI bubble to suggest some.</Text>}
              {routines.map(r => (
                <View key={r.id} style={s.card}>
                  <Text style={s.cardTitle}>{r.title}</Text>
                  {r.steps.map(x => (
                    <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Pressable onPress={() => toggleStep(x, r)} style={{ paddingVertical: 12, flex: 1 }}>
                        <Text style={[s.body, x.done && s.done]}>{(x.done ? '[x] ' : '[ ] ') + x.title}</Text>
                      </Pressable>
                      <Pressable onPress={() => removeStep(x.id)}>
                        <Text style={[s.small, { color: '#ff6b6b', padding: 10 }]}>Remove</Text>
                      </Pressable>
                    </View>
                  ))}
                  <Input style={[s.input, { marginTop: 10 }]} placeholder='Add a step' placeholderTextColor='#8693a8' value={drafts[r.id] || ''} onChangeText={v => setDrafts(c => ({ ...c, [r.id]: v }))} onSubmitEditing={() => addStep(r)} />
                  <View style={s.row}>
                    <Btn label='Add step' onPress={() => addStep(r)} />
                    <Btn label='Reset' color='#b8c5d8' onPress={() => resetRoutine(r)} />
                    <Btn label='Delete routine' color='#ff6b6b' onPress={() => removeRoutine(r.id)} />
                  </View>
                </View>
              ))}
              <View style={s.card}>
                <Input style={s.input} placeholder='Name a new routine' placeholderTextColor='#8693a8' value={rText} onChangeText={setRText} onSubmitEditing={addRoutine} />
                <Btn solid label='Create routine' onPress={addRoutine} />
              </View>
            </View>
          )}

          <View style={s.titleRow}>
            <Text style={s.brand}>{'LIFE / IN ORDER  ' + VERSION}</Text>
            <Text style={s.title}>{tab}</Text>
            {tab === 'Matrix' && !quad && <Text style={s.muted}>{openCount + ' open tasks. Tap a box to open it.'}</Text>}
          </View>
        </ScrollView>

        {!!pending && (
          <View style={s.banner}>
            <Text style={s.body}>{pending}</Text>
            {!!capMsg && <Text style={[s.small, { color: '#ffd180', marginTop: 4 }]}>{capMsg}</Text>}
            <View style={s.row}>
              {Q.map(x => (
                <Btn key={x.id} label={x.action} color={x.color} onPress={() => placePending(x.id)} />
              ))}
              <Btn label='Cancel' color='#b8c5d8' onPress={() => { setPending(null); setCapMsg(''); }} />
            </View>
          </View>
        )}

        {!!placed && !pending && (
          <View style={[s.banner, { borderLeftWidth: 5, borderLeftColor: pq.color }]}>
            <Text style={s.body} numberOfLines={2}>{placed.title}</Text>
            <Text style={[s.small, { color: pq.color }]}>{'Added to ' + pq.action + ' - ' + placed.a + (placed.due ? ' - due ' + niceDate(placed.due) : '')}</Text>
            {!!placed.reason && <Text style={s.small}>{placed.reason}</Text>}
            <View style={s.row}>
              {Q.filter(x => x.id !== placed.q).map(x => (
                <Btn key={x.id} label={'Move: ' + x.action} color={x.color} onPress={() => adjustPlaced(x.id, placed.a)} />
              ))}
              <Btn label={'Make ' + otherArea(placed.a)} color='#b8c5d8' onPress={() => adjustPlaced(placed.q, otherArea(placed.a))} />
              <Btn label='Date' color='#ffd180' onPress={() => setPlacedDateOpen(o => !o)} />
              <Btn label='Undo' color='#ff6b6b' onPress={undoPlaced} />
              <Btn label='Already done' color='#78e2c3' onPress={completePlaced} />
              <Btn solid label='OK' onPress={() => setPlaced(null)} />
            </View>
            {placedDateOpen && dateOptions(setPlacedDue)}
          </View>
        )}

        {showCapture && (
          <View style={s.capture}>
            <Input style={[s.input, { flex: 1, marginBottom: 0, marginRight: 8 }]} placeholder={capBusy ? 'Sorting...' : 'Quick capture (AI sorts it)'} placeholderTextColor='#8693a8' value={nText} onChangeText={setNText} onSubmitEditing={submitCapture} returnKeyType='done' editable={!capBusy} />
            {capBusy ? <ActivityIndicator color='#78e2c3' /> : <Btn solid label='Capture' onPress={submitCapture} />}
          </View>
        )}

        <View style={s.nav}>
          {TABS.map(t => (
            <Pressable key={t} onPress={() => { setTab(t); setSel(null); setTimeEdit(null); }} style={[s.navItem, tab === t && s.navActive]}>
              <Text style={[s.navText, tab === t && { color: '#78e2c3' }]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </KeyboardAvoidingView>

      {barOpen && (
        <Animated.View style={[s.bubbleBar, { top: barTop }]}>
          <Btn label='Close' color='#b8c5d8' onPress={() => setBarOpen(false)} />
          <Btn label='Feedback' color='#ffd180' onPress={() => openSheet('feedback')} />
          <Btn solid label='Ask AI' onPress={() => openSheet('ai')} />
        </Animated.View>
      )}

      <Animated.View {...pan.panHandlers} style={[s.bubble, { transform: pos.getTranslateTransform() }]}>
        <Text style={s.bubbleText}>{barOpen ? 'X' : 'AI'}</Text>
      </Animated.View>

      <Modal visible={!!sheet} animationType='slide' transparent onRequestClose={() => setSheet(null)}>
        <View style={s.backdrop}>
          <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={s.sheet}>
              <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps='handled'>
                {sheet === 'ai' ? renderAI() : sheet === 'siri' ? renderSiri() : renderFeedback()}
              </ScrollView>
              <View style={s.sheetSwitch}>
                <Pressable onPress={() => setSheet('ai')} style={[s.switchBtn, sheet === 'ai' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'ai' && { color: '#78e2c3' }]}>Ask AI</Text>
                </Pressable>
                <Pressable onPress={() => setSheet('feedback')} style={[s.switchBtn, sheet === 'feedback' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'feedback' && { color: '#78e2c3' }]}>Feedback</Text>
                </Pressable>
                <Pressable onPress={() => setSheet('siri')} style={[s.switchBtn, sheet === 'siri' && s.navActive]}>
                  <Text style={[s.navText, sheet === 'siri' && { color: '#78e2c3' }]}>Siri</Text>
                </Pressable>
                <Pressable onPress={() => setSheet(null)} style={s.switchBtn}>
                  <Text style={s.navText}>Close</Text>
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#0c1220' },
  header: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8 },
  titleRow: { marginTop: 12, marginBottom: 6 },
  brand: { color: '#78e2c3', fontSize: 11, fontWeight: '800', letterSpacing: 3, marginBottom: 6 },
  title: { color: '#f5f7fb', fontSize: 28, fontWeight: '800', marginBottom: 4 },
  inner: { paddingHorizontal: 20, paddingBottom: 12, width: '100%', maxWidth: 700, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 12 },
  tile: { width: '48%', minHeight: 190, backgroundColor: '#172133', borderRadius: 16, borderTopWidth: 5, padding: 12, marginBottom: 14 },
  tileAction: { fontSize: 18, fontWeight: '800' },
  tileLabel: { color: '#b8c5d8', fontSize: 12, marginTop: 3 },
  tileCount: { color: '#f5f7fb', fontSize: 30, fontWeight: '800', marginVertical: 8 },
  tileTask: { color: '#d8e2f1', fontSize: 13, lineHeight: 19 },
  backBtn: { paddingVertical: 14 },
  backText: { color: '#78e2c3', fontWeight: '700', fontSize: 16 },
  qTitle: { fontSize: 28, fontWeight: '800' },
  card: { backgroundColor: '#172133', borderRadius: 18, padding: 16, marginVertical: 10 },
  cardTitle: { color: '#f5f7fb', fontSize: 19, fontWeight: '700', marginBottom: 8 },
  input: { backgroundColor: '#0c1423', color: '#f5f7fb', padding: 16, borderRadius: 14, fontSize: 17, marginBottom: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 6 },
  mini: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  btn: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, marginRight: 8, marginBottom: 8, minHeight: 44, justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '700' },
  task: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginBottom: 10 },
  event: { backgroundColor: '#172133', borderRadius: 14, padding: 14, marginTop: 10, borderLeftWidth: 4, borderLeftColor: '#7ab8ff' },
  editor: { backgroundColor: '#0f1828', borderRadius: 14, padding: 12, marginTop: 10 },
  hourRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1d2a40', minHeight: 48 },
  hourLabel: { width: 64, color: '#7e8ca1', fontSize: 12, paddingTop: 10 },
  hourBody: { flex: 1 },
  hourEmpty: { height: 48, justifyContent: 'center', alignItems: 'flex-end', paddingRight: 12 },
  hourPlus: { color: '#2a3a52', fontSize: 22 },
  banner: { backgroundColor: '#172133', marginHorizontal: 12, marginTop: 6, borderRadius: 16, padding: 14 },
  body: { color: '#edf1f8', fontSize: 17, lineHeight: 24 },
  done: { textDecorationLine: 'line-through', color: '#7e8ca1' },
  muted: { color: '#a7b5c8', fontSize: 15, lineHeight: 22 },
  small: { color: '#95a5bc', fontSize: 13 },
  notice: { color: '#7e8ca1', fontSize: 12, textAlign: 'center', marginTop: 20 },
  statRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  stat: { width: '31.5%', backgroundColor: '#172133', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 8, alignItems: 'center' },
  statValue: { color: '#78e2c3', fontSize: 28, fontWeight: '800' },
  statLabel: { color: '#a7b5c8', fontSize: 11, marginTop: 4, textAlign: 'center' },
  barTrack: { height: 10, borderRadius: 5, backgroundColor: '#2a3a52', marginTop: 4, overflow: 'hidden' },
  barNum: { color: '#a7b5c8', fontSize: 10, marginBottom: 2 },
  dayCell: { width: '14.2857%', height: 56, padding: 2 },
  dayInner: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  dayNum: { color: '#edf1f8', fontSize: 16, fontWeight: '600' },
  dayDots: { color: '#78e2c3', fontSize: 12, lineHeight: 14 },
  capture: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4, backgroundColor: '#0c1220' },
  nav: { flexDirection: 'row', padding: 8, backgroundColor: '#111a2b' },
  navItem: { flex: 1, paddingVertical: 18, borderRadius: 14 },
  navActive: { backgroundColor: '#243b39' },
  navText: { color: '#92a2b9', textAlign: 'center', fontSize: 14, fontWeight: '600' },
  bubble: { position: 'absolute', left: 0, top: 0, width: BUB, height: BUB, borderRadius: BUB / 2, backgroundColor: '#78e2c3', alignItems: 'center', justifyContent: 'center', zIndex: 50, elevation: 8, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  bubbleText: { color: '#10241f', fontSize: 17, fontWeight: '900' },
  bubbleBar: { position: 'absolute', right: 12, backgroundColor: '#172133', borderRadius: 24, paddingTop: 12, paddingLeft: 12, paddingRight: 4, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', zIndex: 40, elevation: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: '#0f1828', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  sheetSwitch: { flexDirection: 'row', padding: 8, paddingBottom: 24, backgroundColor: '#111a2b' },
  switchBtn: { flex: 1, paddingVertical: 18, borderRadius: 14 },
});
