import React, { useEffect, useState } from 'react';
import Toast from './Toast';
import { track } from './track';

// Deletes wait a few seconds before anything is removed for good, so Undo can bring them back.
const WAIT = 8000;
let cur = null; // { id, title, what, run, undo, timer }
const subs = new Set();
const gone = new Set();
const emit = () => subs.forEach(f => f(cur));

const finish = async item => {
  clearTimeout(item.timer);
  if (cur === item) cur = null;
  emit();
  try {
    if (item.run) await item.run();
  } catch (e) {}
};

// id: what the lists should hide until it is undone. run: the real delete. undo: brings it back (or reloads).
export const deleteLater = ({ id, title, what, run, undo }) => {
  if (cur) finish(cur);
  if (id) gone.add(id);
  const item = { id, title: String(title || '').slice(0, 80), what: what || 'item', run, undo };
  item.timer = setTimeout(() => finish(item), WAIT);
  cur = item;
  emit();
};

export const isGone = id => gone.has(id);
export const notGone = list => (list || []).filter(x => !gone.has(x.id));

export const undoLater = () => {
  const item = cur;
  if (!item) return;
  track('undo_used', { kind: item.what });
  clearTimeout(item.timer);
  cur = null;
  if (item.id) gone.delete(item.id);
  emit();
  if (item.undo) item.undo();
};

export const dropLaterBar = () => {
  cur = null;
  emit();
};

// The Undo line. Put one where it can be seen: the main screen, and inside sheets.
export function LaterBar({ hidden }) {
  const [item, setItem] = useState(cur);
  useEffect(() => {
    subs.add(setItem);
    return () => subs.delete(setItem);
  }, []);
  if (!item || hidden) return null;
  return <Toast title={'Deleted ' + item.what} sub={item.title} color='#ff8a8a' actions={[{ label: 'Undo', onPress: undoLater }]} />;
}
