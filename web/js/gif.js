// A GIF89a writer for the saved cards. The pictures are a handful of flat colours, so there is no
// colour reduction to speak of: one shared palette, filled as colours turn up, with the palette's
// own colours seeded so they are always exact. Each frame stores only the box that changed, and
// inside it the pixels that didn't change are written as transparent.

class Bytes {
  constructor(size = 1 << 16) { this.buf = new Uint8Array(size); this.n = 0; }
  room(more) {
    if (this.n + more <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.n + more));
    next.set(this.buf.subarray(0, this.n));
    this.buf = next;
  }
  u8(v) { this.room(1); this.buf[this.n++] = v; }
  u16(v) { this.room(2); this.buf[this.n++] = v & 255; this.buf[this.n++] = (v >> 8) & 255; }
  put(arr, len = arr.length) { this.room(len); this.buf.set(len === arr.length ? arr : arr.subarray(0, len), this.n); this.n += len; }
  ascii(s) { for (let i = 0; i < s.length; i++) this.u8(s.charCodeAt(i)); }
  done() { return this.buf.subarray(0, this.n); }
}

// LZW, as GIF wants it: variable-width codes packed low bit first into blocks of up to 255 bytes.
const HSIZE = 1 << 14;
const hkeys = new Int32Array(HSIZE), hvals = new Uint16Array(HSIZE);

function lzw(pixels, minCode, out) {
  const clear = 1 << minCode, eoi = clear + 1;
  let size = minCode + 1, next = eoi + 1, acc = 0, bits = 0, bn = 0;
  const block = new Uint8Array(255);
  const emit = (code) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      block[bn++] = acc & 255;
      if (bn === 255) { out.u8(255); out.put(block); bn = 0; }
      acc >>>= 8; bits -= 8;
    }
  };
  out.u8(minCode);
  hkeys.fill(-1);
  emit(clear);
  let prefix = pixels[0];
  for (let i = 1; i < pixels.length; i++) {
    const k = pixels[i], key = (prefix << 8) | k;
    let h = (Math.imul(key, 0x9E3779B1) >>> 18) & (HSIZE - 1);
    while (hkeys[h] !== -1 && hkeys[h] !== key) h = (h + 1) & (HSIZE - 1);
    if (hkeys[h] === key) { prefix = hvals[h]; continue; }
    emit(prefix);
    if (next < 4096) {
      hkeys[h] = key; hvals[h] = next;
      if (next === 1 << size) size++;
      next++;
    } else {
      emit(clear);
      hkeys.fill(-1);
      size = minCode + 1; next = eoi + 1;
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) { block[bn++] = acc & 255; }
  if (bn > 0) { out.u8(bn); out.put(block, bn); }
  out.u8(0);
}

const bucket = (c) => ((c >> 3) & 0x1F) | (((c >> 11) & 0x1F) << 5) | (((c >> 19) & 0x1F) << 10);

export class Gif {
  // `seed`: hex colours that must come out exact. Index 0 is kept to mean "same as the last frame".
  constructor(width, height, { seed = [] } = {}) {
    this.w = width; this.h = height;
    this.palette = new Uint8Array(768);
    this.count = 1;
    this.exact = new Map(); // 0xBBGGRR -> index
    this.near = new Map(); // the same colour at 5 bits a channel -> index
    this.frames = [];
    this.prev = null;
    this.idx = new Uint8Array(width * height);
    for (const hex of seed) {
      const n = parseInt(hex.slice(1), 16);
      this.index(((n & 255) << 16) | (n & 0xFF00) | (n >> 16), true);
    }
  }

  index(c, pin = false) {
    let i = this.exact.get(c);
    if (i !== undefined) return i;
    const b = bucket(c);
    i = pin ? undefined : this.near.get(b);
    if (i === undefined) {
      if (this.count < 256) {
        i = this.count++;
        this.palette[i * 3] = c & 255; this.palette[i * 3 + 1] = (c >> 8) & 255; this.palette[i * 3 + 2] = (c >> 16) & 255;
        if (!this.near.has(b)) this.near.set(b, i);
      } else {
        // The table is full: take the closest colour in it.
        let best = Infinity;
        const r = c & 255, g = (c >> 8) & 255, bl = (c >> 16) & 255, p = this.palette;
        for (let j = 1; j < 256; j++) {
          const dr = p[j * 3] - r, dg = p[j * 3 + 1] - g, db = p[j * 3 + 2] - bl, d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
          if (d < best) { best = d; i = j; }
        }
      }
    }
    this.exact.set(c, i);
    return i;
  }

  // rgba: the frame's pixels, width * height * 4 bytes. delay in ms.
  add(rgba, delay) {
    const { w, h, idx } = this;
    const src = new Uint32Array(rgba.buffer, rgba.byteOffset, w * h);
    const prev = this.prev;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, lastC = -1, lastI = 0;
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const v = src[i];
        if (prev && prev[i] === v) { idx[i] = 0; continue; }
        const c = v & 0xFFFFFF;
        if (c !== lastC) { lastC = c; lastI = this.index(c); }
        idx[i] = lastI;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    const cs = Math.max(2, Math.round(delay / 10));
    if (x1 < 0) { // nothing moved: the last frame just stays up longer
      if (this.frames.length) this.frames[this.frames.length - 1].delay += cs;
      return;
    }
    if (prev) prev.set(src); else this.prev = src.slice();
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    let box = idx;
    if (bw !== w || bh !== h) {
      box = new Uint8Array(bw * bh);
      for (let y = 0; y < bh; y++) box.set(idx.subarray((y0 + y) * w + x0, (y0 + y) * w + x0 + bw), y * bw);
    }
    const out = new Bytes(Math.max(1024, (bw * bh) >> 3));
    lzw(box, 8, out);
    this.frames.push({ x: x0, y: y0, w: bw, h: bh, delay: cs, data: out.done(), clear: this.frames.length > 0 });
  }

  // The finished file, as bytes.
  finish() {
    const out = new Bytes(1024 + this.frames.reduce((s, f) => s + f.data.length + 32, 0));
    out.ascii('GIF89a');
    out.u16(this.w); out.u16(this.h);
    out.u8(0xF7); out.u8(0); out.u8(0); // a 256-colour global table
    out.put(this.palette);
    out.u8(0x21); out.u8(0xFF); out.u8(11); out.ascii('NETSCAPE2.0'); out.u8(3); out.u8(1); out.u16(0); out.u8(0); // loop for ever
    for (const f of this.frames) {
      out.u8(0x21); out.u8(0xF9); out.u8(4); out.u8(0x04 | (f.clear ? 1 : 0)); out.u16(f.delay); out.u8(0); out.u8(0);
      out.u8(0x2C); out.u16(f.x); out.u16(f.y); out.u16(f.w); out.u16(f.h); out.u8(0);
      out.put(f.data);
    }
    out.u8(0x3B);
    return out.done();
  }
}
