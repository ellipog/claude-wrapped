// The share card: a 1080x1920 summary drawn on a canvas, saved as PNG or passed to the share sheet.
import { drawField, scene, C } from './dither.js';
import { isType, axesFor, codeCanvas } from './type.js';
import { typeFor, LINES } from '../copy.js';
import { compact, usd, hourLabel, date, has, isNum, str, full, esc, parts } from './format.js';

export const SHARE_W = 1080, SHARE_H = 1920;
const CELLPX = 8;
const J = (module) => module * 18.5185; // Jersey 10 font-size for a letter pixel of `module` px

export const WAYS = [
  { id: 'void', name: 'Night', ramp: 'slick', ground: C.void, fg: C.bone, mute: C.mute, accent: C.lime },
  { id: 'lime', name: 'Lime', ramp: 'limeFlat', ground: C.lime, fg: C.void, mute: '#4B6126', accent: C.void },
  { id: 'ember', name: 'Ember', ramp: 'emberFlat', ground: C.ember, fg: C.void, mute: '#683A26', accent: C.void },
  { id: 'ice', name: 'Ice', ramp: 'iceFlat', ground: C.ice, fg: C.void, mute: '#2B5D62', accent: C.void },
];

async function fonts() {
  try { await Promise.all([document.fonts.load(`${J(4)}px "Jersey 10"`), document.fonts.load('33px "Departure Mono"')]); } catch { /* draw with what we have */ }
}

function stats(d, showProject) {
  const s = d.share || {};
  const rows = [
    ['Top model', str(s.top_model) || str(d.models?.[0]?.label)],
    showProject ? ['Top project', str(s.top_project)] : null,
    ['API value', has(s.usd) ? usd(s.usd) : ''],
    ['Longest streak', has(s.streak) ? `${s.streak} ${s.streak === 1 ? 'day' : 'days'}` : ''],
    ['Peak hour', isNum(s.peak_hour) ? hourLabel(s.peak_hour) : ''],
    ['Top tool', str(s.top_tool)],
    ['Commits', has(s.commits) ? full(s.commits) : ''],
    ['Requests', has(d.totals?.requests) ? compact(d.totals.requests) : ''],
  ];
  return rows.filter((r) => r && r[1]).slice(0, 8);
}

// The field turns once every SHARE_LOOP seconds, so frames across one turn make a seamless loop.
export const SHARE_T = 3.1, SHARE_LOOP = 2 * Math.PI;

