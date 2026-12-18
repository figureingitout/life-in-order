import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Pressable, Modal, Image, PanResponder, useWindowDimensions, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import Svg, { Path, Line, Ellipse, Rect } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { photoStep } from './track';
import Catch from './Catch';
import { Input } from './ui';
import { buzzLift, buzzPick } from './haptics';
import { recognize, tidy, alignLabels } from './shapes';

// Draw on a photo: pen, lines, arrows, circles, boxes and text. Press and hold a mark to move it, or let go for Delete / Copy.
// Done flattens the photo and the drawing into one new picture; the original is kept.

const TOOLS = [
  { id: 'pen', label: 'Pen' },
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'oval', label: 'Circle' },
  { id: 'box', label: 'Box' },
  { id: 'text', label: 'Text' },
];
const COLORS = [
  { id: '#ff3b30', label: 'Red' },
  { id: '#ffd60a', label: 'Yellow' },
  { id: '#ffffff', label: 'White' },
  { id: '#000000', label: 'Black' },
];
const HOLD_MS = 350;
let seq = 0;
const nextId = () => 'm' + ++seq;

const segDist = (p, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
// The same mark, moved by dx, dy.
const shift = (m, dx, dy) => {
  if (m.kind === 'text') return { ...m, x: m.x + dx, y: m.y + dy };
  if (m.kind === 'pen') return { ...m, pts: m.pts.map(p => ({ x: p.x + dx, y: p.y + dy })) };
  return { ...m, x1: m.x1 + dx, y1: m.y1 + dy, x2: m.x2 + dx, y2: m.y2 + dy };
};
const box = m => ({ x: Math.min(m.x1, m.x2), y: Math.min(m.y1, m.y2), w: Math.abs(m.x2 - m.x1), h: Math.abs(m.y2 - m.y1) });
const penPath = pts => pts.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
const head = m => {
  const a = Math.atan2(m.y2 - m.y1, m.x2 - m.x1);
  const len = 14 + m.w * 2.5;
  const one = d => ({ x: m.x2 - len * Math.cos(a + d), y: m.y2 - len * Math.sin(a + d) });
  const l = one(0.5);
  const r = one(-0.5);
  return 'M' + l.x + ' ' + l.y + ' L' + m.x2 + ' ' + m.y2 + ' L' + r.x + ' ' + r.y;
};

function Shape({ m }) {
  const st = { stroke: m.color, strokeWidth: m.w, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  if (m.kind === 'pen') return <Path d={penPath(m.pts)} {...st} />;
  if (m.kind === 'line') return <Line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} {...st} />;
  if (m.kind === 'arrow') return <Path d={'M' + m.x1 + ' ' + m.y1 + ' L' + m.x2 + ' ' + m.y2 + ' ' + head(m)} {...st} />;
  const b = box(m);
  if (m.kind === 'oval') return <Ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} {...st} />;
  if (m.kind === 'box') return <Rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} {...st} />;
  return null;
}

// embedded: draw inside a pop-up the caller already shows, instead of opening a new one.
// If drawing ever breaks, it shows "Something went wrong" instead of closing the app.
export default function Markup(props) {
  const { visible, onCancel, embedded } = props;
  const inner = <Catch where='Markup' onClose={onCancel}><MarkupScreen {...props} embedded visible={visible} /></Catch>;
  if (embedded) return visible ? inner : null;
  return (
    <Modal visible={visible} animationType='slide' onRequestClose={onCancel} presentationStyle='fullScreen'>
      {visible ? inner : null}
    </Modal>
  );
}

