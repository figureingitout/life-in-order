import React, { useRef } from 'react';
import { View, Animated, PanResponder } from 'react-native';
import { s } from './styles';

export default function SwipeSheet({ onClose, header, children }) {
  const y = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_e, g) => {
        if (g.dy > 0) y.setValue(g.dy);
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dy > 45 || g.vy > 0.4) {
          Animated.timing(y, { toValue: 900, duration: 160, useNativeDriver: true }).start(() => {
            y.setValue(0);
            closeRef.current();
          });
        } else {
          Animated.spring(y, { toValue: 0, useNativeDriver: true }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(y, { toValue: 0, useNativeDriver: true }).start();
      },
    })
  ).current;

  return (
    <Animated.View style={[s.sheet, { transform: [{ translateY: y }] }]}>
      <View {...pan.panHandlers} style={header ? { paddingTop: 10, alignItems: 'center' } : { paddingTop: 18, paddingBottom: 22, alignItems: 'center', minHeight: 64 }}>
        <View style={{ width: 56, height: 6, borderRadius: 3, backgroundColor: '#8a9099' }} />
        {header}
      </View>
      {children}
    </Animated.View>
  );
}
