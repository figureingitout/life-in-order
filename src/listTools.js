const MARK = /^(\s*)([-*\u2022]|\d+[.)])\s+/;

export const markerOf = line => {
  const m = String(line || '').match(MARK);
  if (!m) return null;
  const isNum = /^\d/.test(m[2]);
  return { indent: m[1], mark: m[2], len: m[0].length, num: isNum ? parseInt(m[2], 10) : null, sep: isNum ? m[2].slice(-1) : '' };
};

export const continueList = (prev, next) => {
  if (next.length !== prev.length + 1) return null;
  let i = 0;
  while (i < prev.length && prev[i] === next[i]) i++;
  if (next[i] !== '\n' || next.slice(i + 1) !== prev.slice(i)) return null;
  const start = i === 0 ? 0 : prev.lastIndexOf('\n', i - 1) + 1;
  const line = prev.slice(start, i);
  const mk = markerOf(line);
  if (!mk) return null;
  const rest = line.slice(mk.len);
  if (!rest.trim()) {
    return { text: prev.slice(0, start) + prev.slice(i), pos: start };
  }
  const nextMark = mk.indent + (mk.num != null ? (mk.num + 1) + mk.sep : mk.mark) + ' ';
  return { text: prev.slice(0, i) + '\n' + nextMark + prev.slice(i), pos: i + 1 + nextMark.length };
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
    return !!m && (kind === 'num' ? m.num != null : m.num == null);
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
    return indent + (kind === 'num' ? n + '. ' : '\u2022 ') + body;
  });
  const joined = out.join('\n');
  const full = text.slice(0, from) + joined + text.slice(to);
  const endPos = from + joined.length;
  return { text: full, start: multi ? from : endPos, end: endPos };
};
