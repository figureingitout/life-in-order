import React, { useRef } from 'react';
import { View, Animated, PanResponder } from 'react-native';
import { s } from './styles';

export default function SwipeSheet({ onClose, children }) {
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
        if (g.dy > 90 || g.vy > 1.0) {
          Animated.timing(y, { toValue: 800, duration: 160, useNativeDriver: true }).start(() => {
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
      <View {...pan.panHandlers} style={{ paddingTop: 12, paddingBottom: 10, alignItems: 'center' }}>
        <View style={{ width: 48, height: 5, borderRadius: 3, backgroundColor: '#4a5a78' }} />
      </View>
      {children}
    </Animated.View>
  );
}
