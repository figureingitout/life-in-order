import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Modal, PanResponder, Pressable, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Btn } from './ui';

const COLORS = ['#2b2a26', '#c0392b', '#2456a6', '#2f6f5d', '#b7791f'];
const WIDTHS = [{ label: 'Thin', v: 2 }, { label: 'Medium', v: 4 }, { label: 'Thick', v: 8 }];
const r1 = n => Math.round(n * 10) / 10;

const toPath = pts => {
  if (!pts || !pts.length) return '';
  if (pts.length === 1) return 'M' + pts[0][0] + ' ' + pts[0][1] + ' l0.1 0.1';
  let d = 'M' + pts[0][0] + ' ' + pts[0][1];
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = r1((pts[i][0] + pts[i + 1][0]) / 2);
    const my = r1((pts[i][1] + pts[i + 1][1]) / 2);
    d += ' Q' + pts[i][0] + ' ' + pts[i][1] + ' ' + mx + ' ' + my;
  }
  const l = pts[pts.length - 1];
  return d + ' L' + l[0] + ' ' + l[1];
};

export const parseDrawing = str => {
  try {
    const d = JSON.parse(str);
    if (d && Array.isArray(d.strokes) && d.w && d.h) return d;
  } catch (e) {}
  return null;
};

export function DrawingView({ drawing, width }) {
  const d = typeof drawing === 'string' ? parseDrawing(drawing) : drawing;
  if (!d) return null;
  const w = Math.max(100, width);
  const h = Math.round((d.h * w) / d.w);
  return (
    <View pointerEvents='none' style={{ width: w, height: h, backgroundColor: '#fffdf6', borderRadius: 8, overflow: 'hidden' }}>
      <Svg width={w} height={h} viewBox={'0 0 ' + d.w + ' ' + d.h}>
        {d.strokes.map((st, i) => (
          <Path key={i} d={st.d} stroke={st.c} strokeWidth={st.w} strokeLinecap='round' strokeLinejoin='round' fill='none' />
        ))}
      </Svg>
    </View>
  );
}

export default function DrawEditor({ visible, initial, onSave, onCancel }) {
  const { width, height } = useWindowDimensions();
  const cw = width - 32;
  const [strokes, setStrokes] = useState([]);
  const [live, setLive] = useState(null);
  const [logical, setLogical] = useState(null);
  const [color, setColor] = useState(COLORS[0]);
  const [wid, setWid] = useState(4);
  const colorRef = useRef(COLORS[0]);
  const widRef = useRef(4);
  const ptsRef = useRef([]);
  const startRef = useRef([0, 0]);
  const kRef = useRef(1);
  colorRef.current = color;
  widRef.current = wid;

  const L = logical || { w: cw, h: Math.round(height * 0.5) };
  const k = cw / L.w;
  const dh = Math.round(L.h * k);
  kRef.current = k;

  useEffect(() => {
    if (!visible) return;
    const d = initial ? parseDrawing(initial) : null;
    setStrokes(d ? d.strokes : []);
    setLogical(d ? { w: d.w, h: d.h } : null);
    setLive(null);
  }, [visible]);

  const finish = () => {
    const pts = ptsRef.current;
    ptsRef.current = [];
    setLive(null);
    if (pts.length) setStrokes(c => c.concat([{ c: colorRef.current, w: widRef.current, d: toPath(pts) }]));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const x = e.nativeEvent.locationX / kRef.current;
        const y = e.nativeEvent.locationY / kRef.current;
        startRef.current = [x, y];
        ptsRef.current = [[r1(x), r1(y)]];
        setLive(ptsRef.current.slice());
      },
      onPanResponderMove: (_e, g) => {
        const kk = kRef.current;
        ptsRef.current.push([r1(startRef.current[0] + g.dx / kk), r1(startRef.current[1] + g.dy / kk)]);
        setLive(ptsRef.current.slice());
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    })
  ).current;

  const save = () => onSave(strokes.length ? JSON.stringify({ w: L.w, h: L.h, strokes }) : null);

  return (
    <Modal visible={!!visible} animationType='slide' onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: '#0b1220', paddingTop: 56, paddingHorizontal: 16 }}>
        <Text style={{ color: '#f2f6ff', fontSize: 20, fontWeight: '800', marginBottom: 10 }}>Draw a note</Text>
        <View {...pan.panHandlers} style={{ width: cw, height: dh, backgroundColor: '#fffdf6', borderRadius: 10, overflow: 'hidden' }}>
          <View pointerEvents='none' style={{ width: cw, height: dh }}>
            <Svg width={cw} height={dh} viewBox={'0 0 ' + L.w + ' ' + L.h}>
              {strokes.map((st, i) => (
                <Path key={i} d={st.d} stroke={st.c} strokeWidth={st.w} strokeLinecap='round' strokeLinejoin='round' fill='none' />
              ))}
              {!!live && <Path d={toPath(live)} stroke={color} strokeWidth={wid} strokeLinecap='round' strokeLinejoin='round' fill='none' />}
            </Svg>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          {COLORS.map(c => (
            <Pressable key={c} onPress={() => setColor(c)} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, marginRight: 10, borderWidth: 3, borderColor: color === c ? '#78e2c3' : '#3a4659' }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          {WIDTHS.map(x => (
            <Btn key={x.v} label={x.label} color='#b8c5d8' solid={wid === x.v} onPress={() => setWid(x.v)} />
          ))}
          <Btn label='Undo' color='#ffd180' onPress={() => setStrokes(c => c.slice(0, -1))} />
          <Btn label='Clear' color='#ff6b6b' onPress={() => setStrokes([])} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          <Btn label='Cancel' color='#b8c5d8' onPress={onCancel} />
          <Btn solid label='Save drawing' onPress={save} />
        </View>
      </View>
    </Modal>
  );
}
