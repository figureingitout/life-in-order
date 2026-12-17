import React, { useRef, useState } from 'react';
import { View, Text, Pressable, Animated } from 'react-native';
import { buzzTap, buzzDone } from './haptics';

// A stop button that a stray touch can't set off: hold it (the bar fills) or tap it twice quickly.
// One tap only shows a hint.
const HOLD_MS = 600;

export default function StopButton({ label, onStop, color }) {
  const fill = useRef(new Animated.Value(0)).current;
  const last = useRef(0);
  const done = useRef(false);
  const [hint, setHint] = useState(false);
  const c = color || '#ff8a8a';

  const stop = () => {
    if (done.current) return;
    done.current = true;
    buzzDone();
    setHint(false);
    onStop();
    setTimeout(() => { done.current = false; }, 800);
  };
  const pressIn = () => {
    fill.setValue(0);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, useNativeDriver: false }).start();
  };
  const pressOut = () => {
    fill.stopAnimation();
    Animated.timing(fill, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };
  const press = () => {
    const now = Date.now();
    if (now - last.current < 320) {
      last.current = 0;
      return stop();
    }
    last.current = now;
    buzzTap();
    setHint(true);
  };

  return (
    <View style={{ marginTop: 10 }}>
      <Pressable onPressIn={pressIn} onPressOut={pressOut} onPress={press} onLongPress={stop} delayLongPress={HOLD_MS} accessibilityRole='button' accessibilityLabel={label} accessibilityHint='Hold, or tap twice, to stop' accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={stop} style={{ alignSelf: 'flex-start', borderRadius: 12, overflow: 'hidden', borderWidth: 1.5, borderColor: c, backgroundColor: '#1d1f22' }}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: c, opacity: 0.35, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
        <Text style={{ color: c, fontSize: 16, fontWeight: '700', paddingHorizontal: 18, paddingVertical: 11 }}>{label}</Text>
      </Pressable>
      <Text style={{ color: hint ? '#ffd180' : '#b3b9c2', fontSize: 13, marginTop: 6 }}>{hint ? 'Still recording. Hold the button, or tap it twice, to stop.' : 'Hold, or tap twice, to stop.'}</Text>
    </View>
  );
}
