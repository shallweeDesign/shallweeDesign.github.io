/**
 * 題目圖 / The puzzle as SVG markup — the same markup on screen, in the
 * download and on paper. Coordinates are the original drawing's own.
 */
const f = (v) => +v.toFixed(2);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function answerPath(m) {
  return m.steps.map((s) => `${s.pen === 'move' ? 'M' : 'L'}${f(m.dots[s.dot].x)} ${f(m.dots[s.dot].y)}`).join('');
}

/**
 * `answer` draws the lines, `ghost` the original faintly behind, `play` adds
 * the layers the game draws into, `size` sets a pixel width for export.
 */
export function puzzleSvg(m, { answer = false, ghost = false, play = false, size = 0 } = {}) {
  const { box, r, font, dots, labels } = m;
  const dims = size ? ` width="${size}" height="${Math.round((size * box.h) / box.w)}"` : '';
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(box.x)} ${f(box.y)} ${f(box.w)} ${f(box.h)}"${dims}>`];
  if (size) out.push(`<rect x="${f(box.x)}" y="${f(box.y)}" width="${f(box.w)}" height="${f(box.h)}" fill="#fff"/>`);
  const o = m.original;
  if (o && (ghost || play)) {
    out.push(`<image class="reveal${ghost ? ' is-ghost' : ''}" href="${esc(o.href)}" x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}"/>`);
  }
  const line = `fill="none" stroke-width="${f(r * 0.8)}" stroke-linecap="round" stroke-linejoin="round"`;
  if (answer) out.push(`<path class="answer" d="${answerPath(m)}" ${line} stroke="#e4572e" opacity="0.75"/>`);
  if (play) out.push(`<g class="drawn" ${line}></g>`);
  out.push('<g class="dots" fill="#222">');
  dots.forEach((d, i) => {
    if (d.start) out.push(`<circle class="ring" cx="${f(d.x)}" cy="${f(d.y)}" r="${f(r * 2.2)}" fill="none" stroke="#222" stroke-width="${f(r * 0.4)}"/>`);
    out.push(`<circle class="dot" id="dot-${i}" cx="${f(d.x)}" cy="${f(d.y)}" r="${f(r)}"/>`);
  });
  out.push(`</g><g class="labels" font-family="Helvetica, Arial, sans-serif" font-size="${f(font)}" text-anchor="middle" fill="#222">`);
  labels.forEach((l, i) => {
    const bold = dots[i].start ? ' font-weight="700"' : '';
    out.push(`<text x="${f(l.x)}" y="${f(l.y)}" dy="0.36em"${bold}>${l.text}</text>`);
  });
  out.push('</g></svg>');
  return out.join('');
}
