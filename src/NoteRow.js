import React, { useRef, useEffect } from 'react';
import { View, Text, Pressable, PanResponder } from 'react-native';
import { openMenu } from './HoldMenu';
import { DotsBtn } from './MenuList';
import { buzzLift } from './haptics';
import { DrawingView } from './Draw';

// One note in the list. Tap to open. Hold still for the menu, or hold and drag to put it in a box.
export default function NoteRow({ title, date, preview, folder, drawing, pinned, first, onOpen, onDelete, onPin, dragText, onDragStart, onDragMove, onDragEnd }) {
  const cb = useRef({});
  cb.current = { dragText, onDragMove, onDragEnd };
  const held = useRef(false);
  const moving = useRef(false);
  const wait = useRef(null);
  useEffect(() => () => clearTimeout(wait.current), []);
  const finish = (x, y) => {
    if (!held.current) return;
    held.current = false;
    moving.current = false;
    if (cb.current.onDragEnd) cb.current.onDragEnd(x, y, cb.current.dragText);
  };
  // Takes over from the tap once the note has been held, so the same finger can carry it.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) => held.current && Math.hypot(g.dx, g.dy) > 6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        moving.current = true;
        clearTimeout(wait.current);
      },
      onPanResponderMove: (_e, g) => {
        if (held.current && cb.current.onDragMove) cb.current.onDragMove(g.moveX, g.moveY);
      },
      onPanResponderRelease: (_e, g) => finish(g.moveX, g.moveY),
      onPanResponderTerminate: () => finish(-1, -1),
    })
  ).current;
  const menu = () => openMenu(title, [
    { label: pinned ? 'Unpin' : 'Pin', onPress: onPin },
    { label: 'Open', onPress: onOpen },
    { label: 'Delete', danger: true, onPress: onDelete },
  ]);
  const stayed = () => {
    clearTimeout(wait.current);
    if (!held.current || moving.current) return;
    finish(-1, -1);
    menu();
  };
  const lift = () => {
    if (!dragText || !onDragStart) {
      buzzLift();
      return menu();
    }
    held.current = true;
    onDragStart(dragText);
    // Still not moving: show the menu without waiting for the finger to lift.
    wait.current = setTimeout(stayed, 350);
    return undefined;
  };
  // Held, then let go without moving.
  const letGo = () => setTimeout(stayed, 30);

  return (
    <View {...pan.panHandlers}>
        <Pressable
          onPress={onOpen}
          onLongPress={lift}
          delayLongPress={400}
          onPressOut={letGo}
          accessibilityRole='button'
          accessibilityLabel={title + ', ' + date + (pinned ? ', pinned' : '')}
          accessibilityActions={[{ name: 'pin', label: pinned ? 'Unpin' : 'Pin' }, { name: 'delete', label: 'Delete' }]}
          onAccessibilityAction={e => (e.nativeEvent.actionName === 'delete' ? onDelete() : onPin())}
          style={{ backgroundColor: '#36393f', paddingLeft: 16 }}
        >
          <View style={[{ flexDirection: 'row', alignItems: 'center', minHeight: 62, paddingVertical: 10, paddingRight: 50 }, !first && { borderTopWidth: 1, borderTopColor: '#585d66' }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ color: '#f2f6ff', fontSize: 17, fontWeight: '700' }}>{title}</Text>
              <Text numberOfLines={1} style={{ color: '#b4bac3', fontSize: 15, marginTop: 2 }}>
                <Text style={{ color: '#d2d6dc' }}>{date}</Text>
                {'  ' + preview}
              </Text>
              {!!folder && <Text numberOfLines={1} style={{ color: '#b4bac3', fontSize: 13, marginTop: 2 }}>{folder}</Text>}
            </View>
            {!!drawing && <View style={{ marginLeft: 10, height: 44, overflow: 'hidden', borderRadius: 8 }}><DrawingView drawing={drawing} width={100} /></View>}
          </View>
        </Pressable>
        <View style={{ position: 'absolute', right: 2, top: 0, bottom: 0, justifyContent: 'center' }}><DotsBtn label={'More for ' + title} onPress={menu} /></View>
    </View>
  );
}
