import React, { useState } from 'react';
import { View, Pressable, Animated } from 'react-native';
import { buzzPick } from './haptics';
import { radius, font } from './tokens';

const ALL = [
  { id: 'plan', label: 'Day' },
  { id: 'notes', label: 'Notes' },
  { id: 'reminders', label: 'Reminders' },
  { id: 'team', label: 'Team' },
  { id: 'matrix', label: 'Matrix' },
];
const label = { position: 'absolute', left: 2, right: 2, textAlign: 'center', fontSize: Math.min(font.button, 14) };

// The Day / Notes / Photos / Reminders / Team row. The green part follows the page as it slides.
// tabs: the page ids to show, in order (pages can be hidden in Settings).
export default function PageTabs({ value, onChange, x, width, tabs }) {
  const TABS = tabs ? ALL.filter(t => tabs.includes(t.id)) : ALL;
  const [w, setW] = useState(0);
  const one = w / TABS.length;
  const end = -(TABS.length - 1) * width;
  return (
    <View style={{ backgroundColor: '#1d1f23', borderRadius: radius.md, padding: 2, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row' }} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: one, borderRadius: radius.sm, backgroundColor: '#78e2c3', transform: [{ translateX: x.interpolate({ inputRange: [end, 0], outputRange: [one * (TABS.length - 1), 0], extrapolate: 'clamp' }) }] }} />}
        {TABS.map((t, i) => {
          const near = [-(i + 1) * width, -i * width, -(i - 1) * width];
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                buzzPick();
                onChange(t.id);
              }}
              hitSlop={{ top: 2, bottom: 2 }}
              accessibilityRole='button'
              accessibilityLabel={t.label}
              accessibilityState={{ selected: t.id === value }}
              style={({ pressed }) => ({ flex: 1, height: 40, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
            >
              <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[label, { color: '#d2d6dc', fontWeight: '600', opacity: x.interpolate({ inputRange: near, outputRange: [1, 0, 1], extrapolate: 'clamp' }) }]}>{t.label}</Animated.Text>
              <Animated.Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[label, { color: '#10241f', fontWeight: '700', opacity: x.interpolate({ inputRange: near, outputRange: [0, 1, 0], extrapolate: 'clamp' }) }]}>{t.label}</Animated.Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
