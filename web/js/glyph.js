// Letters cut from the display face into dither cells. A letter is read off the font once as a
// grid of font pixels and scaled up by whole cells, so the big letters of a Claude type sit on
// the same grid as the field and can be filled, dithered and switched on cell by cell.

const EM = 18.5185; // Jersey 10: the font-size at which one font pixel is one px
const FACE = '"Jersey 10", ui-monospace, monospace';
const CAP = 10, TAIL = 2, WIDE = 10; // font pixels: cap height, how far Q hangs below, the widest letter
const SS = 4; // the font is drawn this many px to the font pixel and read at each pixel's middle
const units = new Map(), cache = new Map();

function unit(ch) {
  const font = `${EM * SS}px ${FACE}`;
  const key = ch + (document.fonts?.check?.(font) ? '' : '?');
  let u = units.get(key);
  if (u) return u;
  const H = CAP + TAIL;
  const c = document.createElement('canvas');
  c.width = WIDE * SS; c.height = H * SS;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ch, 0, CAP * SS);
  const a = ctx.getImageData(0, 0, c.width, c.height).data;
  const bits = new Uint8Array(WIDE * H);
  let w = 0, h = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < WIDE; x++) {
    if (a[((y * SS + SS / 2) * c.width + x * SS + SS / 2) * 4 + 3] <= 127) continue;
    bits[y * WIDE + x] = 1;
    if (x >= w) w = x + 1;
    if (y >= h) h = y + 1;
  }
  u = { w, h, bits };
  units.set(key, u);
  return u;
}

// One letter at `n` cells to the font pixel: { w, h, stride, bits }. w and h are its own size in
// cells and bits is 1 where it has ink. The baseline is at row 10 * n; only Q goes below it.
export function glyph(ch, n) {
  const u = unit(ch), key = `${ch}:${n}:${u.w}`;
  let g = cache.get(key);
  if (g) return g;
  const w = u.w * n, h = u.h * n, bits = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) bits[y * w + x] = u.bits[Math.floor(y / n) * WIDE + Math.floor(x / n)];
  g = { w, h, stride: w, bits };
  cache.set(key, g);
  return g;
}

// Where each letter of `text` goes on a row `cols` cells wide: the largest whole number of cells
// to the font pixel that fits (at most `max`), with gaps of one to two font pixels.
// `widest` is a width in font pixels to make room for, so every text set with it comes out the
// same size and with the same gaps.
export function setLine(text, cols, { max = 8, widest = 0 } = {}) {
  const chars = [...text];
  const sum = Math.max(widest, chars.reduce((s, ch) => s + unit(ch).w, 0)), gaps = Math.max(0, chars.length - 1);
  const n = Math.max(1, Math.min(max, Math.floor(cols / (sum + gaps))));
  const letters = chars.map((ch) => glyph(ch, n));
  const gap = gaps ? Math.max(n, Math.min(2 * n, Math.floor((cols - sum * n) / gaps))) : 0;
  let x = 0;
  const at = letters.map((g) => { const here = x; x += g.w + gap; return here; });
  return { n, letters, at, gap, width: x - gap, height: Math.max(CAP * n, ...letters.map((g) => g.h)), cap: CAP * n };
}
