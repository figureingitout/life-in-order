import React, { useRef } from 'react';
import { View, Text, PanResponder } from 'react-native';

export default function DragGrip({ text, task, onDragStart, onDragMove, onDragEnd, color }) {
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
  const ink = color || '#78e2c3';
  return (
    <View {...pan.panHandlers} accessible accessibilityLabel={'Drag ' + text} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ marginHorizontal: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: ink, fontSize: 20, fontWeight: '800', lineHeight: 22 }}>{'\u2261'}</Text>
      <Text style={{ color: ink, fontSize: 10, fontWeight: '800' }}>DRAG</Text>
    </View>
  );
}
