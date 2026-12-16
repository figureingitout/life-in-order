import React, { useRef, useState } from 'react';
import { View, Text, Pressable, Animated, PanResponder } from 'react-native';

const W = 92;

export default function SwipeRow({ children, onDelete }) {
  const x = useRef(new Animated.Value(0)).current;
  const openRef = useRef(false);
  const startRef = useRef(0);
  const cbRef = useRef(null);
  cbRef.current = onDelete;
  const [h, setH] = useState(0);

  const snap = to => {
    openRef.current = to < 0;
    Animated.spring(x, { toValue: to, useNativeDriver: true, bounciness: 0 }).start();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && (g.dx < 0 || openRef.current),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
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
      <Animated.View style={{ position: 'absolute', right: 0, top: 0, width: W, height: h, opacity: fade }}>
        <Pressable
          onPress={() => {
            snap(0);
            if (cbRef.current) cbRef.current();
          }}
          style={{ flex: 1, backgroundColor: '#ff6b6b', alignItems: 'center', justifyContent: 'center', borderRadius: 12 }}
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
