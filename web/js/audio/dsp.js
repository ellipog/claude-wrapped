// Plain number work on sample arrays: no audio nodes here. The engine, the sound lab and the
// render tool all use it, so a sound is the same samples wherever it is made.

export const dB = (v) => 10 ** (v / 20);
export const toDb = (v) => 20 * Math.log10(Math.max(v, 1e-9));

// Seeded random numbers (mulberry32), so every bake of a sound is identical.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// White noise that only changes every `hold` samples: the lower its clock, the coarser the grain.
export function whiteTable(n, hold, rnd) {
  const d = new Float32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) { if (i % hold === 0) v = rnd() * 2 - 1; d[i] = v; }
  return d;
}

// One-bit noise from a shift register, as sound chips made it. The short register repeats every
// 93 steps, so it has a pitch: its clock divided by 93.
export function lfsrTable(n, hold, short) {
  const d = new Float32Array(n);
  let reg = 1, v = 1;
  for (let i = 0; i < n; i++) {
    if (i % hold === 0) {
      const bit = (reg ^ (reg >> (short ? 6 : 1))) & 1;
      reg = (reg >> 1) | (bit << 14);
      v = reg & 1 ? 1 : -1;
    }
    d[i] = v;
  }
  return d;
}

// A reverb impulse made of velvet noise: sparse +1 and -1 pulses, one per slot at a random place
// in it, fading out and losing treble as they go. It is a one-bit, dithered room.
export function velvet(sr, { seconds, t60, density = 2000, lpFrom = 9000, lpTo = 1400, pre = 0.008, early = [], seed = 1, gain = 1 }) {
  const n = Math.ceil(seconds * sr), slot = sr / density, start = Math.floor(pre * sr);
  const out = [];
  for (let ch = 0; ch < 2; ch++) {
    const rnd = rng(seed * 7919 + ch * 104729 + 13);
    const h = new Float32Array(n);
    for (let m = 0; start + m * slot < n; m++) {
      const at = start + Math.floor(m * slot + rnd() * (slot - 1));
      if (at < n) h[at] = rnd() < 0.5 ? -1 : 1;
    }
    for (const [ms, g] of early) {
      const at = start + Math.floor((ms * (0.92 + 0.16 * rnd()) * sr) / 1000);
      if (at < n) h[at] += (rnd() < 0.5 ? -1 : 1) * g * 6;
    }
    // Two one-pole low-passes whose cutoff falls as the tail goes on, then the decay itself.
    let y1 = 0, y2 = 0, e = 0;
    const k = -6.9078 / (t60 * sr);
    for (let i = start; i < n; i++) {
      const t = (i - start) / (n - start);
      const a = 1 - Math.exp((-2 * Math.PI * lpFrom * (lpTo / lpFrom) ** t) / sr);
      y1 += a * (h[i] - y1);
      y2 += a * (y1 - y2);
      const v = y2 * Math.exp(k * (i - start));
      h[i] = v;
      e += v * v;
    }
    // A short fade at the very end, so a truncated tail can't click.
    const f = Math.min(n, Math.floor(0.03 * sr));
    for (let i = 0; i < f; i++) h[n - 1 - i] *= i / f;
    const norm = gain / Math.sqrt(e || 1);
    for (let i = 0; i < n; i++) h[i] *= norm;
    out.push(h);
  }
  return out;
}

// Sample-rate and bit-depth reduction, in place. The quantiser gets a four-step ordered dither,
// so a fading tail turns to a fine pattern before it goes, and silence stays silent.
const PATTERN = [-0.375, 0.125, -0.125, 0.375];
export function crush(d, sr, rate, bits, smooth = 0) {
  const step = 2 / 2 ** bits, inc = Math.min(1, rate / sr);
  const a = smooth ? 1 - Math.exp((-2 * Math.PI * smooth) / sr) : 1;
  let ph = 1, held = 0, n = 0, y = 0;
  for (let i = 0; i < d.length; i++) {
    ph += inc;
    if (ph >= 1) { ph -= 1; held = Math.round(d[i] / step + PATTERN[n++ & 3]) * step; }
    y += a * (held - y);
    d[i] = y;
  }
}

