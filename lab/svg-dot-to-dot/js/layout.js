/**
 * 題目排版 / Strokes → numbered dots, and where each number sits.
 *
 * Every point becomes a dot and every dot a number, in drawing order. A new
 * stroke starts with the pen lifted (`move`), unless it begins where the last
 * one ended — then it carries on, reversed if that's the end that meets. A
 * closed stroke ends back on its first dot, which so carries two numbers
 * ("1/9").
 */

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

/** 合併 / Drop points within `gap` of the one before (and, if closed, of the first). */
function clean(points, closed, gap) {
  const g2 = gap * gap, out = [];
  for (const p of points) if (!out.length || dist2(p, out.at(-1)) > g2) out.push(p);
  if (closed) while (out.length > 1 && dist2(out.at(-1), out[0]) <= g2) out.pop();
  return out;
}

export function buildPuzzle(strokes, gap = 0) {
  const dots = [], steps = [];
  const near = (p, d) => dist2(p, [d.x, d.y]) <= Math.max(gap * gap, 1e-12);
  const add = (p, start) => dots.push({ x: p[0], y: p[1], labels: [], start }) - 1;
  const step = (dot, pen) => {
    steps.push({ dot, pen });
    dots[dot].labels.push(steps.length);
  };
  for (const s of strokes) {
    let pts = clean(s.points, s.closed, gap);
    if (pts.length < 2) continue;
    const closed = s.closed && pts.length > 2;
    const last = steps.length ? dots[steps.at(-1).dot] : null;
    if (last && !closed && !near(pts[0], last) && near(pts.at(-1), last)) pts = pts.slice().reverse();
    let first;
    if (last && near(pts[0], last)) first = steps.at(-1).dot;
    else step((first = add(pts[0], true)), 'move');
    for (const p of pts.slice(1)) step(add(p, false), 'line');
    if (closed) step(first, 'line');
  }
  return { dots, steps };
}

const rectDist = (b, x, y) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h));
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** 線段穿過方框 / Liang–Barsky: does segment p→q cross box b? */
function segHitsRect(p, q, b) {
  let t0 = 0, t1 = 1;
  const dx = q.x - p.x, dy = q.y - p.y;
  for (const [pp, qq] of [[-dx, p.x - b.x], [dx, b.x + b.w - p.x], [-dy, p.y - b.y], [dy, b.y + b.h - p.y]]) {
    if (pp === 0) { if (qq < 0) return false; continue; }
    const t = qq / pp;
    if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

/**
 * 數字位置 / Put each number on the outside of the bend its dot makes, then
 * try the other directions in turn until one clears other dots, numbers
 * already placed and the lines still to draw.
 */
export function placeLabels(dots, steps, r, font) {
  const nbr = dots.map(() => []), segs = [];
  steps.forEach((s, i) => {
    if (s.pen !== 'line') return;
    const a = steps[i - 1].dot;
    nbr[a].push(s.dot);
    nbr[s.dot].push(a);
    segs.push([dots[a], dots[s.dot]]);
  });
  const placed = [];
  return dots.map((d, i) => {
    const text = d.labels.join('/');
    const w = font * 0.6 * text.length, h = font * 0.75;
    let vx = 0, vy = 0;
    for (const j of nbr[i]) {
      const dx = dots[j].x - d.x, dy = dots[j].y - d.y, l = Math.hypot(dx, dy) || 1;
      vx -= dx / l; vy -= dy / l;
    }
    if (Math.hypot(vx, vy) < 0.3) {
      const j = nbr[i][0];
      [vx, vy] = j === undefined ? [1, -1] : [dots[j].y - d.y, d.x - dots[j].x];
    }
    const base = Math.atan2(vy, vx);
    let best = null;
    for (let k = 0; k < 16; k++) {
      const turn = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const a = base + (turn * Math.PI) / 8, ux = Math.cos(a), uy = Math.sin(a);
      const reach = r + font * 0.3 + (Math.abs(ux) * w) / 2 + (Math.abs(uy) * h) / 2;
      const box = { x: d.x + ux * reach - w / 2, y: d.y + uy * reach - h / 2, w, h };
      let cost = Math.abs(turn) * 0.4;
      for (const o of dots) if (o !== d && rectDist(box, o.x, o.y) < r * 1.6) cost += 10;
      for (const b of placed) cost += (20 * overlap(box, b)) / (w * h);
      for (const [p, q] of segs) if (segHitsRect(p, q, box)) cost += 4;
      if (!best || cost < best.cost) best = { cost, box };
      if (cost === 0) break;
    }
    placed.push(best.box);
    return { text, x: best.box.x + w / 2, y: best.box.y + h / 2, w, h };
  });
}
