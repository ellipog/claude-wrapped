// The Claude type: its look, its four axes, and the story's last card. Four letters lock one at a
// time on the dark ground, the stage flips to the type's own colour, and the name, the blurb and
// the axes follow. The share card and the dashboard draw the same letters and axes from here.
import { C, Px, abgr, bayer, scene, cellCss } from './dither.js';
import { ease } from './anim.js';
import { setLine, glyph } from './glyph.js';
import { typeFor, POLES } from '../copy.js';
import { esc, isNum } from './format.js';

// ---- the look ---------------------------------------------------------------------------------
// Read off the code's letters, so the sixteen types are sixteen pairings of four colours and four
// fields. Night and build pick the colour the reveal lands on (and its flat ramp); depth and fleet
// pick the field that moves behind it.
const COLOURS = {
  DT: { name: 'ice', color: C.ice, flat: 'iceFlat' },
  DB: { name: 'ember', color: C.ember, flat: 'emberFlat' },
  NT: { name: 'bloom', color: C.bloom, flat: 'bloomFlat' },
  NB: { name: 'lime', color: C.lime, flat: 'limeFlat' },
};
const FIELDS = {
  QS: { mode: 'rays', c: [0.5, 0.5], a: [9, 0.25, 0.3, 0.7], gain: 1.4 },
  QF: { mode: 'rain', a: [2, 1.9, 1.1, 0] },
  PS: { mode: 'ripple', c: [0.5, 1.02], a: [38, 1.5, 1.15, 0] },
  PF: { mode: 'swirl', c: [0.5, 0.5], a: [4, 10, 1.3, 0.6] },
};
const PAIRS = ['DN', 'QP', 'TB', 'SF'], IDS = ['night', 'depth', 'build', 'fleet'];
const WIDEST = 29; // font pixels of letters in the widest code, so every type is set at one size

export const isType = (code) => /^[DN][QP][TB][SF]$/.test(code);

export function lookFor(code) {
  const [night, depth, build, fleet] = code;
  return { ...(COLOURS[night + build] || COLOURS.NB), field: FIELDS[depth + fleet] || FIELDS.PF };
}

// The field behind the type card: the story's own ramp, turned down, before the reveal, and the
// type's flat ground after it.
export function typeScene(personality, flat = false) {
  const look = lookFor(typeFor(personality).code);
  const { mode, ...opts } = look.field;
  return scene(mode, flat ? look.flat : 'slick', { ...opts, gain: (opts.gain || 1) * (flat ? 0.9 : 0.66) });
}

// The four axes: both poles, the score from 0 (the first pole) to 1 (the second), which pole the
// code's letter names, how far the score leans that way (0 on the line, 1 at the end), and that
// pole's share out of 100.
export function axesFor(personality, code) {
  const traits = Array.isArray(personality?.traits) ? personality.traits : [];
  return PAIRS.map((pair, i) => {
    const tr = traits.find((x) => x.id === IDS[i]) || {};
    const win = pair[1] === code[i] ? 1 : 0;
    const poles = Array.isArray(tr.pole) && tr.pole.length === 2 ? tr.pole.map(String) : [POLES[pair[0]], POLES[pair[1]]];
    const score = isNum(tr.score) ? Math.max(0, Math.min(1, tr.score)) : (win ? 0.75 : 0.25);
    const lean = Math.max(0, Math.min(1, (win ? score - 0.5 : 0.5 - score) * 2));
    return { pair, poles, win, score, lean, share: Math.round(50 + lean * 50), known: isNum(tr.score) };
  });
}

// ---- drawing ----------------------------------------------------------------------------------

// Paints one letter into a Px: fn(x, y) gives each inked cell's colour as 0xAABBGGRR, or 0.
function stamp(px, g, x0, y0, fn) {
  const { cols, rows, buf } = px;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (!g.bits[y * g.stride + x]) continue;
    const X = x0 + x, Y = y0 + y;
    if (X < cols && Y < rows) buf[Y * cols + X] = fn(X, Y);
  }
}