export function fade(d, nIn, nOut) {
  const n = d.length;
  for (let i = 0; i < nIn && i < n; i++) d[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nIn);
  for (let i = 0; i < nOut && i < n; i++) d[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nOut);
}

// Index after the last sample louder than `floor` in any channel.
export function lastAbove(chans, floor) {
  let end = 0;
  for (const d of chans) {
    let i = d.length - 1;
    while (i > end && Math.abs(d[i]) < floor) i--;
    if (i > end) end = i;
  }
  return end + 1;
}

function biquad(d, b0, b1, b2, a1, a2) {
  const o = new Float32Array(d.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    o[i] = y;
  }
  return o;
}

// The K weighting of ITU-R BS.1770: a high shelf, then a high-pass.
export function kWeight(d, sr) {
  const K = Math.tan((Math.PI * 1681.974450955533) / sr), Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, Q = 0.7071752369554196;
  const a0 = 1 + K / Q + K * K;
  const s = biquad(d, (Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0);
  const K2 = Math.tan((Math.PI * 38.13547087602444) / sr), Q2 = 0.5003270373238773, c0 = 1 + K2 / Q2 + K2 * K2;
  return biquad(s, 1, -2, 1, (2 * (K2 * K2 - 1)) / c0, (1 - K2 / Q2 + K2 * K2) / c0);
}

// Level figures for a sound. `lmax` is the loudest 100 ms, K-weighted, with channel powers added
// (a mono sound counts as playing from both speakers). That is what the bake levels sounds by.
export function measure(chans, sr) {
  const n = chans[0].length, win = Math.max(1, Math.round(0.1 * sr)), hop = Math.max(1, Math.round(0.01 * sr));
  let peak = 0, sum = 0, dc = 0;
  const acc = new Float64Array(n + 1);
  for (const d of chans) {
    const k = kWeight(d, sr);
    let run = 0;
    for (let i = 0; i < n; i++) {
      const v = d[i], a = Math.abs(v);
      if (a > peak) peak = a;
      sum += v * v; dc += v;
      run += k[i] * k[i];
      acc[i + 1] += run;
    }
  }
  const mono = chans.length === 1 ? 2 : 1;
  let best = 0;
  if (n <= win) best = acc[n] / win;
  else for (let i = 0; i + win <= n; i += hop) { const p = (acc[i + win] - acc[i]) / win; if (p > best) best = p; }
  return {
    peak: toDb(peak),
    rms: 10 * Math.log10(Math.max(sum / (n * chans.length), 1e-18)),
    lmax: -0.691 + 10 * Math.log10(Math.max(best * mono, 1e-18)),
    lint: -0.691 + 10 * Math.log10(Math.max((acc[n] / n) * mono, 1e-18)),
    dc: dc / (n * chans.length),
  };
}

// Halve the sample rate of a loop: a windowed-sinc low-pass that wraps around the ends, so the
// loop still joins up, then every second sample.
export function halve(d) {
  const taps = 47, mid = (taps - 1) / 2, h = new Float64Array(taps), n = d.length;
  let s = 0;
  for (let i = 0; i < taps; i++) {
    const x = i - mid, w = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * i) / (taps - 1));
    h[i] = (x === 0 ? 0.46 : Math.sin(Math.PI * 0.46 * x) / (Math.PI * x)) * w;
    s += h[i];
  }
  const o = new Float32Array(n >> 1);
  for (let j = 0; j < o.length; j++) {
    let acc = 0;
    for (let i = 0; i < taps; i++) acc += h[i] * d[(((2 * j + i - mid) % n) + n) % n];
    o[j] = acc / s;
  }
  return o;
}
