import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { s } from './styles';
import { Btn } from './ui';
import { MONTHS, toStr, fromStr, addDays } from './util';

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function DatePick({ onPick, today, current, calendarOnly }) {
  const base = fromStr(current || today);
  const [open, setOpen] = useState(!!calendarOnly);
  const [mo, setMo] = useState({ y: base.getFullYear(), m: base.getMonth() });

  const lead = new Date(mo.y, mo.m, 1).getDay();
  const dim = new Date(mo.y, mo.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(toStr(new Date(mo.y, mo.m, d)));
  while (cells.length % 7 !== 0) cells.push(null);

  const prev = () => setMo(c => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }));
  const next = () => setMo(c => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }));

  return (
    <View>
      {!calendarOnly && <View style={s.row}>
        <Btn label='Today' color='#ffd180' onPress={() => onPick(today)} />
        <Btn label='Tomorrow' color='#ffd180' onPress={() => onPick(addDays(today, 1))} />
        <Btn label='Next week' color='#ffd180' onPress={() => onPick(addDays(today, 7))} />
        <Btn label='Pick a date' color='#7ab8ff' solid={open} onPress={() => setOpen(v => !v)} />
        <Btn label='No date' color='#b8c5d8' onPress={() => onPick(null)} />
      </View>}
      {open && (
        <View style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Btn label='<' a11y='Previous month' color='#b8c5d8' onPress={prev} />
            <Text style={s.cardTitle}>{MONTHS[mo.m] + ' ' + mo.y}</Text>
            <Btn label='>' a11y='Next month' color='#b8c5d8' onPress={next} />
          </View>
          <View style={{ flexDirection: 'row', marginTop: 6 }}>
            {LETTERS.map((w, i) => (
              <Text key={i} style={[s.small, { width: '14.2857%', textAlign: 'center' }]}>{w}</Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((ds, i) => {
              if (!ds) return <View key={'e' + i} style={{ width: '14.2857%', height: 44 }} />;
              const isToday = ds === today;
              const isCur = !!current && ds === current;
              return (
                <Pressable key={ds} onPress={() => onPick(ds)} accessibilityRole='button' accessibilityState={{ selected: isCur }} accessibilityLabel={MONTHS[mo.m] + ' ' + fromStr(ds).getDate() + (isToday ? ', today' : '')} style={{ width: '14.2857%', height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: isCur ? '#243b39' : 'transparent', borderWidth: 1, borderColor: isCur ? '#78e2c3' : isToday ? '#ffd180' : 'transparent' }}>
                    <Text style={{ color: isToday ? '#ffd180' : '#f2f6ff', fontSize: 16, fontWeight: '700' }}>{fromStr(ds).getDate()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
