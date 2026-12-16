import React, { useRef } from 'react';
import { View, Text, PanResponder } from 'react-native';

export default function DragGrip({ text, task, onDragStart, onDragMove, onDragEnd }) {
  const cb = useRef({});
  cb.current = { text, task, onDragStart, onDragMove, onDragEnd };
  const on = useRef(false);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        on.current = true;
        const c = cb.current;
        if (c.onDragStart) c.onDragStart(c.text, c.task || null);
      },
      onPanResponderMove: (_e, g) => {
        if (on.current && cb.current.onDragMove) cb.current.onDragMove(g.moveX, g.moveY);
      },
      onPanResponderRelease: (_e, g) => {
        if (!on.current) return;
        on.current = false;
        const c = cb.current;
        if (c.onDragEnd) c.onDragEnd(g.moveX, g.moveY, c.text);
      },
      onPanResponderTerminate: () => {
        if (!on.current) return;
        on.current = false;
        const c = cb.current;
        if (c.onDragEnd) c.onDragEnd(-1, -1, '');
      },
    })
  ).current;
  return (
    <View {...pan.panHandlers} accessible accessibilityLabel={'Drag ' + text} hitSlop={{ top: 6, bottom: 6 }} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#7e8ca1', fontSize: 24, lineHeight: 28 }}>{'\u2261'}</Text>
    </View>
  );
}