// `scale` draws the same card smaller (0.5 for the GIF); `time` is the field's clock.
export async function drawShare(canvas, d, wayId = 'void', { showProject = true, scale = 1, time = SHARE_T } = {}) {
  await fonts();
  const way = WAYS.find((w) => w.id === wayId) || WAYS[0];
  canvas.width = SHARE_W * scale; canvas.height = SHARE_H * scale;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const cols = SHARE_W / CELLPX, rows = SHARE_H / CELLPX;
  const f = document.createElement('canvas');
  f.width = cols; f.height = rows;
  // The field keeps to a band along the bottom edge: everything with text on it is flat.
  drawField(f.getContext('2d'), cols, rows, scene('swirl', way.ramp, { c: [0.8, 1.02], a: [5, 13, 0.7, 1], quiet: [-1, 0.85], soft: 0.05 }), time);
  ctx.drawImage(f, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const X = 72;
  const text = (s, x, y, font, color, align = 'left') => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y); };
  // Largest module from `max` down whose text fits `width`.
  const fit = (s, max, width, min = 2) => { for (let m = max; m >= min; m--) { ctx.font = `${J(m)}px "Jersey 10"`; if (ctx.measureText(s).width <= width) return m; } return min; };

  const year = d.meta?.year ? String(d.meta.year) : '';
  text('Claude Wrapped', X, 152, '44px "Departure Mono"', way.fg);
  if (year) text(year, SHARE_W - X, 152, '44px "Departure Mono"', way.fg, 'right');

  // The type: the code in cells as the largest thing on the card, what each letter stands for
  // under it, then the name. Without a type, the token count takes that place.
  const t = typeFor(d.personality);
  const hasType = isType(t.code);
  let y = 224;
  if (hasType) {
    const { canvas: code, line } = codeCanvas(t.code, (SHARE_W - 2 * X) / CELLPX, way.accent);
    ctx.drawImage(code, X, y, code.width * CELLPX, code.height * CELLPX);
    y += (line.cap + 2 * line.n) * CELLPX; // the room a Q's tail takes, whether or not there is one
    axesFor(d.personality, t.code).forEach((a, i) => text(a.poles[a.win], X + line.at[i] * CELLPX, y + 36, '33px "Departure Mono"', way.mute));
    const m = fit(t.name, 6, SHARE_W - 2 * X);
    text(t.name, X, y + 156, `${J(m)}px "Jersey 10"`, way.fg);
    y += 156;
  }

  const tokens = has(d.share?.tokens) ? d.share.tokens : d.totals?.tokens;
  const big = hasType ? 14 : 24;
  if (has(tokens)) {
    const s = compact(tokens);
    const m = fit(s, big, SHARE_W - 2 * X - 20, 10);
    text(s, X - (hasType ? 4 : 10), y + 76 + 10 * big, `${J(m)}px "Jersey 10"`, hasType ? way.fg : way.accent);
    text('tokens', X, y + 134 + 10 * big, '44px "Departure Mono"', way.fg);
  }
  y += 134 + 10 * big;

  const items = stats(d, showProject);
  const colW = (SHARE_W - 2 * X) / 2, top = y + 96, rowH = 128;
  items.forEach(([label, value], i) => {
    const x = X + (i % 2) * colW, yy = top + Math.floor(i / 2) * rowH;
    text(label, x, yy, '33px "Departure Mono"', way.mute);
    const m = fit(value, 4, colW - 36);
    text(value, x, yy + 70, `${J(m)}px "Jersey 10"`, way.fg);
  });

  const from = d.meta?.from, to = d.meta?.to;
  if (parts(from) && parts(to)) text(`${date(from)} to ${date(to)} ${parts(to).y}`, X, Math.min(SHARE_H - 328, top + Math.ceil(items.length / 2) * rowH + 38), '33px "Departure Mono"', way.mute);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

// The share card inside the story: the picture, its colourway and the project-name switch. The
// save row under the stage saves it; what is chosen here is kept in `used.share` for that.
export function renderShare(k) {
  const L = LINES.share(k.d);
  const pick = k.used.share || (k.used.share = { way: 'void', showProject: true });
  const roomH = k.h - k.padTop - k.padBottom - 84;
  const hgt = Math.max(240, Math.min(roomH, (k.cw * 16) / 9));
  const hasProject = !!str(k.d.share?.top_project);
  const t = document.createElement('template');
  t.innerHTML = `
    <div class="sharecard fade" style="--d:150ms;height:${Math.floor(hgt)}px" data-nonav><canvas width="${SHARE_W}" height="${SHARE_H}" aria-label="Summary card"></canvas></div>
    <div class="sharebar fade" style="--d:400ms" data-nonav>
      <div class="swatches" role="radiogroup" aria-label="Colour">${WAYS.map((w) => `<button type="button" role="radio" aria-checked="${w.id === pick.way}" aria-label="${esc(w.name)}" data-way="${w.id}" style="--sw:${w.ground};--sw2:${w.accent}"></button>`).join('')}</div>
      ${hasProject ? `<label class="toggle"><input type="checkbox"${pick.showProject ? ' checked' : ''}><span>${esc(L.names)}</span></label>` : ''}
    </div>`;
  k.el.append(t.content);
  const canvas = k.el.querySelector('canvas');
  const redraw = () => drawShare(canvas, k.d, pick.way, { showProject: pick.showProject });
  redraw();
  k.el.querySelectorAll('[data-way]').forEach((b) => b.addEventListener('click', () => {
    pick.way = b.dataset.way;
    k.el.querySelectorAll('[data-way]').forEach((o) => o.setAttribute('aria-checked', String(o === b)));
    k.fx.sound('tick');
    redraw();
  }));
  k.el.querySelector('.toggle input')?.addEventListener('change', (e) => { pick.showProject = e.target.checked; redraw(); });
}
