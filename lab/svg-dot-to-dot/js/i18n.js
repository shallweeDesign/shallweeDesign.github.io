/** 介面文字 / Interface text, 繁體中文 and English. */
const DICT = {
  'zh-TW': {
    title: 'SVG 數字連連看',
    subtitle: '上傳一張 SVG，依照它的錨點做成數字連連看，可以列印，也可以直接在畫面上玩。',
    upload: '選擇 SVG 檔',
    drop: '或把檔案拖進來',
    sample: '用範例圖試試看',
    points: '點',
    detail: '曲線加點',
    detailHint: '0 = 只用錨點。每段曲線中間再加幾個點，圓才不會變成菱形。',
    gap: '合併距離',
    gapHint: '靠得太近的點合成一個。',
    look: '外觀',
    dot: '點的大小',
    font: '數字大小',
    answer: '顯示答案線',
    ghost: '顯示原圖淡影',
    mode: '模式',
    modeEdit: '設定',
    modePlay: '來玩',
    restart: '重來',
    export: '輸出',
    exportSvg: '題目 SVG',
    exportPng: '題目 PNG',
    exportAnswer: '答案 SVG',
    print: '列印',
    stats: '{steps} 個數字，{strokes} 筆。',
    many: '點很多，可以把「合併距離」調大。',
    legend: '◎ 是每一筆的起點；「1/9」表示最後要連回這一點。',
    next: '下一個：{n}',
    done: '完成了！🎉',
    empty: '先上傳一張 SVG，或用範例圖試試看。',
    errBad: '讀不懂這個檔案，請確認它是 SVG。',
    errEmpty: '這張 SVG 裡找不到可以連的線條（文字要先轉外框）。',
    errType: '請放 SVG 檔。',
  },
  en: {
    title: 'SVG Dot-to-Dot',
    subtitle: 'Upload an SVG and turn its anchor points into a numbered dot-to-dot — print it, or play it on screen.',
    upload: 'Choose an SVG',
    drop: 'or drop it here',
    sample: 'Try the sample',
    points: 'Points',
    detail: 'Curve points',
    detailHint: '0 = anchors only. Adds points inside each curve so a circle isn’t a diamond.',
    gap: 'Merge distance',
    gapHint: 'Points closer than this become one.',
    look: 'Look',
    dot: 'Dot size',
    font: 'Number size',
    answer: 'Show the answer',
    ghost: 'Show the original faintly',
    mode: 'Mode',
    modeEdit: 'Set up',
    modePlay: 'Play',
    restart: 'Start over',
    export: 'Export',
    exportSvg: 'Puzzle SVG',
    exportPng: 'Puzzle PNG',
    exportAnswer: 'Answer SVG',
    print: 'Print',
    stats: '{steps} numbers, {strokes} strokes.',
    many: 'That’s a lot of dots — try a bigger merge distance.',
    legend: '◎ marks where each stroke starts; “1/9” means finish back on that dot.',
    next: 'Next: {n}',
    done: 'Done! 🎉',
    empty: 'Upload an SVG, or try the sample.',
    errBad: 'Couldn’t read that file — is it an SVG?',
    errEmpty: 'No lines to connect in this SVG (convert text to outlines first).',
    errType: 'Please drop an SVG file.',
  },
};

const stored = () => { try { return localStorage.getItem('dots-lang'); } catch { return null; } };
let current = stored() ?? (navigator.language.startsWith('zh') ? 'zh-TW' : 'en');
if (!DICT[current]) current = 'en';

export const lang = () => current;

export const t = (key, vars = {}) => (DICT[current][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export function applyI18n() {
  document.documentElement.lang = current === 'en' ? 'en' : 'zh-Hant';
  document.title = t('title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
}

export function toggleLang() {
  current = current === 'en' ? 'zh-TW' : 'en';
  try { localStorage.setItem('dots-lang', current); } catch { /* private mode */ }
  applyI18n();
}
