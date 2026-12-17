// Checklist lines start with a circle, or a check mark once they are done.
const OPEN = '\u25cb';
const DONE = '\u2713';
const MARK = /^(\s*)([-*\u2022\u25cb\u2713]|\d+[.)])\s+/;

export const markerOf = line => {
  const m = String(line || '').match(MARK);
  if (!m) return null;
  const isNum = /^\d/.test(m[2]);
  return { indent: m[1], mark: m[2], len: m[0].length, num: isNum ? parseInt(m[2], 10) : null, sep: isNum ? m[2].slice(-1) : '' };
};

// at: where the cursor was when Return was pressed, if known.
export const continueList = (prev, next, at) => {
  if (next.length !== prev.length + 1) return null;
  let i = 0;
  while (i < prev.length && prev[i] === next[i]) i++;
  if (next[i] !== '\n' || next.slice(i + 1) !== prev.slice(i)) return null;
  // Next to other line breaks, the text alone does not say where the new one went.
  let lo = i;
  while (lo > 0 && prev[lo - 1] === '\n') lo--;
  if (at != null && at >= lo && at <= i) i = at;
  const start = i === 0 ? 0 : prev.lastIndexOf('\n', i - 1) + 1;
  const line = prev.slice(start, i);
  const mk = markerOf(line);
  if (!mk) return null;
  const rest = line.slice(mk.len);
  if (!rest.trim()) {
    return { text: prev.slice(0, start) + prev.slice(i), pos: start };
  }
  const nextMark = mk.indent + (mk.num != null ? (mk.num + 1) + mk.sep : mk.mark === DONE ? OPEN : mk.mark) + ' ';
  return { text: prev.slice(0, i) + '\n' + nextMark + prev.slice(i), pos: i + 1 + nextMark.length };
};

const lineAt = (text, pos) => {
  const from = pos === 0 ? 0 : text.lastIndexOf('\n', pos - 1) + 1;
  const nl = text.indexOf('\n', from);
  return { from, line: text.slice(from, nl < 0 ? text.length : nl) };
};
// Is this spot on the circle of a checklist line?
export const checkAt = (text, pos) => {
  const { from, line } = lineAt(text, pos);
  const m = markerOf(line);
  return !!m && (m.mark === OPEN || m.mark === DONE) && pos - from <= m.indent.length + 1;
};
export const toggleCheck = (text, pos) => {
  if (!checkAt(text, pos)) return null;
  const { from, line } = lineAt(text, pos);
  const m = markerOf(line);
  const at = from + m.indent.length;
  return { text: text.slice(0, at) + (m.mark === OPEN ? DONE : OPEN) + text.slice(at + 1), pos: from + line.length };
};

export const applyList = (text, sel, kind) => {
  const a = Math.min(sel.start, sel.end);
  const b = Math.max(sel.start, sel.end);
  const from = a === 0 ? 0 : text.lastIndexOf('\n', a - 1) + 1;
  const endAt = b > a && text[b - 1] === '\n' ? b - 1 : b;
  const nl = text.indexOf('\n', endAt);
  const to = nl < 0 ? text.length : nl;
  const ls = text.slice(from, to).split('\n');
  const multi = ls.length > 1;
  const target = ls.map(l => (multi ? !!l.trim() : true));
  const isKind = l => {
    const m = markerOf(l);
    const is = !m ? '' : m.num != null ? 'num' : m.mark === OPEN || m.mark === DONE ? 'check' : 'bullet';
    return is === kind;
  };
  const allOn = ls.every((l, i) => !target[i] || isKind(l));
  let n = 0;
  const out = ls.map((l, i) => {
    if (!target[i]) return l;
    const m = markerOf(l);
    const indent = m ? m.indent : l.match(/^\s*/)[0];
    const body = m ? l.slice(m.len) : l.slice(indent.length);
    if (allOn) return indent + body;
    n++;
    return indent + (kind === 'num' ? n + '. ' : kind === 'check' ? OPEN + ' ' : '\u2022 ') + body;
  });
  const joined = out.join('\n');
  const full = text.slice(0, from) + joined + text.slice(to);
  const endPos = from + joined.length;
  return { text: full, start: multi ? from : endPos, end: endPos };
};
