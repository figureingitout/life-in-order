// Tidies hand drawing on a photo, like iPhone Markup: a wobbly line becomes straight, a loop becomes
// a circle or a box, a line with a hook becomes an arrow. When unsure it only smooths the stroke.

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const segDist = (p, a, b) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const lengthOf = pts => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0);

// Fewer points, same shape (Ramer-Douglas-Peucker).
export const simplify = (pts, eps) => {
  if (pts.length < 3) return pts.slice();
  let best = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1]);
    if (d > best) {
      best = d;
      at = i;
    }
  }
  if (best <= eps) return [pts[0], pts[pts.length - 1]];
  const a = simplify(pts.slice(0, at + 1), eps);
  const b = simplify(pts.slice(at), eps);
  return a.slice(0, -1).concat(b);
};

// A smooth curve through the points (Catmull-Rom).
export const smooth = pts => {
  const p = simplify(pts, 1.5);
  if (p.length < 3) return p;
  const out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] || p2;
    const n = Math.max(2, Math.min(8, Math.round(dist(p1, p2) / 6)));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
};

const turn = (a, b, c) => {
  const v1 = Math.atan2(b.y - a.y, b.x - a.x);
  const v2 = Math.atan2(c.y - b.y, c.x - b.x);
  let d = Math.abs(v2 - v1);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return (d * 180) / Math.PI;
};

// -> a shape { kind, x1, y1, x2, y2 } or null when it does not clearly look like one.
export const recognize = pts => {
  if (!pts || pts.length < 4) return null;
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const diag = Math.hypot(maxX - minX, maxY - minY);
  if (diag < 24) return null;
  const L = lengthOf(pts);
  const a = pts[0];
  const b = pts[pts.length - 1];
  const gap = dist(a, b);

  // Closed: a circle or a box.
  if (gap < Math.max(30, 0.22 * diag) && L > 2.2 * diag * 0.9) {
    const box = { x1: minX, y1: minY, x2: maxX, y2: maxY };
    const ring = simplify(pts.concat([a]), 0.09 * diag);
    let corners = 0;
    for (let i = 1; i < ring.length - 1; i++) if (turn(ring[i - 1], ring[i], ring[i + 1]) > 55) corners++;
    if (ring.length >= 3 && turn(ring[ring.length - 2], ring[0], ring[1]) > 55) corners++;
    // How well the points sit on the ellipse that fits the box.
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = Math.max(1, (maxX - minX) / 2);
    const ry = Math.max(1, (maxY - minY) / 2);
    const off = pts.reduce((s, p) => s + Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1), 0) / pts.length;
    // Points close to the box edges.
    const edge = pts.reduce((s, p) => s + Math.min(p.x - minX, maxX - p.x, p.y - minY, maxY - p.y), 0) / pts.length / diag;
    if (corners >= 3 && corners <= 5 && edge < 0.045) return { kind: 'box', ...box };
    if (off < 0.2) return { kind: 'oval', ...box };
    return null;
  }

  // Open: a straight line, or a line with a hook at the end (an arrow).
  const simple = simplify(pts, Math.max(6, 0.06 * diag));
  if (gap / L > 0.93) return { kind: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  if (simple.length >= 3 && simple.length <= 5) {
    // The longest run from the start is the shaft; what comes after is the head.
    let shaftEnd = 1;
    let shaftLen = dist(simple[0], simple[1]);
    for (let i = 2; i < simple.length; i++) {
      if (turn(simple[i - 2], simple[i - 1], simple[i]) < 25) {
        shaftEnd = i;
        shaftLen = dist(simple[0], simple[i]);
      } else break;
    }
    const tip = simple[shaftEnd];
    const tail = lengthOf(simple.slice(shaftEnd));
    const straight = segDist(simple[Math.max(1, shaftEnd - 1)], simple[0], tip) < 0.08 * shaftLen + 4;
    if (straight && shaftLen > 0.5 * L && tail < 0.5 * shaftLen && tail > 0.08 * shaftLen && shaftEnd < simple.length - 1 && turn(simple[shaftEnd - 1], tip, simple[shaftEnd + 1]) > 110) {
      return { kind: 'arrow', x1: simple[0].x, y1: simple[0].y, x2: tip.x, y2: tip.y };
    }
  }
  return null;
};

// One pen mark tidied: a shape if it clearly is one, otherwise a smoother line.
export const tidy = m => {
  const sh = recognize(m.pts);
  if (sh) return { id: m.id, color: m.color, w: m.w, ...sh };
  return { ...m, pts: smooth(m.pts) };
};

// Labels that start nearly in line are lined up.
export const alignLabels = marks => {
  const texts = marks.filter(m => m.kind === 'text');
  const xs = {};
  texts.forEach(t => {
    const near = texts.filter(o => o !== t && Math.abs(o.x - t.x) < 14);
    if (near.length) xs[t.id] = Math.min(t.x, ...near.map(o => o.x));
  });
  return marks.map(m => (xs[m.id] != null ? { ...m, x: xs[m.id] } : m));
};
