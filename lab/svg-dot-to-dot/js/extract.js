/**
 * 讀取 SVG / Read an uploaded SVG and pull out its strokes.
 *
 * The file is parsed, never run: scripts, embedded HTML and event handlers are
 * stripped first. It is then laid out off screen for a moment so the browser
 * can resolve every transform, nested viewport and unit; each shape's points
 * are mapped into the root's own coordinates (its viewBox), which is also
 * where the original picture is drawn back for the reveal.
 */
import { shapeStrokes } from './path.js';

const SHAPES = 'path,polygon,polyline,line,rect,circle,ellipse';
const SKIP = 'defs,clipPath,mask,symbol,marker,pattern';
const UNSAFE = 'script,foreignObject,iframe,object,embed';

export function readSvg(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = doc.documentElement;
  if (doc.getElementsByTagName('parsererror').length || root.localName !== 'svg') throw new Error('not an svg');
  for (const el of root.querySelectorAll(UNSAFE)) el.remove();
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || (/href$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
    }
  }
  return root;
}

export function extract(root, host, detail) {
  const svg = document.importNode(root, true);
  host.replaceChildren(svg);
  try {
    const inv = svg.getScreenCTM()?.inverse();
    const hidden = (el) => {
      for (let n = el; n && n !== svg; n = n.parentElement) if (getComputedStyle(n).display === 'none') return true;
      return false;
    };
    const strokes = [];
    for (const el of svg.querySelectorAll(SHAPES)) {
      if (el.closest(SKIP) || hidden(el)) continue;
      const ctm = el.getScreenCTM();
      if (!ctm || !inv) continue;
      const m = inv.multiply(ctm);
      const num = (n) => el[n]?.baseVal?.value ?? (parseFloat(el.getAttribute(n)) || 0);
      const text = el.getAttribute(el.localName === 'path' ? 'd' : 'points') ?? '';
      for (const s of shapeStrokes(el.localName, num, text, detail)) {
        strokes.push({
          closed: s.closed,
          points: s.points.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]),
        });
      }
    }
    const vb = svg.viewBox.baseVal;
    const box = vb && vb.width > 0 && vb.height > 0
      ? { x: vb.x, y: vb.y, w: vb.width, h: vb.height }
      : { x: 0, y: 0, w: svg.width.baseVal.value, h: svg.height.baseVal.value };
    const href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
    return { strokes, original: { href, ...box } };
  } finally {
    host.replaceChildren();
  }
}
