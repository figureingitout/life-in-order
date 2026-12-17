import React, { useRef } from 'react';
import { View, Text, Pressable, PanResponder } from 'react-native';
import { s } from './styles';

// The round button that checks something off.
export function Check({ done, onPress, label }) {
  return (
    <Pressable onPress={onPress} accessibilityRole='checkbox' accessibilityLabel={label} accessibilityState={{ checked: !!done }} style={({ pressed }) => ({ width: 48, height: 48, opacity: pressed ? 0.5 : 1 })}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: done ? '#78e2c3' : '#b3b9c2', backgroundColor: done ? '#78e2c3' : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {!!done && <Text style={{ color: '#10241f', fontSize: 16, fontWeight: '900', lineHeight: 20 }}>{'\u2713'}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

// One task: title, one short line, and the round button. Tapping the title opens the rest, and holding it shows the menu.
// drag: { task, start, move, end }. Then holding the task and moving it drags it (to the matrix);
// holding and letting go without moving still shows the menu.
export default function TaskRow({ title, line, late, color, done, onPress, onHold, onToggle, drag, children }) {
  const D = useRef({});
  D.current.drag = drag;
  D.current.onHold = onHold;
  D.current.title = title;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => !!D.current.armed && Math.abs(g.dx) + Math.abs(g.dy) > 6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        D.current.dragging = true;
      },
      onPanResponderMove: (_e, g) => {
        const d = D.current.drag;
        if (d) d.move(g.moveX, g.moveY);
      },
      onPanResponderRelease: (_e, g) => {
        const d = D.current.drag;
        D.current.armed = false;
        D.current.dragging = false;
        if (d) d.end(g.moveX, g.moveY, D.current.title);
      },
      onPanResponderTerminate: () => {
        const d = D.current.drag;
        D.current.armed = false;
        D.current.dragging = false;
        if (d) d.end(-1, -1, '');
      },
    })
  ).current;
  const longPress = () => {
    const d = D.current.drag;
    if (!d) return onHold && onHold();
    D.current.armed = true;
    D.current.dragging = false;
    d.start(title, d.task);
    return undefined;
  };
  const pressOut = () => {
    if (!D.current.armed || D.current.dragging) return;
    // The press also ends when the finger starts to move, just before the drag takes over.
    // So wait a moment: if no drag started, it was held and let go, and that shows the menu.
    setTimeout(() => {
      if (!D.current.armed || D.current.dragging) return;
      D.current.armed = false;
      const d = D.current.drag;
      if (d) d.end(-1, -1, '');
      if (D.current.onHold) D.current.onHold();
    }, 120);
  };
  return (
    <View {...(drag ? pan.panHandlers : {})} style={[s.task, { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 4, paddingRight: 4, marginBottom: 6, borderLeftWidth: 4, borderLeftColor: color || '#585d66' }, done && { opacity: 0.7 }]}>
      <Pressable onPress={onPress} onLongPress={longPress} onPressOut={pressOut} delayLongPress={400} accessibilityRole='button' accessibilityLabel={title + (line ? ', ' + line : '')} style={{ flex: 1, minHeight: 48, justifyContent: 'center', paddingVertical: 4 }}>
        <Text style={[s.body, done && s.done]} numberOfLines={2}>{title}</Text>
        {!!line && <Text style={[s.small, late && { color: '#ff9797' }]} numberOfLines={1}>{line}</Text>}
      </Pressable>
      {children}
      {!!onToggle && <Check done={done} onPress={onToggle} label={(done ? 'Reopen ' : 'Finish ') + title} />}
    </View>
  );
}
