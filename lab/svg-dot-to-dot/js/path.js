/**
 * 路徑錨點 / Anchor points from SVG geometry.
 *
 * A path's anchors are the ends of its segments — the points a designer
 * places — not its curve handles. Each subpath becomes one stroke: the dots a
 * pencil joins without lifting. `detail` adds that many evenly spaced points
 * inside every curved segment, so a circle drawn from four anchors doesn't
 * come out as a diamond.
 */

const CMD = /[MLHVCSQTAZ]/i;
const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const SEP = /[\s,]*/y;

/** 路徑資料 / Path data → absolute segments. Stops at the first error, as browsers do. */
export function parsePath(d) {
  const segs = [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, prev = null;
  const skip = () => { SEP.lastIndex = i; SEP.exec(d); i = SEP.lastIndex; };
  const num = () => {
    skip();
    NUM.lastIndex = i;
    const m = NUM.exec(d);
    if (!m) throw new SyntaxError(`number expected at ${i}`);
    i = NUM.lastIndex;
    return Number(m[0]);
  };
  // Arc flags may be written run together ("a1 1 0 00 1 1"), so read one character.
  const flag = () => {
    skip();
    const c = d[i++];
    if (c !== '0' && c !== '1') throw new SyntaxError(`flag expected at ${i - 1}`);
    return c === '1';
  };
  try {
    for (skip(); i < d.length; skip()) {
      if (CMD.test(d[i])) cmd = d[i++];
      else if (cmd === 'M') cmd = 'L';
      else if (cmd === 'm') cmd = 'l';
      else if (!cmd || cmd === 'z' || cmd === 'Z') throw new SyntaxError(`command expected at ${i}`);
      const rel = cmd >= 'a';
      const from = [x, y], ox = rel ? x : 0, oy = rel ? y : 0;
      const pt = () => { const px = ox + num(); return [px, oy + num()]; };
      let seg;
      switch (cmd.toUpperCase()) {
        case 'M': seg = { type: 'M', to: pt() }; [sx, sy] = seg.to; break;
        case 'L': seg = { type: 'L', to: pt() }; break;
        case 'H': seg = { type: 'L', to: [ox + num(), y] }; break;
        case 'V': seg = { type: 'L', to: [x, oy + num()] }; break;
        case 'C': seg = { type: 'C', c1: pt(), c2: pt(), to: pt() }; break;
        case 'S': seg = { type: 'C', c1: prev?.type === 'C' ? [2 * x - prev.c2[0], 2 * y - prev.c2[1]] : [x, y], c2: pt(), to: pt() }; break;
        case 'Q': seg = { type: 'Q', c: pt(), to: pt() }; break;
        case 'T': seg = { type: 'Q', c: prev?.type === 'Q' ? [2 * x - prev.c[0], 2 * y - prev.c[1]] : [x, y], to: pt() }; break;
        case 'A': {
          const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag();
          seg = { type: 'A', rx, ry, rot, large, sweep, to: pt() };
          break;
        }
        case 'Z': seg = { type: 'Z', to: [sx, sy] }; break;
      }
      seg.from = from;
      segs.push(seg);
      prev = seg;
      [x, y] = seg.to;
    }
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
  }
  return segs;
}

/** 弧線上的點 / A point on an arc segment, by the SVG spec's centre parameterisation. */
function arcPoint(s, t) {
  const [x1, y1] = s.from, [x2, y2] = s.to;
  let rx = Math.abs(s.rx), ry = Math.abs(s.ry);
  if (!rx || !ry) return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  const phi = (s.rot * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy, yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  const coef = (s.large !== s.sweep ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * yp) / ry, cyp = (-coef * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const angle = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const ux = (xp - cxp) / rx, uy = (yp - cyp) / ry;
  const th1 = angle(1, 0, ux, uy);
  let dth = angle(ux, uy, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!s.sweep && dth > 0) dth -= 2 * Math.PI;
  if (s.sweep && dth < 0) dth += 2 * Math.PI;
  const th = th1 + dth * t;
  return [cos * rx * Math.cos(th) - sin * ry * Math.sin(th) + cx, sin * rx * Math.cos(th) + cos * ry * Math.sin(th) + cy];
}

function pointAt(s, t) {
  const [x0, y0] = s.from, [x1, y1] = s.to, u = 1 - t;
  switch (s.type) {
    case 'C': return [
      u * u * u * x0 + 3 * u * u * t * s.c1[0] + 3 * u * t * t * s.c2[0] + t * t * t * x1,
      u * u * u * y0 + 3 * u * u * t * s.c1[1] + 3 * u * t * t * s.c2[1] + t * t * t * y1,
    ];
    case 'Q': return [u * u * x0 + 2 * u * t * s.c[0] + t * t * x1, u * u * y0 + 2 * u * t * s.c[1] + t * t * y1];
    case 'A': return arcPoint(s, t);
    default: return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  }
}

/** 筆畫 / Segments → strokes `{ points, closed }`, one per subpath. */
export function strokesOf(segs, detail = 0) {
  const strokes = [];
  let cur = null;
  for (const s of segs) {
    if (s.type === 'M') { cur = { points: [s.to], closed: false }; strokes.push(cur); continue; }
    if (!cur) { cur = { points: [s.from], closed: false }; strokes.push(cur); }
    if (s.type === 'Z') { cur.closed = true; cur = null; continue; }
    if (s.type !== 'L') for (let k = 1; k <= detail; k++) cur.points.push(pointAt(s, k / (detail + 1)));
    cur.points.push(s.to);
  }
  return strokes;
}

/**
 * 基本形狀 / A shape element as path data. `num(name)` reads a length
 * attribute; `text` is a path's `d` or a polyline's `points`. Circles and
 * ellipses get four anchors, top first, as drawing programs place them.
 */
export function shapeData(tag, num, text = '') {
  switch (tag) {
    case 'path': return text;
    case 'line': return `M${num('x1')} ${num('y1')} L${num('x2')} ${num('y2')}`;
    case 'polyline':
    case 'polygon': {
      const v = text.trim().split(/[\s,]+/).filter(Boolean).map(Number);
      if (v.length < 4) return '';
      return `M${v.slice(0, v.length & ~1).join(' ')}${tag === 'polygon' ? ' Z' : ''}`;
    }
    case 'rect': {
      const x = num('x'), y = num('y'), w = num('width'), h = num('height');
      return w > 0 && h > 0 ? `M${x} ${y} H${x + w} V${y + h} H${x} Z` : '';
    }
    case 'circle':
    case 'ellipse': {
      const cx = num('cx'), cy = num('cy');
      const rx = num(tag === 'circle' ? 'r' : 'rx'), ry = tag === 'circle' ? rx : num('ry');
      if (!(rx > 0 && ry > 0)) return '';
      const arc = (x, y) => ` A${rx} ${ry} 0 0 1 ${x} ${y}`;
      return `M${cx} ${cy - ry}${arc(cx + rx, cy)}${arc(cx, cy + ry)}${arc(cx - rx, cy)}${arc(cx, cy - ry)} Z`;
    }
    default: return '';
  }
}

export const shapeStrokes = (tag, num, text, detail = 0) => strokesOf(parsePath(shapeData(tag, num, text)), detail);
