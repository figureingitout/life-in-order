import React, { useRef, useState, useEffect, useContext, createContext } from 'react';
import { View, Text, Pressable, Animated, PanResponder } from 'react-native';

import { buzzPick } from './haptics';

const W = 92;
// On pages that slide sideways, a quick slide turns the page. Resting a finger on the row this long first opens its buttons.
const REST = 200;
export const InPages = createContext(false);
const timeOf = e => e.nativeEvent.timestamp || Date.now();
let closeOther = null; // only one row stays open at a time

// Closes the open row, if there is one. Returns true when it did.
export const closeOpenRow = () => {
  if (!closeOther) return false;
  closeOther();
  return true;
};

// Slide left for Delete. With onLead, sliding right shows a second button, such as Pin.
export default function SwipeRow({ children, onDelete, onLead, leadLabel, gap = 0, radius = 12 }) {
  const x = useRef(new Animated.Value(0)).current;
  const openRef = useRef(0);
  const startRef = useRef(0);
  const cbRef = useRef({});
  const inPages = useContext(InPages);
  const downAt = useRef(0);
  cbRef.current = { onDelete, onLead, inPages };
  const [h, setH] = useState(0);

  const snapRef = useRef(null);
  const shut = useRef(() => snapRef.current(0)).current;
  const snap = to => {
    openRef.current = to;
    if (to) closeOther = shut;
    else if (closeOther === shut) closeOther = null;
    Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 0 }).start();
  };
  snapRef.current = snap;
  useEffect(() => () => {
    if (closeOther === shut) closeOther = null;
  }, []);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: e => {
        downAt.current = timeOf(e);
        return false;
      },
      onMoveShouldSetPanResponder: (e, g) => (!cbRef.current.inPages || openRef.current !== 0 || timeOf(e) - downAt.current >= REST) && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && (g.dx < 0 || openRef.current !== 0 || !!cbRef.current.onLead),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (closeOther && closeOther !== shut) closeOther();
        startRef.current = openRef.current;
        if (cbRef.current.inPages && !openRef.current) buzzPick();
      },
      onPanResponderMove: (_e, g) => {
        x.setValue(Math.max(-W - 24, Math.min(cbRef.current.onLead ? W + 24 : 0, startRef.current + g.dx)));
      },
      onPanResponderRelease: (_e, g) => {
        const at = startRef.current + g.dx;
        snap(at < -W / 2 ? -W : at > W / 2 && cbRef.current.onLead ? W : 0);
      },
      onPanResponderTerminate: () => snap(openRef.current),
    })
  ).current;

  const side = (right, label, color, ink, name) => (
    <Animated.View
      style={[
        { position: 'absolute', top: gap, width: W, height: Math.max(0, h - gap * 2) },
        right ? { right: 0 } : { left: 0 },
        { opacity: x.interpolate(right ? { inputRange: [-W, -8, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' } : { inputRange: [0, 8, W], outputRange: [0, 0, 1], extrapolate: 'clamp' }) },
      ]}
    >
      <Pressable
        onPress={() => {
          snap(0);
          if (cbRef.current[name]) cbRef.current[name]();
        }}
        accessibilityRole='button'
        accessibilityLabel={label}
        style={[{ flex: 1, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderRadius: radius }, radius > 0 && (right ? { marginLeft: 8 } : { marginRight: 8 })]}
      >
        <Text style={{ color: ink, fontWeight: '800', fontSize: 15 }}>{label}</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={{ overflow: 'hidden' }}>
      {!!onLead && side(false, leadLabel, '#ffd180', '#10241f', 'onLead')}
      {side(true, 'Delete', '#ff8a8a', '#10241f', 'onDelete')}
      <Animated.View onLayout={e => setH(e.nativeEvent.layout.height)} style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}
