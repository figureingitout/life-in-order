import React, { useRef, useEffect, useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { DURS, durLabel } from './util';

const ITEM = 34;
const ROWS = 5;
const FADE = [1, 0.55, 0.3, 0.15];

export function Wheel({ items, value, onChange, width }) {
  const ref = useRef(null);
  const cur = useRef(-1);
  let idx = items.findIndex(x => x.value === value);
  if (idx < 0) idx = 0;
  const [live, setLive] = useState(idx);

  useEffect(() => {
    setLive(idx);
    if (cur.current !== idx && ref.current) {
      ref.current.scrollTo({ y: idx * ITEM, animated: false });
      cur.current = idx;
    }
  }, [idx]);

  const pos = e => Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM)));

  const settle = e => {
    const i = pos(e);
    cur.current = i;
    setLive(i);
    if (items[i].value !== value) onChange(items[i].value);
  };

  return (
    <View style={{ width, height: ITEM * ROWS, overflow: 'hidden' }}>
      <View pointerEvents='none' style={{ position: 'absolute', top: ITEM * 2, left: 2, right: 2, height: ITEM, backgroundColor: '#585d66', borderRadius: 8 }} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate='fast'
        nestedScrollEnabled
        scrollEventThrottle={16}
        contentOffset={{ x: 0, y: idx * ITEM }}
        onScroll={e => {
          const i = pos(e);
          if (i !== live) setLive(i);
        }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        contentContainerStyle={{ paddingVertical: ITEM * 2 }}
      >
        {items.map((x, i) => {
          const d = Math.abs(i - live);
          return (
            <View key={i} style={{ height: ITEM, justifyContent: 'center', alignItems: 'center' }}>
              <Text style={{ color: '#f2f6ff', fontSize: 20, fontWeight: d === 0 ? '500' : '400', opacity: FADE[Math.min(d, 3)] }}>{x.label}</Text>
            </View>
          );
        })}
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
      <Wheel width={56} items={HOURS12} value={h12} onChange={v => set(v, mm, pm)} />
      <Wheel width={56} items={MINS} value={mm} onChange={v => set(h12, v, pm)} />
      <Wheel width={60} items={AMPM} value={pm} onChange={v => set(h12, mm, v)} />
    </View>
  );
}

export function LengthWheel({ dur, onChange }) {
  // A length set from the end time (like 10h 50m) shows on the wheel as itself.
  const items = DURS.includes(dur) || !(dur > 0) ? LENS : LENS.concat([{ label: durLabel(dur), value: dur }]).sort((a, b) => a.value - b.value);
  const near = dur > 0 ? dur : 60;
  return (
    <View style={{ alignItems: 'center' }}>
      <Wheel width={110} items={items} value={near} onChange={onChange} />
    </View>
  );
}

export function TimeRow({ h, m, dur, onTime, onDur }) {
  const cap = { color: '#b2b8c1', fontSize: 13, marginBottom: 2 };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
      <View style={{ alignItems: 'center' }}>
        <Text style={cap}>Start</Text>
        <TimeWheels h={h} m={m} onChange={onTime} />
      </View>
      <View style={{ width: 20 }} />
      <View style={{ alignItems: 'center' }}>
        <Text style={cap}>Length</Text>
        <LengthWheel dur={dur} onChange={onDur} />
      </View>
    </View>
  );
}
