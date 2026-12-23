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

// Ink is drawn right on a note, over the text. It is kept in the same drawing field as the older
// sketches: { w, h, strokes } is a sketch shown under the text, and ink: { w, h, strokes } is on the note
// itself, in points of a note w wide, from the top of the note.
export const parseInk = str => {
  try {
    const d = typeof str === 'string' ? JSON.parse(str) : str;
    if (d && d.ink && Array.isArray(d.ink.strokes) && d.ink.w) return d.ink;
  } catch (e) {}
  return null;
};
// The drawing field with this ink, keeping any older sketch. Null when there is nothing left.
export const withInk = (str, ink) => {
  let o = {};
  try {
    o = (typeof str === 'string' ? JSON.parse(str) : str) || {};
  } catch (e) {}
  const sketch = Array.isArray(o.strokes) && o.strokes.length > 0 && o.w && o.h;
  const out = sketch ? { w: o.w, h: o.h, strokes: o.strokes } : { w: 0, h: 0, strokes: [] };
  if (ink && ink.strokes && ink.strokes.length) out.ink = ink;
  if (!sketch && !out.ink) return null;
  return JSON.stringify(out);
};

export const INK = ['#ffffff', '#ffd180', '#ff8a8a', '#7ab8ff', '#78e2c3'];
const nums = d => (String(d).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const nearStroke = (st, x, y, r) => {
  const n = nums(st.d);
  for (let i = 0; i + 1 < n.length; i += 2) if (Math.abs(n[i] - x) < r && Math.abs(n[i + 1] - y) < r) return true;
  return false;
};

// Draws on top of a note. scrollTop is how far the note text has scrolled, so the ink moves with it.
export function InkLayer({ drawing, onChange, active, onDone, width, height, scrollTop }) {
  const ink = parseInk(drawing);
  const base = ink ? ink.w : Math.max(1, width);
  const k = width / base;
  const [live, setLive] = useState(null);
  const [color, setColor] = useState(INK[0]);
  const [erase, setErase] = useState(false);
  const st = useRef({});
  st.current = { ink, base, k, color, erase, scrollTop, onChange };
  const pts = useRef([]);
  const startAt = useRef([0, 0]);
  const history = useRef([]);
  const commit = next => {
    history.current.push(st.current.ink);
    if (history.current.length > 50) history.current.shift();
    st.current.onChange(next);
  };
  const eraseAt = (x, y) => {
    const c = st.current;
    if (!c.ink) return;
    const left = c.ink.strokes.filter(s => !nearStroke(s, x, y, 16 / c.k));
    if (left.length !== c.ink.strokes.length) commit({ ...c.ink, strokes: left });
  };
  const finish = () => {
    const p = pts.current;
    pts.current = [];
    setLive(null);
    const c = st.current;
    if (c.erase || !p.length) return;
    const maxY = p.reduce((m, q) => Math.max(m, q[1]), 0);
    const prev = c.ink || { w: c.base, h: 0, strokes: [] };
    commit({ w: prev.w, h: Math.ceil(Math.max(prev.h, maxY + 10)), strokes: prev.strokes.concat([{ c: c.color, w: 3, d: toPath(p) }]) });
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const c = st.current;
        const x = e.nativeEvent.locationX / c.k;
        const y = (e.nativeEvent.locationY + c.scrollTop) / c.k;
        startAt.current = [x, y];
        if (c.erase) return eraseAt(x, y);
        pts.current = [[r1(x), r1(y)]];
        return setLive(pts.current.slice());
      },
      onPanResponderMove: (_e, g) => {
        const c = st.current;
        const x = startAt.current[0] + g.dx / c.k;
        const y = startAt.current[1] + g.dy / c.k;
        if (c.erase) return eraseAt(x, y);
        pts.current.push([r1(x), r1(y)]);
        return setLive(pts.current.slice());
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    })
  ).current;
  const undo = () => {
    if (!history.current.length) return;
    st.current.onChange(history.current.pop() || null);
  };
  if (!width || !height || (!ink && !active)) return null;
  const top = scrollTop / k;
  const vb = '0 ' + r1(top) + ' ' + base + ' ' + r1(height / k);
  const dot = c => (
    <Pressable key={c} onPress={() => { setColor(c); setErase(false); }} accessibilityRole='button' accessibilityLabel={'Pen color ' + c} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c, borderWidth: 3, borderColor: !erase && color === c ? '#78e2c3' : '#4a4e56' }} />
    </Pressable>
  );
  const tool = (label, onPress, on) => (
    <Pressable onPress={onPress} accessibilityRole='button' style={{ minHeight: 44, paddingHorizontal: 9, justifyContent: 'center' }}>
      <Text style={{ color: on ? '#78e2c3' : '#d2d6dc', fontSize: 15, fontWeight: on ? '800' : '600' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View pointerEvents='box-none' style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      <View pointerEvents={active ? 'auto' : 'none'} {...(active ? pan.panHandlers : null)} style={{ position: 'absolute', left: 0, top: 0, width, height }}>
        <Svg pointerEvents='none' width={width} height={height} viewBox={vb}>
          {(ink ? ink.strokes : []).map((s, i) => (
            <Path key={i} d={s.d} stroke={s.c} strokeWidth={s.w} strokeLinecap='round' strokeLinejoin='round' fill='none' />
          ))}
          {!!live && <Path d={toPath(live)} stroke={color} strokeWidth={3} strokeLinecap='round' strokeLinejoin='round' fill='none' />}
        </Svg>
      </View>
      {active && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#1d1f22', borderRadius: 24, borderWidth: 1, borderColor: '#4a4e56', paddingHorizontal: 6 }}>
            {INK.map(dot)}
            {tool('Eraser', () => setErase(v => !v), erase)}
            {tool('Undo', undo)}
            <Pressable onPress={onDone} accessibilityRole='button' style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
              <Text style={{ color: '#78e2c3', fontSize: 16, fontWeight: '800' }}>Done</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export function DrawingView({ drawing, width }) {
  const d = typeof drawing === 'string' ? parseDrawing(drawing) : drawing;
  if (!d) {
    // A note with only ink: a small picture of it for the notes list.
    const ink = parseInk(drawing);
    if (!ink) return null;
    const w = Math.max(60, width);
    const h = Math.max(30, Math.round((ink.h * w) / ink.w));
    return (
      <View pointerEvents='none' style={{ width: w, height: h, backgroundColor: '#26282c', borderRadius: 8, overflow: 'hidden' }}>
        <Svg width={w} height={h} viewBox={'0 0 ' + ink.w + ' ' + Math.max(ink.h, 1)}>
          {ink.strokes.map((st, i) => (
            <Path key={i} d={st.d} stroke={st.c} strokeWidth={st.w} strokeLinecap='round' strokeLinejoin='round' fill='none' />
          ))}
        </Svg>
      </View>
    );
  }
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
      <View style={{ flex: 1, backgroundColor: '#26282d', paddingTop: 56, paddingHorizontal: 16 }}>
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
            <Pressable key={c} onPress={() => setColor(c)} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, marginRight: 10, borderWidth: 3, borderColor: color === c ? '#78e2c3' : '#595e67' }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          {WIDTHS.map(x => (
            <Btn key={x.v} label={x.label} color='#d2d6dc' solid={wid === x.v} onPress={() => setWid(x.v)} />
          ))}
          <Btn label='Undo' color='#ffd180' onPress={() => setStrokes(c => c.slice(0, -1))} />
          <Btn label='Clear' color='#ff8a8a' onPress={() => setStrokes([])} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
          <Btn label='Cancel' color='#d2d6dc' onPress={onCancel} />
          <Btn solid label='Save drawing' onPress={save} />
        </View>
      </View>
    </Modal>
  );
}
