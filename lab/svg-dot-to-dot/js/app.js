/**
 * 介面 / Wiring: upload → strokes → puzzle, the controls, play mode and export.
 */
import { readSvg, extract } from './extract.js';
import { buildPuzzle, placeLabels } from './layout.js';
import { puzzleSvg } from './render.js';
import { SAMPLE } from './sample.js';
import { t, lang, applyI18n, toggleLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');

/** 設定 / Sizes are in pixels as if the drawing were 700 px across. */
const opts = { detail: 0, gap: 6, dot: 3, font: 13, answer: false, ghost: false };
let doc = null;    // { root, name }
let raw = null;    // extracted strokes + original picture
let model = null;  // dots, steps, labels, sizes
let mode = 'edit';
let next = 0;      // play: index of the step to click
let message = { key: 'empty', vars: {} };

function say(key, vars = {}) {
  message = { key, vars };
  $('status').textContent = t(key, vars) + (vars.many ? ` ${t('many')}` : '');
}

function open(text, name) {
  let root;
  try { root = readSvg(text); } catch { return say('errBad'); }
  doc = { root, name: name.replace(/\.svg$/i, '') || 'puzzle' };
  runExtract();
}

function runExtract() {
  if (!doc) return;
  raw = extract(doc.root, $('measure'), opts.detail);
  rebuild();
}

function bounds(points) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function makeModel({ strokes, original }) {
  const all = strokes.flatMap((s) => s.points);
  if (!all.length) return null;
  const b = bounds(all);
  const u = Math.max(b.w, b.h) / 700 || 1;
  const r = opts.dot * u, font = opts.font * u;
  const { dots, steps } = buildPuzzle(strokes, opts.gap * u);
  if (!steps.length) return null;
  const labels = placeLabels(dots, steps, r, font);
  const edge = [
    ...dots.flatMap((d) => [[d.x - r * 2.4, d.y - r * 2.4], [d.x + r * 2.4, d.y + r * 2.4]]),
    ...labels.flatMap((l) => [[l.x - l.w / 2, l.y - l.h / 2], [l.x + l.w / 2, l.y + l.h / 2]]),
  ];
  const box = bounds(edge), pad = font * 1.5;
  box.x -= pad; box.y -= pad; box.w += pad * 2; box.h += pad * 2;
  return { dots, steps, labels, r, font, box, original, strokes: steps.filter((s) => s.pen === 'move').length };
}

function rebuild() {
  model = raw && makeModel(raw);
  next = 0;
  draw();
  if (!model) return say(doc ? 'errEmpty' : 'empty');
  say('stats', { steps: model.steps.length, strokes: model.strokes, many: model.steps.length > 300 });
}

function draw() {
  stage.classList.toggle('is-play', mode === 'play');
  $('legend').hidden = !model;
  stage.innerHTML = model
    ? puzzleSvg(model, { answer: mode === 'edit' && opts.answer, ghost: mode === 'edit' && opts.ghost, play: mode === 'play' })
    : `<p class="placeholder">${t('empty')}</p>`;
  progress();
}

function progress() {
  const p = $('progress');
  p.hidden = mode !== 'play' || !model;
  if (p.hidden) return;
  p.textContent = next < model.steps.length ? t('next', { n: next + 1 }) : t('done');
}

/* 玩 / Play: click the dots in order. The nearest dot to the click counts. */

stage.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || !model || next >= model.steps.length) return;
  const svg = stage.querySelector('svg');
  const ctm = svg?.getScreenCTM();
  if (!ctm) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
  const reach = Math.max(model.r * 3, model.font, 24 / ctm.a);
  const away = (d) => Math.hypot(p.x - d.x, p.y - d.y);
  let near = -1, nearest = reach;
  model.dots.forEach((d, i) => { if (away(d) < nearest) { nearest = away(d); near = i; } });
  if (near < 0) return;
  const want = model.steps[next].dot;
  if (away(model.dots[want]) <= nearest + 1e-9) return advance(svg);
  const el = svg.querySelector(`#dot-${near}`);
  el?.classList.remove('is-wrong');
  void el?.getBoundingClientRect();
  el?.classList.add('is-wrong');
  svg.querySelector(`#dot-${want}`)?.classList.add('is-next');
});

function advance(svg) {
  const step = model.steps[next];
  if (step.pen === 'line') {
    const a = model.dots[model.steps[next - 1].dot], b = model.dots[step.dot];
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })) line.setAttribute(k, v);
    svg.querySelector('.drawn').append(line);
  }
  svg.querySelector('.is-next')?.classList.remove('is-next');
  svg.querySelector(`#dot-${step.dot}`)?.classList.add('is-done');
  next++;
  if (next === model.steps.length) svg.classList.add('is-finished');
  progress();
}

function setMode(m) {
  mode = m;
  $('mode-edit').setAttribute('aria-pressed', m === 'edit');
  $('mode-play').setAttribute('aria-pressed', m === 'play');
  $('restart').hidden = m !== 'play';
  $('view-opts').disabled = m === 'play';
  next = 0;
  draw();
}

/* 輸出 / Export */

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const svgBlob = (answer, size = 1200) => new Blob([puzzleSvg(model, { answer, size })], { type: 'image/svg+xml' });

async function savePng() {
  const size = 2400;
  const img = new Image();
  img.src = URL.createObjectURL(svgBlob(false, size));
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round((size * model.box.h) / model.box.w);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(img.src);
  canvas.toBlob((b) => save(b, `${doc.name}-dots.png`), 'image/png');
}

/* 控制項 / Controls */

for (const id of ['detail', 'gap', 'dot', 'font']) {
  const input = $(id), out = $(`${id}-out`);
  input.value = opts[id];
  out.textContent = input.value;
  input.addEventListener('input', () => {
    opts[id] = Number(input.value);
    out.textContent = input.value;
    if (id === 'detail') runExtract(); else rebuild();
  });
}
for (const id of ['answer', 'ghost']) {
  $(id).addEventListener('change', () => { opts[id] = $(id).checked; draw(); });
}

$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (file) open(await file.text(), file.name);
  e.target.value = '';
});
$('sample').addEventListener('click', () => open(SAMPLE, lang() === 'en' ? 'sailboat' : '帆船'));
$('mode-edit').addEventListener('click', () => setMode('edit'));
$('mode-play').addEventListener('click', () => setMode('play'));
$('restart').addEventListener('click', () => setMode('play'));
$('export-svg').addEventListener('click', () => model && save(svgBlob(false), `${doc.name}-dots.svg`));
$('export-answer').addEventListener('click', () => model && save(svgBlob(true), `${doc.name}-answer.svg`));
$('export-png').addEventListener('click', () => model && savePng());
$('print').addEventListener('click', () => {
  if (!model) return;
  $('print-sheet').innerHTML = puzzleSvg(model);
  window.print();
});
$('lang').addEventListener('click', () => {
  toggleLang();
  say(message.key, message.vars);
  if (!model) draw(); else progress();
});

addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('is-dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('is-dragging'); });
addEventListener('drop', async (e) => {
  e.preventDefault();
  document.body.classList.remove('is-dragging');
  const file = e.dataTransfer.files[0];
  if (!file) return;
  if (file.type !== 'image/svg+xml' && !/\.svg$/i.test(file.name)) return say('errType');
  open(await file.text(), file.name);
});

applyI18n();
say('empty');
draw();
if (location.hash === '#demo') $('sample').click();