// The code as cells on its own canvas, at most `cols` wide, in one colour. Returns the canvas and
// how the letters were set: line.at are their x positions in cells, line.n the cells to a font pixel.
export function codeCanvas(code, cols, hex, opts = {}) {
  const line = setLine(code, cols, { widest: WIDEST, ...opts });
  const px = new Px(line.width, line.height), ink = abgr(hex);
  line.letters.forEach((g, i) => stamp(px, g, line.at[i], 0, () => ink));
  px.flush();
  return { canvas: px.canvas, line };
}

// One axis as a bar: a dotted line from pole to pole, a spine at the middle, and a solid block
// from there toward the pole that won, as long as the lean. `p` grows it from 0 to 1. The spine
// takes the canvas's full height and the block leaves a cell above and below, so axes stacked
// without a gap share one spine.
export const AXIS_ROWS = 9;
export function drawAxis(px, axis, p, hex) {
  const { cols, rows } = px, mid = (cols - 1) >> 1, row = (rows - 1) >> 1;
  px.clear();
  for (let x = mid & 1; x < cols; x += 2) px.rect(x, row, 1, 1, hex);
  px.rect(mid, 0, 1, rows, hex);
  const len = Math.round(axis.lean * mid * p);
  if (len > 0) px.rect(axis.win ? mid + 1 : mid - len, 1, len, rows - 2, hex);
  px.flush();
}

// Draws into a type block laid out elsewhere (the dashboard's panel): the code into [data-code]
// and axis N into each [data-axis="N"], each as wide as the room its element has, in the type's colour.
export function paintType(root, personality) {
  const code = typeFor(personality).code;
  if (!isType(code)) return;
  const axes = axesFor(personality, code), cell = cellCss(), hex = lookFor(code).color;
  for (const el of root.querySelectorAll('[data-code]')) el.replaceChildren(codeCanvas(code, Math.floor(el.clientWidth / cell), hex, { max: 4 }).canvas);
  for (const el of root.querySelectorAll('[data-axis]')) {
    const cols = Math.floor(el.clientWidth / cell);
    const px = new Px(Math.max(9, cols - (cols % 2 ? 0 : 1)), AXIS_ROWS);
    drawAxis(px, axes[+el.dataset.axis] || axes[0], 1, hex);
    el.replaceChildren(px.canvas);
  }
}

// ---- the card ---------------------------------------------------------------------------------

const TICK = 110; // ms between the two letters an undecided slot shows
const LOCKS = [1000, 1600, 2200, 2800], LOCK = 300, FLIP = 3900;