function MarkupScreen({ uri, visible, onCancel, onDone, cancelLabel, embedded }) {
  const win = useWindowDimensions();
  const [size, setSize] = useState(null); // the photo's own width and height
  const [marks, setMarks] = useState([]);
  const [cur, setCur] = useState(null);
  const [tool, setTool] = useState('arrow');
  const [color, setColor] = useState(COLORS[0].id);
  const [thick, setThick] = useState(false);
  const [edit, setEdit] = useState(null); // { id, x, y, text } while typing a label
  const [held, setHeld] = useState(null); // the mark that was pressed and held
  const [menu, setMenu] = useState(false); // Delete / Copy / Keep for the held mark
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const hist = useRef([]);
  const shot = useRef(null);
  const labelSize = useRef({});
  const L = useRef({});
  L.current = { marks, tool, color, thick, edit, held };

  useEffect(() => {
    if (!visible) return;
    setMarks([]);
    setCur(null);
    setEdit(null);
    setHeld(null);
    setErr('');
    setSaving(false);
    hist.current = [];
    setSize(null);
    Image.getSize(uri, (w, h) => setSize({ w, h }), () => setSize({ w: 4, h: 3 }));
  }, [visible, uri]);

  // The canvas: the photo fitted between the top bar and the tools.
  const maxW = win.width;
  const maxH = Math.max(200, win.height - 300);
  const k = size ? Math.min(maxW / size.w, maxH / size.h) : 1;
  const cw = size ? Math.round(size.w * k) : maxW;
  const ch = size ? Math.round(size.h * k) : maxH * 0.6;

  const commit = next => {
    hist.current.push(L.current.marks);
    if (hist.current.length > 60) hist.current.shift();
    setMarks(next);
  };
  const undo = () => {
    if (!hist.current.length) return;
    buzzPick();
    setMarks(hist.current.pop());
  };
  const clear = () => {
    if (!marks.length) return;
    commit([]);
  };
  // Tidy all hand drawing at once. Undo puts it back.
  const neaten = () => {
    buzzPick();
    commit(alignLabels(marks.map(m => (m.kind === 'pen' ? tidy(m) : m))));
  };
  const removeMark = id => {
    commit(L.current.marks.filter(m => m.id !== id));
    setHeld(null);
    setMenu(false);
  };
  const copyMark = m => {
    buzzPick();
    commit(L.current.marks.concat({ ...shift(m, 24, 24), id: nextId() }));
    setHeld(null);
    setMenu(false);
  };

  const hitTest = p => {
    const ms = L.current.marks;
    for (let i = ms.length - 1; i >= 0; i--) {
      const m = ms[i];
      const pad = 16 + m.w;
      if (m.kind === 'text') {
        const s = labelSize.current[m.id] || { w: 80, h: 34 };
        if (p.x >= m.x - 10 && p.x <= m.x + s.w + 10 && p.y >= m.y - 10 && p.y <= m.y + s.h + 10) return m;
      } else if (m.kind === 'pen') {
        for (let j = 1; j < m.pts.length; j++) if (segDist(p, m.pts[j - 1], m.pts[j]) < pad) return m;
        if (m.pts.length === 1 && Math.hypot(p.x - m.pts[0].x, p.y - m.pts[0].y) < pad) return m;
      } else if (m.kind === 'line' || m.kind === 'arrow') {
        if (segDist(p, { x: m.x1, y: m.y1 }, { x: m.x2, y: m.y2 }) < pad) return m;
      } else {
        const b = box(m);
        if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return m;
      }
    }
    return null;
  };

  const G = useRef({});
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !L.current.edit,
      onMoveShouldSetPanResponder: () => !L.current.edit,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const p = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        const st = L.current;
        if (st.held) {
          setHeld(null);
          setMenu(false);
        }
        const hit = hitTest(p);
        const g = { start: p, moved: false, hit, held: false, mode: 'draw' };
        if (hit && hit.kind === 'text') g.mode = 'drag';
        else if (st.tool === 'text') g.mode = 'tap';
        if (g.mode === 'draw') {
          const w = st.thick ? 9 : 5;
          g.mark = st.tool === 'pen' ? { id: nextId(), kind: 'pen', color: st.color, w, pts: [p] } : { id: nextId(), kind: st.tool, color: st.color, w, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
        }
        if (hit) {
          g.timer = setTimeout(() => {
            if (g.moved) return;
            g.held = true;
            g.mode = 'move';
            buzzLift();
            setCur(null);
            setMenu(false);
            setHeld(hit);
          }, HOLD_MS);
        }
        G.current = g;
      },
      onPanResponderMove: (e, d) => {
        const g = G.current;
        if (g.held) {
          // Held, then dragged: move the mark with the finger.
          if (!g.dragged && Math.hypot(d.dx, d.dy) < 4) return;
          if (!g.dragged) {
            g.dragged = true;
            hist.current.push(L.current.marks);
          }
          const moved = shift(g.hit, d.dx, d.dy);
          setMarks(c => c.map(m => (m.id === moved.id ? moved : m)));
          setHeld(moved);
          return;
        }
        if (!g.moved && Math.hypot(d.dx, d.dy) > 6) {
          g.moved = true;
          clearTimeout(g.timer);
          if (g.mode === 'drag') hist.current.push(L.current.marks);
        }
        if (!g.moved) return;
        const p = { x: g.start.x + d.dx, y: g.start.y + d.dy };
        if (g.mode === 'drag') {
          const h = g.hit;
          setMarks(c => c.map(m => (m.id === h.id ? { ...m, x: h.x + d.dx, y: h.y + d.dy } : m)));
        } else if (g.mode === 'draw') {
          const m = g.mark;
          if (m.kind === 'pen') {
            const last = m.pts[m.pts.length - 1];
            if (Math.hypot(p.x - last.x, p.y - last.y) > 2) {
              m.pts = m.pts.concat(p);
              // Held still for a moment at the end: snap to a clean shape if it clearly is one.
              clearTimeout(g.still);
              g.still = setTimeout(() => {
                const cm = G.current.mark;
                if (G.current !== g || !cm || cm.kind !== 'pen') return;
                const sh = recognize(cm.pts);
                if (!sh) return;
                g.mark = { id: cm.id, color: cm.color, w: cm.w, ...sh };
                g.snapped = true;
                buzzPick();
                setCur(g.mark);
              }, 500);
            }
            g.mark = { ...m };
          } else if (g.snapped && (m.kind === 'oval' || m.kind === 'box')) {
            return;
          } else g.mark = { ...m, x2: p.x, y2: p.y };
          setCur(g.mark);
        }
      },
      onPanResponderRelease: () => {
        const g = G.current;
        clearTimeout(g.timer);
        clearTimeout(g.still);
        if (g.held) {
          if (g.dragged) setHeld(null);
          else setMenu(true);
          return;
        }
        if (g.mode === 'drag') {
          if (!g.moved) setEdit({ id: g.hit.id, x: g.hit.x, y: g.hit.y, text: g.hit.text });
          return;
        }
        if (g.mode === 'tap') {
          if (!g.moved) setEdit({ id: null, x: g.start.x, y: g.start.y, text: '' });
          return;
        }
        setCur(null);
        const m = g.mark;
        if (!g.moved || !m) return;
        if (m.kind !== 'pen' && Math.hypot(m.x2 - m.x1, m.y2 - m.y1) < 8) return;
        commit(L.current.marks.concat(m));
      },
      onPanResponderTerminate: () => {
        clearTimeout(G.current.timer);
        setCur(null);
      },
    })
  ).current;

  const saveText = () => {
    const e = edit;
    const t = e.text.trim().slice(0, 120);
    setEdit(null);
    if (e.id) {
      if (!t) return removeMark(e.id);
      return commit(marks.map(m => (m.id === e.id ? { ...m, text: t } : m)));
    }
    if (!t) return;
    commit(marks.concat({ id: nextId(), kind: 'text', color, w: thick ? 2 : 1, x: Math.max(4, Math.min(e.x, cw - 60)), y: Math.max(4, Math.min(e.y - 16, ch - 40)), text: t }));
  };

  const done = async () => {
    if (saving) return;
    if (!marks.length) return onCancel();
    setErr('');
    setSaving(true);
    try {
      const out = await captureRef(shot, { format: 'jpg', quality: 0.85, result: 'tmpfile' });
      photoStep('markup_saved');
      setSaving(false);
      onDone(out);
    } catch (e) {
      setSaving(false);
      setErr('Could not save the drawing: ' + String((e && e.message) || e));
    }
  };

  const pill = (label, on, onPress, a11y, extra) => (
    <Pressable key={label} onPress={onPress} accessibilityRole='button' accessibilityLabel={a11y || label} accessibilityState={{ selected: !!on }} style={({ pressed }) => [{ minHeight: 44, minWidth: 52, paddingHorizontal: 10, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#78e2c3' : '#2c2f34', opacity: pressed ? 0.7 : 1 }, extra]}>
      <Text style={{ color: on ? '#10241f' : '#edf1f8', fontSize: 15, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  const outline = c => (c === '#000000' ? '#ffffff' : '#000000');

  const body = (
      <View style={{ flex: 1, backgroundColor: '#111214', paddingTop: Platform.OS === 'ios' ? 50 : 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10 }}>
          {pill(cancelLabel || 'Cancel', false, onCancel, cancelLabel === 'Skip' ? 'Skip marking up' : 'Cancel')}
          <View style={{ flex: 1, alignItems: 'center' }}>
            {marks.some(m => m.kind === 'pen' || m.kind === 'text') ? pill('\u2728 Neaten', false, neaten, 'Neaten: turn rough drawing into clean shapes') : <Text style={{ color: '#edf1f8', fontSize: 17, fontWeight: '700' }}>Mark up</Text>}
          </View>
          {pill(saving ? 'Saving...' : 'Done', true, done, 'Done, save the marked up photo')}
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {!size ? <ActivityIndicator color='#78e2c3' /> : (
            <View ref={shot} collapsable={false} style={{ width: cw, height: ch, backgroundColor: '#000000' }} {...pan.panHandlers}>
              <View pointerEvents='none' style={{ position: 'absolute', left: 0, top: 0, width: cw, height: ch }}>
                <Image source={{ uri }} style={{ width: cw, height: ch }} resizeMode='stretch' />
                <Svg width={cw} height={ch} style={{ position: 'absolute', left: 0, top: 0 }}>
                  {marks.filter(m => m.kind !== 'text').map(m => <Shape key={m.id} m={held && held.id === m.id ? { ...m, w: m.w + 4 } : m} />)}
                  {!!cur && <Shape m={cur} />}
                </Svg>
                {marks.filter(m => m.kind === 'text').map(m => (
                  <Text
                    key={m.id}
                    onLayout={e => { labelSize.current[m.id] = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
                    style={{ position: 'absolute', left: m.x, top: m.y, maxWidth: cw - m.x - 4, color: m.color, fontSize: m.w > 1 ? 30 : 22, fontWeight: '800', textShadowColor: outline(m.color), textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 }, opacity: held && held.id === m.id ? 0.6 : 1 }}
                  >
                    {m.text}
                  </Text>
                ))}
              </View>
            </View>
          )}
          {!!held && menu && (
            <View style={{ position: 'absolute', bottom: 12, flexDirection: 'row', backgroundColor: '#2c2f34', borderRadius: 16, padding: 6 }}>
              {pill('Delete', false, () => removeMark(held.id), 'Delete this mark', { backgroundColor: '#5a2326', marginRight: 6 })}
              {pill('Copy', false, () => copyMark(held), 'Make a copy of this mark', { marginRight: 6 })}
              {pill('Keep', false, () => { setHeld(null); setMenu(false); })}
            </View>
          )}
        </View>

        {!!err && <Text style={{ color: '#ff9797', fontSize: 14, textAlign: 'center', paddingHorizontal: 16 }}>{err}</Text>}
        {edit ? (
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={{ padding: 12, paddingBottom: 34, backgroundColor: '#1c1e21' }}>
              <Input autoFocus value={edit.text} onChangeText={v => setEdit(c => ({ ...c, text: v }))} onSubmitEditing={saveText} placeholder='Type the label' placeholderTextColor='#8f96a0' returnKeyType='done' maxLength={120} style={{ color: '#edf1f8', fontSize: 18, backgroundColor: '#2c2f34', borderRadius: 12, paddingHorizontal: 14, minHeight: 48 }} />
              <View style={{ flexDirection: 'row', marginTop: 10 }}>
                {!!edit.id && pill('Delete', false, () => { const id = edit.id; setEdit(null); removeMark(id); }, 'Delete this label', { backgroundColor: '#5a2326', marginRight: 8 })}
                {pill('Cancel', false, () => setEdit(null), 'Cancel typing', { marginRight: 8 })}
                <View style={{ flex: 1 }} />
                {pill(edit.id ? 'Save' : 'Add', true, saveText, edit.id ? 'Save the label' : 'Add the label')}
              </View>
            </View>
          </KeyboardAvoidingView>
        ) : (
          <View style={{ paddingHorizontal: 10, paddingTop: 10, paddingBottom: 34, backgroundColor: '#1c1e21' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {TOOLS.map(t => pill(t.label, tool === t.id, () => { buzzPick(); setTool(t.id); }, t.label + (t.id === 'text' ? ', tap the photo where the words go' : ''), { flex: 1, marginHorizontal: 2, minWidth: 0, paddingHorizontal: 2 }))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              {COLORS.map(c => (
                <Pressable key={c.id} onPress={() => { buzzPick(); setColor(c.id); }} accessibilityRole='button' accessibilityLabel={c.label} accessibilityState={{ selected: color === c.id }} hitSlop={4} style={{ width: 40, height: 40, borderRadius: 20, marginRight: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color === c.id ? '#78e2c3' : 'transparent' }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.id, borderWidth: 1, borderColor: '#6b7079' }} />
                </Pressable>
              ))}
              {pill(thick ? 'Thick' : 'Thin', false, () => { buzzPick(); setThick(v => !v); }, thick ? 'Thick lines, tap for thin' : 'Thin lines, tap for thick', { marginRight: 6 })}
              <View style={{ flex: 1 }} />
              {pill('Undo', false, undo, 'Undo', { marginRight: 6 })}
              {pill('Clear', false, clear, 'Clear all marks')}
            </View>
            <Text style={{ color: '#8f96a0', fontSize: 12, textAlign: 'center', marginTop: 8 }}>{tool === 'text' ? 'Tap the photo where the words go. Drag a label to move it, tap it to change it.' : 'Press and hold a mark to move it. Let go for Delete or Copy.'}</Text>
          </View>
        )}
      </View>
  );
  if (embedded) return visible ? body : null;
  return (
    <Modal visible={visible} animationType='slide' onRequestClose={onCancel} presentationStyle='fullScreen'>
      {body}
    </Modal>
  );
}
