import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Input, Btn } from './ui';
import { DrawingView } from './Draw';
import NotesHub from './NotesHub';
import { qOf, niceDate, CAPS } from './util';

export default function NotesPage({
  pins, pinOpen, setPinOpen, pinText, setPinText, addPin, editPin, setEditPin, savePin, removePin,
  setDrawFor, winW, topPick, setTopPick, topToday, cands, today, toggleTop, toggle, openTaskTime,
  doNow, cap, saveCap, supabase, reload, newTick, onEditing,
}) {
  const [editing, setEditing] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const showRest = !supabase || (!editing && moreOpen);
  const trackEditing = v => {
    setEditing(v);
    if (onEditing) onEditing(v);
  };

  const miniRow = (t, tag, actions) => (
    <View key={t.id} style={s.task}>
      <Text style={s.body}>{t.title}</Text>
      {!!tag && <Text style={[s.small, { color: '#ff9797' }]}>{tag}</Text>}
      <View style={[s.row, { justifyContent: 'flex-end' }]}>
        {actions.map((a, i) => (
          <Btn key={i} solid={a.solid} label={a.label} color={a.color} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );

  return (
    <View>
      {!!supabase && (
        <NotesHub supabase={supabase} notes={pins} reload={reload} winW={winW} onEditing={trackEditing} newTick={newTick} />
      )}

      {!supabase && (
        <View style={s.paper}>
          <View style={s.pHead}>
            <Text style={s.pHeadText}>Notes</Text>
            <Text style={s.pHeadSub}>Tap a note to edit</Text>
          </View>
          <View style={{ padding: 12, minHeight: 120 }}>
            {pins.length === 0 && <Text style={s.pSub}>Nothing pinned. Pin anything you want to see every day.</Text>}
            {pins.map(p => (
              <View key={p.id} style={s.pLineIn}>
                {p.drawing ? (
                  <View style={{ flex: 1, paddingVertical: 6 }}>
                    <Pressable onPress={() => setDrawFor({ id: p.id, initial: p.drawing })}>
                      <DrawingView drawing={p.drawing} width={winW - 80} />
                    </Pressable>
                    <View style={s.row}>
                      <Btn label='Edit drawing' color='#2f6f5d' onPress={() => setDrawFor({ id: p.id, initial: p.drawing })} />
                      <Btn label='Delete' color='#b03a3a' onPress={() => removePin(p.id)} />
                    </View>
                  </View>
                ) : editPin && editPin.id === p.id ? (
                  <View style={{ flex: 1 }}>
                    <Input style={s.input} multiline autoFocus value={editPin.text} onChangeText={v => setEditPin({ id: p.id, text: v })} />
                    <View style={s.row}>
                      <Btn solid color='#2f6f5d' label='Save' onPress={savePin} />
                      <Btn label='Cancel' color='#6b6558' onPress={() => setEditPin(null)} />
                      <Btn label='Clear' color='#b03a3a' onPress={() => { setEditPin(null); removePin(p.id); }} />
                    </View>
                  </View>
                ) : (
                  <Pressable style={{ flex: 1, paddingVertical: 6 }} onPress={() => setEditPin({ id: p.id, text: p.body })}>
                    <Text style={s.pText}>{p.body}</Text>
                  </Pressable>
                )}
              </View>
            ))}
            {pinOpen && (
              <View style={{ marginTop: 8 }}>
                <Input style={s.input} placeholder='A note to keep in mind' placeholderTextColor='#8693a8' value={pinText} onChangeText={setPinText} onSubmitEditing={addPin} returnKeyType='done' autoFocus />
                <View style={s.row}>
                  <Btn solid color='#2f6f5d' label='Pin note' onPress={addPin} />
                  <Btn label='Cancel' color='#6b6558' onPress={() => { setPinOpen(false); setPinText(''); }} />
                </View>
              </View>
            )}
            {!pinOpen && (
              <View style={s.row}>
                <Btn label='+ Pin a note' color='#8a6200' onPress={() => setPinOpen(true)} />
                <Btn label='Draw' color='#8a6200' onPress={() => setDrawFor({ id: null, initial: null })} />
              </View>
            )}
          </View>
        </View>
      )}

      {!!supabase && !editing && (
        <Pressable onPress={() => setMoreOpen(v => !v)} style={s.card}>
          <Text style={s.cardTitle}>{(moreOpen ? 'Hide' : 'Show') + ' goals, radar and capacity'}</Text>
          <Text style={s.small}>{'Goals for Today: ' + topToday.length + ' of 3 picked'}</Text>
        </Pressable>
      )}

      {showRest && (
        <View>
          <View style={s.paper}>
            <View style={s.pHead}>
              <Text style={s.pHeadText}>Goals for Today</Text>
              <Btn label={topPick ? 'Done' : 'Pick'} color='#2b2a26' onPress={() => setTopPick(v => !v)} />
            </View>
            {[0, 1, 2].map(i => {
              const t = topToday[i];
              return (
                <View key={i} style={s.pLine}>
                  <Text style={s.pNum}>{i + 1}</Text>
                  {t ? (
                    <Pressable style={{ flex: 1 }} onPress={() => openTaskTime(t, true)}>
                      <Text style={[s.pText, t.done && s.pDone]}>{t.title}</Text>
                    </Pressable>
                  ) : (
                    <View style={{ flex: 1 }} />
                  )}
                  {!!t && (
                    <Pressable onPress={() => toggle(t)} style={s.pBox}>
                      <Text style={s.pBoxText}>{t.done ? '\u2713' : ''}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
            {topPick && (
              <View style={[s.editor, { margin: 10 }]}>
                <Text style={s.small}>{'Tap to pick (' + topToday.length + ' of 3)'}</Text>
                {cands.map(t => {
                  const on = t.top_date === today;
                  const q = qOf(t.quadrant);
                  return (
                    <View key={t.id} style={s.mini}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={s.body}>{t.title}</Text>
                        <Text style={[s.small, { color: q.color }]}>{q.action + (t.due_date ? ' - due ' + niceDate(t.due_date) : '')}</Text>
                      </View>
                      <Btn solid={on} label={on ? 'Picked' : 'Pick'} color='#ffd180' onPress={() => toggleTop(t)} />
                    </View>
                  );
                })}
                {cands.length === 0 && <Text style={s.muted}>No open tasks to pick from.</Text>}
              </View>
            )}
          </View>

          {doNow.length > 0 && (
            <View style={s.card}>
              <Text style={s.cardTitle}>On your radar</Text>
              <Text style={[s.small, { color: '#ff9797', marginBottom: 6 }]}>{'Do now (' + doNow.length + ')'}</Text>
              {doNow.slice(0, 5).map(t => miniRow(t, t.due_date && t.due_date < today ? 'Overdue - due ' + niceDate(t.due_date) : '', [{ solid: true, label: 'Done', onPress: () => toggle(t) }]))}
              {doNow.length > 5 && <Text style={s.small}>{'+' + (doNow.length - 5) + ' more in the Matrix'}</Text>}
            </View>
          )}

          <View style={s.card}>
            <Text style={s.cardTitle}>Daily capacity</Text>
            <Text style={s.small}>How many hours of scheduled time is a full day for you. Used when available hours are off in Settings.</Text>
            <View style={s.row}>
              {CAPS.map(v => (
                <Btn key={v} label={v + ' h'} color='#78e2c3' solid={cap === v} onPress={() => saveCap(v)} />
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
