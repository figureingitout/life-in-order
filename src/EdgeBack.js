import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, PanResponder } from 'react-native';
import { buzzLift } from './haptics';

// Swipe from the left edge of the screen to go back, like Safari on the iPhone.
// Only a swipe that starts right at the edge counts, so swiping between Day and Notes still works.

// Screens inside the app (a Team job, a recording) say they have a "back" while they are showing.
// The newest one wins. The app draws one EdgeBack for them.
const backs = [];
const subs = new Set();
const tell = () => subs.forEach(f => f());
export function useEdgeBack(on, fn) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!on) return undefined;
    const entry = () => ref.current();
    backs.push(entry);
    tell();
    return () => {
      const i = backs.indexOf(entry);
      if (i >= 0) backs.splice(i, 1);
      tell();
    };
  }, [on]);
}
export function useTopBack() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw(n => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return backs.length ? backs[backs.length - 1] : null;
}

const EDGE = 22; // how close to the edge the swipe must start
const GO = 70; // how far it must go

// Put this last inside a full-screen view. onBack runs when the swipe is long enough.
export default function EdgeBack({ onBack, enabled = true, top = 0 }) {
  const dx = useRef(new Animated.Value(0)).current;
  const L = useRef({});
  L.current = { onBack };
  const buzzed = useRef(false);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) => g.dx > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onMoveShouldSetPanResponderCapture: (_e, g) => g.dx > 6 && Math.abs(g.dx) > Math.abs(g.dy) * 1.2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        buzzed.current = false;
        dx.setValue(0);
      },
      onPanResponderMove: (_e, g) => {
        const d = Math.max(0, g.dx);
        dx.setValue(d);
        if (d >= GO && !buzzed.current) {
          buzzed.current = true;
          buzzLift();
        }
      },
      onPanResponderRelease: (_e, g) => {
        const go = g.dx >= GO || (g.dx > 30 && g.vx > 0.5);
        Animated.timing(dx, { toValue: 0, duration: 160, useNativeDriver: true }).start();
        if (go && L.current.onBack) L.current.onBack();
      },
      onPanResponderTerminate: () => Animated.timing(dx, { toValue: 0, duration: 160, useNativeDriver: true }).start(),
    })
  ).current;
  if (!enabled) return null;
  // A round arrow follows the finger in from the edge, so you can see it is going back.
  const x = dx.interpolate({ inputRange: [0, GO, GO * 3], outputRange: [-44, 14, 30], extrapolate: 'clamp' });
  const fade = dx.interpolate({ inputRange: [0, 20, GO], outputRange: [0, 0.6, 1], extrapolate: 'clamp' });
  return (
    <View {...pan.panHandlers} accessible={false} style={{ position: 'absolute', left: 0, top, bottom: 0, width: EDGE, zIndex: 50, overflow: 'visible' }}>
      <Animated.View pointerEvents='none' style={{ position: 'absolute', top: '45%', left: 0, width: 40, height: 40, borderRadius: 20, backgroundColor: '#78e2c3', alignItems: 'center', justifyContent: 'center', opacity: fade, transform: [{ translateX: x }] }}>
        <Text style={{ color: '#10241f', fontSize: 24, fontWeight: '800', marginTop: -3 }}>{'\u2039'}</Text>
      </Animated.View>
    </View>
  );
}
