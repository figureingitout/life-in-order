import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { s } from './styles';
import { Btn, Input } from './ui';

const WHY = {
  401: 'Sign out, sign in again, then try once more. Nothing was deleted.',
  404: 'Deleting accounts is not switched on yet. Nothing was deleted.',
};

export default function DeleteAccount({ supabase, email, recording, onGone }) {
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const ready = word.trim().toUpperCase() === 'DELETE';

  const go = async () => {
    if (busy || !ready) return;
    setBusy(true);
    setMsg('');
    const { data, error } = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } }).catch(e => ({ data: null, error: e }));
    if (data && data.ok) return onGone();
    let why = error && error.context && WHY[error.context.status];
    if (!why) {
      try {
        why = (await error.context.json()).error;
      } catch (e) {}
    }
    setMsg(why || 'Could not finish. Check your connection and try again.');
    return setBusy(false);
  };

  return (
    <View>
      <Text style={s.cardTitle}>Delete your account</Text>
      <Text style={s.body}>{'This permanently deletes ' + (email || 'your account') + ' and everything in it: tasks, appointments, notes, sketches, routines, recordings, transcripts and photos. Your calendar link and Siri key stop working.'}</Text>
      <Text style={[s.body, { marginTop: 10 }]}>It happens right away and cannot be undone.</Text>
      {recording ? (
        <Text style={[s.small, { color: '#ff9797', marginTop: 14 }]}>Stop the recording first.</Text>
      ) : (
        <View style={{ marginTop: 16 }}>
          <Text style={[s.small, { marginBottom: 6 }]}>Type DELETE to confirm.</Text>
          <Input style={s.input} value={word} onChangeText={setWord} editable={!busy} placeholder='DELETE' placeholderTextColor='#b2b8c1' autoCapitalize='characters' autoCorrect={false} accessibilityLabel='Type DELETE to confirm' />
          <View style={s.row}><Btn solid color='#ff8a8a' disabled={!ready || busy} label={busy ? 'Deleting...' : 'Delete my account'} onPress={go} /></View>
        </View>
      )}
      {!!msg && <Text style={[s.small, { color: '#ff9797', marginTop: 8 }]}>{msg}</Text>}
    </View>
  );
}
