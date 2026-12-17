import React, { useState, useEffect } from 'react';
import { Text } from 'react-native';

const sizeStr = b => {
  const n = Number(b) || 0;
  if (n <= 0) return '0 MB';
  if (n >= 1073741824) return (n / 1073741824).toFixed(2) + ' GB';
  if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
  return Math.max(1, Math.round(n / 1024)) + ' KB';
};

export default function StorageLine({ supabase, tick }) {
  const [total, setTotal] = useState(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    supabase
      .from('life_recordings')
      .select('audio_bytes')
      .is('deleted_at', null)
      .then(r => {
        if (!live || r.error) return;
        const rows = r.data || [];
        setCount(rows.length);
        setTotal(rows.reduce((a, x) => a + (Number(x.audio_bytes) || 0), 0));
      });
    return () => {
      live = false;
    };
  }, [supabase, tick]);

  if (total == null) return null;
  return (
    <Text style={{ color: '#b2b8c1', fontSize: 13, marginBottom: 6 }}>
      Audio stored: {sizeStr(total)} in {count} recording{count === 1 ? '' : 's'}
    </Text>
  );
}
