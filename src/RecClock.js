import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';

// The recording time. It updates by itself every second, so the rest of the app does not have to.
export default function RecClock({ clock, style }) {
  const [secs, setSecs] = useState(clock.current.secs);
  useEffect(() => {
    const c = clock.current;
    setSecs(c.secs);
    c.show = setSecs;
    return () => {
      if (c.show === setSecs) c.show = null;
    };
  }, [clock]);
  const x = secs % 60;
  return <Text style={style}>{Math.floor(secs / 60) + ':' + (x < 10 ? '0' + x : x)}</Text>;
}
