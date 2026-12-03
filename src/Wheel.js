import React, { useRef, useEffect } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { DURS, durLabel } from './util';

const ITEM = 40;
const ROWS = 5;

export function Wheel({ items, value, onChange, width }) {
  const ref = useRef(null);
  const cur = useRef(-1);
  let idx = items.findIndex(x => x.value === value);
  if (idx < 0) idx = 0;

  useEffect(() => {
    if (cur.current !== idx && ref.current) {
      ref.current.scrollTo({ y: idx * ITEM, animated: false });
      cur.current = idx;
    }
  }, [idx]);

  const settle = e => {
    const y = e.nativeEvent.contentOffset.y;
    const i = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM)));
    cur.current = i;
    if (items[i].value !== value) onChange(items[i].value);
  };

  return (
    <View style={{ width, height: ITEM * ROWS, overflow: 'hidden' }}>
      <View pointerEvents='none' style={{ position: 'absolute', top: ITEM * 2, left: 4, right: 4, height: ITEM, backgroundColor: '#1d2c44', borderRadius: 10 }} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate='fast'
        nestedScrollEnabled
        scrollEventThrottle={16}
        contentOffset={{ x: 0, y: idx * ITEM }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
      >
        {items.map((x, i) => (
          <View key={i} style={{ height: ITEM, justifyContent: 'center', alignItems: 'center' }}>
            <Text style={{ color: i === idx ? '#f2f6ff' : '#6f7f98', fontSize: i === idx ? 22 : 18, fontWeight: i === idx ? '700' : '500' }}>{x.label}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const HOURS12 = Array.from({ length: 12 }, (_, i) => ({ label: String(i + 1), value: i + 1 }));
const MINS = Array.from({ length: 12 }, (_, i) => ({ label: (i * 5 < 10 ? '0' : '') + i * 5, value: i * 5 }));
const AMPM = [{ label: 'AM', value: 0 }, { label: 'PM', value: 1 }];
const LENS = DURS.map(d => ({ label: durLabel(d), value: d }));

export function TimeWheels({ h, m, onChange }) {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const pm = h >= 12 ? 1 : 0;
  const mm = (Math.round(m / 5) * 5) % 60;
  const set = (nh12, nm, npm) => onChange({ h: (nh12 % 12) + (npm ? 12 : 0), m: nm });
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}>
      <Wheel width={80} items={HOURS12} value={h12} onChange={v => set(v, mm, pm)} />
      <Text style={{ color: '#f2f6ff', fontSize: 22, fontWeight: '700' }}>:</Text>
      <Wheel width={80} items={MINS} value={mm} onChange={v => set(h12, v, pm)} />
      <Wheel width={80} items={AMPM} value={pm} onChange={v => set(h12, mm, v)} />
    </View>
  );
}

export function LengthWheel({ dur, onChange }) {
  const near = DURS.reduce((a, b) => (Math.abs(b - dur) < Math.abs(a - dur) ? b : a), DURS[0]);
  return (
    <View style={{ alignItems: 'center' }}>
      <Wheel width={160} items={LENS} value={near} onChange={onChange} />
    </View>
  );
}
