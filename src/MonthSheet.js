import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import SwipeSheet from './SwipeSheet';
import { MONTHS, toStr, fromStr, niceDate } from './util';

// The whole month, opened by tapping the day at the top of Today. Tap a day to see it.
export default function MonthSheet({ visible, onClose, today, selected, countOn, onPick }) {
  const at = d => {
    const x = fromStr(d);
    return { y: x.getFullYear(), m: x.getMonth() };
  };
  const [calM, setCalM] = useState(() => at(selected));
  useEffect(() => {
    if (visible) setCalM(at(selected));
  }, [visible]);
  const first = new Date(calM.y, calM.m, 1);
  const dim = new Date(calM.y, calM.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(toStr(new Date(calM.y, calM.m, d)));
  while (cells.length % 7 !== 0) cells.push(null);
  const prev = () => setCalM(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const next = () => setCalM(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));
  const away = selected !== today || calM.y !== at(today).y || calM.m !== at(today).m;

  return (
    <Modal visible={visible} animationType='slide' transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole='button' accessibilityLabel='Close calendar' />
          <SwipeSheet onClose={onClose}>
            <View style={{ padding: 16, paddingBottom: 28 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <Btn label='<' a11y='Previous month' onPress={prev} />
                <Text style={s.cardTitle}>{MONTHS[calM.m] + ' ' + calM.y}</Text>
                <Btn label='>' a11y='Next month' onPress={next} />
              </View>
              <View style={{ flexDirection: 'row' }}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
                  <Text key={i} style={[s.small, { width: '14.2857%', textAlign: 'center', marginBottom: 6 }]}>{w}</Text>
                ))}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {cells.map((ds, i) => {
                  if (!ds) return <View key={'e' + i} style={s.dayCell} />;
                  const n = countOn(ds);
                  const isSel = ds === selected;
                  const isToday = ds === today;
                  return (
                    <Pressable key={ds} onPress={() => onPick(ds)} accessibilityRole='button' accessibilityState={{ selected: isSel }} accessibilityLabel={niceDate(ds) + (isToday ? ', today' : '') + (n > 0 ? ', ' + n + (n === 1 ? ' item' : ' items') : '')} style={s.dayCell}>
                      <View style={[s.dayInner, isSel && { backgroundColor: '#345249', borderColor: '#78e2c3' }, isToday && !isSel && { borderColor: '#78e2c3' }]}>
                        <Text style={[s.dayNum, isToday && { color: '#78e2c3' }]}>{fromStr(ds).getDate()}</Text>
                        <Text style={[s.dayDots, ds < today && n > 0 && { color: '#ff9797' }]}>{n > 0 ? (n > 3 ? '...' : '\u2022'.repeat(n)) : ' '}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              {away && (
                <View style={[s.row, { justifyContent: 'flex-end' }]}>
                  <Btn solid label='Today' onPress={() => onPick(today)} />
                </View>
              )}
            </View>
          </SwipeSheet>
        </View>
      </View>
    </Modal>
  );
}
