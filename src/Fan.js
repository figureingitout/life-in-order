import React, { useRef, useState, useEffect } from 'react';
import { View, Text, Pressable, Animated } from 'react-native';

const BTN = 60;
const GAP = 52;
const HIDDEN = ['Routines'];

export default function Fan({ items: allItems, active, onSelect, onDouble, bottom }) {
  const items = allItems.filter(it => HIDDEN.indexOf(it.key) < 0);
  const [open, setOpen] = useState(false);
  const t = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  useEffect(() => {
    Animated.spring(t, { toValue: open ? 1 : 0, friction: 7, tension: 80, useNativeDriver: true }).start();
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      onDouble();
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      setOpen(true);
    }, 280);
  };
  const pick = key => {
    setOpen(false);
    onSelect(key);
  };

  const n = items.length;
  const base = bottom == null ? 24 : bottom;
  return (
    <View pointerEvents='box-none' style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {open && <Pressable onPress={() => setOpen(false)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(5,10,20,0.55)' }} />}
      {items.map((it, i) => {
        const dist = BTN + 14 + i * GAP;
        const curve = n > 1 ? Math.round(46 * Math.sin((i / (n - 1)) * Math.PI)) : 0;
        const on = active === it.key;
        return (
          <Animated.View
            key={it.key}
            pointerEvents={open ? 'auto' : 'none'}
            style={{
              position: 'absolute',
              right: 16 + curve,
              bottom: base + dist - 6,
              opacity: t,
              transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [dist, 0] }) }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            }}
          >
            <Pressable onPress={() => pick(it.key)} style={{ minWidth: 120, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 22, backgroundColor: on ? '#78e2c3' : '#17233a', borderWidth: 1, borderColor: on ? '#78e2c3' : '#2a3a52', alignItems: 'center' }}>
              <Text style={{ color: on ? '#0b1220' : it.color || '#f2f6ff', fontSize: 16, fontWeight: '700' }}>{it.label}</Text>
            </Pressable>
          </Animated.View>
        );
      })}
      <Pressable onPress={press} style={{ position: 'absolute', right: 16, bottom: base, width: BTN, height: BTN, borderRadius: BTN / 2, backgroundColor: '#78e2c3', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
        <Text style={{ color: '#0b1220', fontSize: open ? 22 : 14, fontWeight: '800' }}>{open ? 'X' : 'Menu'}</Text>
      </Pressable>
    </View>
  );
}
