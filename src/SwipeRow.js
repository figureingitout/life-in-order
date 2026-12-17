import React, { useRef, useState, useEffect } from 'react';
import { View, Text, Pressable, Animated, PanResponder } from 'react-native';

const W = 92;
let closeOther = null; // only one row stays open at a time

export default function SwipeRow({ children, onDelete, gap = 0, radius = 12 }) {
  const x = useRef(new Animated.Value(0)).current;
  const openRef = useRef(false);
  const startRef = useRef(0);
  const cbRef = useRef(null);
  cbRef.current = onDelete;
  const [h, setH] = useState(0);

  const shut = useRef(() => snapRef.current(0)).current;
  const snapRef = useRef(null);
  const snap = to => {
    openRef.current = to < 0;
    if (to < 0) closeOther = shut;
    else if (closeOther === shut) closeOther = null;
    Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 0 }).start();
  };
  snapRef.current = snap;
  useEffect(() => () => {
    if (closeOther === shut) closeOther = null;
  }, []);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && (g.dx < 0 || openRef.current),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (closeOther && closeOther !== shut) closeOther();
        startRef.current = openRef.current ? -W : 0;
      },
      onPanResponderMove: (_e, g) => {
        x.setValue(Math.max(-W - 24, Math.min(0, startRef.current + g.dx)));
      },
      onPanResponderRelease: (_e, g) => {
        snap(startRef.current + g.dx < -W / 2 ? -W : 0);
      },
      onPanResponderTerminate: () => snap(openRef.current ? -W : 0),
    })
  ).current;

  const fade = x.interpolate({ inputRange: [-W, -8, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' });

  return (
    <View style={{ overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', right: 0, top: gap, width: W, height: Math.max(0, h - gap * 2), opacity: fade }}>
        <Pressable
          onPress={() => {
            snap(0);
            if (cbRef.current) cbRef.current();
          }}
          accessibilityRole='button'
          accessibilityLabel='Delete'
          style={{ flex: 1, marginLeft: 8, backgroundColor: '#ff6b6b', alignItems: 'center', justifyContent: 'center', borderRadius: radius }}
        >
          <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>Delete</Text>
        </Pressable>
      </Animated.View>
      <Animated.View onLayout={e => setH(e.nativeEvent.layout.height)} style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}