export function renderType(k) {
  const L = k.L, p = k.d.personality, t = typeFor(p), look = lookFor(t.code);
  const axes = axesFor(p, t.code);
  const line = setLine(t.code, k.cols, { widest: WIDEST });
  const n = line.n;
  // Both letters of each axis, sat where the code's letter goes.
  const slots = axes.map((a, i) => ({ final: line.letters[i], cands: [glyph(a.pair[0], n), glyph(a.pair[1], n)] }));
  const wide = line.at[3] + Math.max(slots[3].cands[0].w, slots[3].cands[1].w);
  const chars = Math.max(...axes.flatMap((a) => a.poles.map((s) => s.length)));
  const pw = Math.ceil(chars * 9.9) + 12;
  let barCols = Math.floor((k.cw - 2 * (pw + 9)) / k.cell);
  if (barCols % 2 === 0) barCols--;

  k.el.style.setProperty('--type', look.color);
  // A stage too short for the whole reveal (a 320 x 568 phone) sets the name a size down.
  k.el.classList.toggle('is-tight', k.h - k.padTop - k.padBottom < 440);
  const t0 = document.createElement('template');
  t0.innerHTML = `
    <div class="phase phase-a">
      ${L.kick ? `<p class="say rise" style="--d:80ms"><span>${esc(L.kick)}</span></p>` : ''}
      <div class="tcode fade" style="--d:300ms" aria-hidden="true"></div>
      <ul class="tkeys${n < 3 ? ' tkeys--small' : ''} fade" style="--d:300ms" aria-hidden="true">${axes.map((a, i) => `<li style="left:${line.at[i] * k.cell}px">${esc(a.poles[0])}</li>`).join('')}</ul>
    </div>
    <div class="phase phase-b">
      <div class="hero tcode" role="img" aria-label="${esc(t.code)}"></div>
      <p class="say tname">${esc(t.name)}</p>
      ${t.blurb ? `<p class="note tblurb">${esc(t.blurb)}</p>` : ''}
      <ul class="taxes" style="--pw:${pw}px">${axes.map((a) => `<li class="taxis" aria-label="${esc(a.poles[a.win])}, not ${esc(a.poles[1 - a.win])}"><span><b>${esc(a.poles[0])}</b></span><i></i><span><b>${esc(a.poles[1])}</b></span></li>`).join('')}</ul>
    </div>`;
  k.el.append(t0.content);

  // Before the reveal: every slot flickers between its two letters as a thin dither, then fills
  // in Bayer order when it locks.
  const a = new Px(wide, 12 * n);
  k.el.querySelector('.phase-a .tcode').append(a.canvas);
  const keys = [...k.el.querySelectorAll('.tkeys li')];
  const ink = abgr(C.lime), ghost = abgr(C.violet), edge = abgr(C.bone);
  const locks = [0, 0, 0, 0];
  let step = 0;
  const drawA = () => {
    a.clear();
    slots.forEach((s, i) => {
      const lock = Math.ceil(locks[i] * 8) / 8, pick = (step + i) & 1;
      stamp(a, lock > 0 ? s.final : s.cands[pick], line.at[i], 0, (x, y) => {
        const th = bayer(x, y);
        if (th < lock) return ink;
        if (lock > 0 && th < lock + 0.1) return edge;
        return bayer(x + step * 3, y + step * 5) < 0.42 ? ghost : 0;
      });
      if (!(lock > 0)) keys[i].textContent = axes[i].poles[pick];
    });
    a.flush();
  };
  k.tl.tween(0, LOCKS[3], (v, raw) => {
    const now = Math.floor((raw * LOCKS[3]) / TICK);
    if (now !== step) { step = now; k.fx.sound('tick'); }
    drawA();
  }, ease.linear);
  axes.forEach((ax, i) => {
    k.tl.at(LOCKS[i], () => { keys[i].textContent = ax.poles[ax.win]; keys[i].classList.add('is-on'); k.fx.sound('land'); k.fx.pulse(0.25); });
    k.tl.tween(LOCKS[i], LOCK, (v) => { locks[i] = v; drawA(); }, ease.linear);
  });

  // After it: the code in ink on the type's colour, then the axes grow out from the spine.
  k.el.querySelector('.phase-b .tcode').append(codeCanvas(t.code, k.cols, C.void).canvas);
  const rows = [...k.el.querySelectorAll('.taxis')];
  const bars = rows.map((li, i) => {
    const px = new Px(barCols, AXIS_ROWS);
    li.querySelector('i').append(px.canvas);
    drawAxis(px, axes[i], 0, C.void);
    return px;
  });
  if (k.flags.phase === 'a') return;
  k.tl.at(FLIP, () => k.fx.flip(typeScene(p, true), { light: true, color: look.color }, () => {
    k.el.classList.add('is-b');
    k.fx.sound('reveal'); k.fx.pulse(0.5); k.fx.buzz(25);
    const at = k.now() + 1100;
    bars.forEach((px, i) => {
      k.tl.tween(at + i * 140, 420, (v) => drawAxis(px, axes[i], v, C.void), ease.outCubic);
      k.tl.at(at + i * 140 + 420, () => { rows[i].children[axes[i].win ? 2 : 0].classList.add('is-win'); k.fx.sound('tick'); });
    });
  }));
}
