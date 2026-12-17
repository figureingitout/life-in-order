import React, { useState, useEffect } from 'react';
import { Text } from 'react-native';
import Photos from './Photos';

export default function PhotosHost({ visible, supabase, userId, geminiKey, onChanged, reloadTick }) {
  const [uid, setUid] = useState(userId || null);

  useEffect(() => {
    if (uid || !supabase) return;
    supabase.auth.getUser().then(r => {
      if (r && r.data && r.data.user) setUid(r.data.user.id);
    });
  }, [supabase, uid]);

  if (!supabase) return <Text style={{ color: '#ff9797', marginTop: 8 }}>Photos could not start: no connection to the server.</Text>;
  if (!uid) return <Text style={{ color: '#b5bbc4', marginTop: 8 }}>Loading...</Text>;
  return <Photos visible={visible} supabase={supabase} userId={uid} geminiKey={geminiKey} onChanged={onChanged} reloadTick={reloadTick} />;
}
