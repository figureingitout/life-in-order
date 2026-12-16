import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Input, Btn } from './ui';
import { DrawingView } from './Draw';
import NotesHub from './NotesHub';

export default function NotesPage({
  pins, pinOpen, setPinOpen, pinText, setPinText, addPin, editPin, setEditPin, savePin, removePin,
  setDrawFor, winW, supabase, reload, newTick, onEditing, onNoteDeleted,
  onDragStart, onDragMove, onDragEnd,
}) {
  const trackEditing = v => {
    if (onEditing) onEditing(v);
  };

  return (
    <View>
      {!!supabase && (
        <NotesHub onDeleted={onNoteDeleted} supabase={supabase} notes={pins} reload={reload} winW={winW} onEditing={trackEditing} newTick={newTick} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} />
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

    </View>
  );
}
