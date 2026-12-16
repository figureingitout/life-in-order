import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { buzzPick } from './haptics';

const line = { stroke: 'currentColor', strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const ICONS = {
  Today: <><Circle cx='12' cy='12' r='9' {...line} /><Path d='M8 12.5l2.8 2.8L16 9.5' {...line} /></>,
  Calendar: <><Rect x='3.5' y='5' width='17' height='15.5' rx='3' {...line} /><Path d='M3.5 10h17M8 3v4M16 3v4' {...line} /></>,
  Report: <Path d='M5 20v-7M12 20V5M19 20v-10' {...line} />,
  Settings: <><Path d='M4 7h9M19 7h1M4 17h1M11 17h9' {...line} /><Circle cx='16' cy='7' r='2.6' {...line} /><Circle cx='8' cy='17' r='2.6' {...line} /></>,
};
// Record sits in the middle. It is a button, not a page.
const TABS = ['Settings', 'Calendar', 'Record', 'Today', 'Report'];

export default function TabBar({ active, onSelect, record }) {
  return (
    <View accessibilityRole='tablist' style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1d2a40', backgroundColor: '#0c1220' }}>
      {TABS.map(k => {
        if (k === 'Record') return <View key={k} style={{ flex: 1, alignItems: 'center' }}>{record}</View>;
        const color = active === k ? '#78e2c3' : '#92a2b9';
        return (
          <Pressable
            key={k}
            onPress={() => {
              buzzPick();
              onSelect(k);
            }}
            accessibilityRole='tab'
            accessibilityLabel={k}
            accessibilityState={{ selected: active === k }}
            style={({ pressed }) => ({ flex: 1, minHeight: 52, paddingTop: 7, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}
          >
            <Svg width={24} height={24} viewBox='0 0 24 24' color={color}>{ICONS[k]}</Svg>
            <Text style={{ color, fontSize: 11, fontWeight: '600', marginTop: 2 }}>{k}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
