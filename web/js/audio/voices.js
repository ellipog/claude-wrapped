// The instruments. Each one is a small node graph built on an OfflineAudioContext and rendered
// once into samples (see bank.js). Nothing here runs while the story plays.
//
// Two families, as on screen. Pixel: pulse waves read from wavetables, stepped at 60 Hz in duty
// and in 16 volume levels, and shift-register noise. Field: FM glass and a soft pad, smooth when
// made and then drawn on a grid (the crusher in dsp.js, clocked at a multiple of the note).
import { C4, BAYER8 } from './tuning.js';
import { whiteTable, lfsrTable } from './dsp.js';

const FRAME = 1 / 60;
const perCtx = new WeakMap();
function once(ctx, key, make) {
  let m = perCtx.get(ctx);
  if (!m) perCtx.set(ctx, (m = new Map()));
  if (!m.has(key)) m.set(key, make());
  return m.get(key);
}

// A pulse wave of the given duty, one unit from low to high whatever the duty, as a sound chip
// puts it out. The sigma factors take the ringing off the edges.
export function pulseWave(ctx, duty) {
  return once(ctx, 'pulse' + duty, () => {
    const n = 320, re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      const x = (Math.PI * k) / (n + 1);
      re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) * (Math.sin(x) / x);
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  });
}

// A triangle drawn in 16 levels, 32 steps a cycle.
export function stairWave(ctx) {
  return once(ctx, 'stair', () => {
    const N = 1024, n = 96, re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    const at = (i) => { const s = Math.floor((i / N) * 32); return ((s < 16 ? 15 - s : s - 16) - 7.5) / 7.5; };
    for (let k = 1; k <= n; k++) {
      let a = 0, b = 0;
      for (let i = 0; i < N; i++) { const v = at(i), p = (2 * Math.PI * k * i) / N; a += v * Math.cos(p); b += v * Math.sin(p); }
      re[k] = (2 * a) / N; im[k] = (2 * b) / N;
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  });
}

const tables = new Map();
function noiseBuffer(ctx, kind) {
  return once(ctx, 'noise' + kind, () => {
    const sr = ctx.sampleRate, id = kind + sr;
    if (!tables.has(id)) {
      const n = Math.floor(sr * 2), hold = Math.max(1, Math.round(sr / 24000));
      let seed = 0x9e3779b9;
      const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
      tables.set(id, kind === 'white' ? whiteTable(n, 1, rnd) : lfsrTable(n, kind === 'metal' ? hold : hold * 2, kind === 'metal'));
    }
    const d = tables.get(id), b = ctx.createBuffer(1, d.length, sr);
    b.getChannelData(0).set(d);
    return b;
  });
}

function noise(ctx, kind, t0, dur, rnd) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx, kind);
  s.loop = true;
  s.start(t0, rnd() * 1.6);
  s.stop(t0 + dur);
  return s;
}

// Half a millisecond of raised cosine: a strike with no pitch and no randomness of its own.
function bump(ctx, t0) {
  const s = ctx.createBufferSource();
  s.buffer = once(ctx, 'bump', () => {
    const n = Math.round(ctx.sampleRate * 0.0005), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n);
    return b;
  });
  s.start(t0);
  return s;
}

const gain = (ctx, v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
function filter(ctx, type, freq, q = 0.707) {
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  return f;
}
// Up in `attack` seconds, then falling towards zero with time constant `tau`.
function pluck(param, t0, peak, attack, tau) {
  param.setValueAtTime(0, t0);
  param.linearRampToValueAtTime(peak, t0 + attack);
  param.setTargetAtTime(0, t0 + attack, tau);
}
// A volume envelope in 16 levels that only moves on the 60 Hz frame, like a sound chip's.
function chipEnv(param, t0, frames, level) {
  let prev = 0;
  param.setValueAtTime(0, t0);
  for (let n = 0; n <= frames; n++) {
    const v = n === frames ? 0 : Math.round(15 * level(n)) / 15;
    if (v === prev) continue;
    const t = t0 + n * FRAME;
    param.setValueAtTime(prev, t);
    param.linearRampToValueAtTime(v, t + 0.0009);
    prev = v;
  }
}
function osc(ctx, wave, freq, t0, t1) {
  const o = ctx.createOscillator();
  if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave);
  o.frequency.value = freq;
  o.start(t0); o.stop(t1);
  return o;
}
// One FM pair: a sine carrier whose frequency a sine modulator moves. `index` falls from index0
// to `floor` with time constant `itau`, so the note starts bright and settles to a pure tone.
function fmPair(ctx, dest, t0, t1, fc, ratio, index0, itau, floor, level) {
  const car = osc(ctx, 'sine', fc, t0, t1), mod = osc(ctx, 'sine', fc * ratio, t0, t1), dev = gain(ctx, 0);
  dev.gain.setValueAtTime(index0 * fc * ratio, t0);
  dev.gain.setTargetAtTime(floor * fc * ratio, t0, itau);
  mod.connect(dev); dev.connect(car.frequency);
  const g = gain(ctx, level);
  car.connect(g); g.connect(dest);
}

// The crusher's clock for a note: the note's own frequency times a power of two, so each cycle is
// drawn on a whole number of steps and what the steps add lands on the note's own harmonics.
const clockFor = (f, floor) => f * 2 ** Math.ceil(Math.log2(floor / f));

const DUTY = [[0.125, 0.125, 0.25, 0.5], [0.25, 0.125, 0.25, 0.5], [0.125, 0.25, 0.25, 0.25, 0.5]];
const CENTS = [0, 2.5, -2];

export const INSTRUMENTS = {
  // The pixel pluck: a pulse wave whose duty steps from thin to hollow over its first frames,
  // with a one-frame grace note an octave up and a 16-level decay.
  pix: {
    bases: [192, 256, 384, 512, 768, 1024, 1536, 2048], variants: 3, level: -22,
    len: (f) => 0.2 + 0.26 * (C4 / f) ** 0.22,
    build(ctx, out, t0, { f, v }) {
      const fr = f * 2 ** (CENTS[v] / 1200), seq = DUTY[v], tau = 5.6 * (C4 / f) ** 0.22 * (1 + 0.07 * (v - 1));
      const frames = Math.ceil(tau * 3.7), t1 = t0 + frames * FRAME + 0.004;
      const amp = gain(ctx, 0), lp = filter(ctx, 'lowpass', Math.min(10500, 2400 + f * 7), 0.5);
      chipEnv(amp.gain, t0, frames, (n) => Math.exp(-n / tau));
      for (const d of new Set(seq)) {
        const o = osc(ctx, pulseWave(ctx, d), fr * 2, t0, t1), g = gain(ctx, 0);
        o.frequency.setValueAtTime(fr, t0 + FRAME);
        for (let n = 0; n < frames; n++) g.gain.setValueAtTime(seq[Math.min(n, seq.length - 1)] === d ? 1 : 0, t0 + n * FRAME);
        o.connect(g); g.connect(amp);
      }
      if (f < 700) {
        const body = osc(ctx, stairWave(ctx), fr, t0, t1), g = gain(ctx, 0.24);
        body.connect(g); g.connect(amp);
      }
      amp.connect(lp); lp.connect(out);
    },
  },

  // Glass: two FM pairs and a detuned third, struck by a few milliseconds of noise.
  glass: {
    bases: [96, 128, 192, 256, 384, 512, 768, 1024, 1536, 2048], variants: 2, level: -22,
    len: (f) => Math.min(3, 0.4 * (C4 / f) ** 0.38 * 6.2),
    crush: (f) => ({ rate: clockFor(f, 11000), bits: 8, smooth: 9000 }),
    build(ctx, out, t0, { f, v, rnd }) {
      const tau = 0.4 * (C4 / f) ** 0.38 * (v ? 1.12 : 1), t1 = t0 + this.len(f);
      const amp = gain(ctx, 0), i0 = Math.min(3.2, 2 * (512 / f) ** 0.45) * (v ? 0.86 : 1);
      pluck(amp.gain, t0, 1, 0.0018, tau);
      fmPair(ctx, amp, t0, t1, f, 4, i0, 0.032, 0.09, 1);
      fmPair(ctx, amp, t0, t1, f * 2, 1, 1.1, 0.085, 0, 0.15);
      fmPair(ctx, amp, t0, t1, f + 0.45 + 0.3 * v, 4, i0 * 0.7, 0.03, 0.09, 0.24);
      const mallet = noise(ctx, 'white', t0, 0.03, rnd), bp = filter(ctx, 'bandpass', Math.max(1800, Math.min(6000, f * 4)), 1.2), mg = gain(ctx, 0);
      pluck(mg.gain, t0, 0.3, 0.0005, 0.004);
      mallet.connect(bp); bp.connect(mg); mg.connect(out);
      amp.connect(out);
    },
  },

  // The counting grain: a struck resonance at the note with a thin pulse blip on top.
  tick: {
    bases: [256, 384, 512, 768, 1024, 1536], variants: 3, level: -30,
    len: () => 0.075,
    build(ctx, out, t0, { f, v, rnd }) {
      const t1 = t0 + 0.07, hp = filter(ctx, 'highpass', 120), lp = filter(ctx, 'lowpass', 7200, 0.5);
      // The ring is struck by one clean bump, so it sounds the note exactly; the noise is only the click.
      const ring = filter(ctx, 'bandpass', f, (16 + 3 * v) * (f / 512) ** 0.5), rg = gain(ctx, (14 * 512) / f);
      bump(ctx, t0).connect(ring); ring.connect(rg); rg.connect(hp);
      const strike = noise(ctx, 'white', t0, 0.02, rnd), sg = gain(ctx, 0), click = filter(ctx, 'bandpass', 3400 + 500 * v, 1.4), cg = gain(ctx, 0.2);
      pluck(sg.gain, t0, 1, 0.0009, 0.0018 + 0.0004 * v);
      strike.connect(sg); sg.connect(click); click.connect(cg); cg.connect(hp);
      const amp = gain(ctx, 0);
      pluck(amp.gain, t0, 0.36, 0.0012, 0.008 + 0.0015 * v);
      for (const [d, a, b] of [[0.125, 0, FRAME], [0.25, FRAME, 1]]) {
        const o = osc(ctx, pulseWave(ctx, d), f, t0, t1), g = gain(ctx, 0);
        g.gain.setValueAtTime(1, t0 + a); g.gain.setValueAtTime(0, t0 + b);
        o.connect(g); g.connect(amp);
      }
      amp.connect(hp); hp.connect(lp); lp.connect(out);
    },
  },

  // A dry knock: noise through two tuned resonances and a short low thud.
  clack: {
    bases: [C4], variants: 3, level: -24,
    len: () => 0.14,
    build(ctx, out, t0, { v, rnd }) {
      const src = noise(ctx, 'white', t0, 0.03, rnd), sg = gain(ctx, 0);
      pluck(sg.gain, t0, 1, 0.0003, 0.0022);
      src.connect(sg);
      for (const [fr, q, lvl] of [[1024 * (1 + 0.03 * (v - 1)), 9, 1], [2560 * (1 - 0.02 * (v - 1)), 7, 0.55], [640, 5, 0.5]]) {
        const bp = filter(ctx, 'bandpass', fr, q), g = gain(ctx, lvl * 4);
        sg.connect(bp); bp.connect(g); g.connect(out);
      }
      const thud = osc(ctx, 'sine', 256, t0, t0 + 0.09), tg = gain(ctx, 0);
      thud.frequency.setValueAtTime(256, t0); thud.frequency.exponentialRampToValueAtTime(128, t0 + 0.04);
      pluck(tg.gain, t0, 0.5, 0.0008, 0.016);
      thud.connect(tg); tg.connect(out);
    },
  },

  // The thump: a sine that drops onto the note, pushed into a soft clip so small speakers get
  // its harmonics. Made at C2 and played at the scene's root.
  sub: {
    bases: [64], variants: 2, level: -19,
    len: () => 0.62,
    build(ctx, out, t0, { f, v }) {
      const t1 = t0 + 0.6, o = osc(ctx, 'sine', f, t0, t1), amp = gain(ctx, 0), sh = ctx.createWaveShaper(), lp = filter(ctx, 'lowpass', 1100, 0.5);
      o.frequency.setValueAtTime(f * 3.4, t0);
      o.frequency.exponentialRampToValueAtTime(f * 1.03, t0 + 0.05 + 0.008 * v);
      o.frequency.exponentialRampToValueAtTime(f, t0 + 0.2);
      pluck(amp.gain, t0, 1.6, 0.0014, 0.105 + 0.02 * v);
      const curve = new Float32Array(1025);
      for (let i = 0; i < 1025; i++) curve[i] = Math.tanh(((i - 512) / 512) * 2.2);
      sh.curve = curve;
      const knock = osc(ctx, 'triangle', f * 2, t0, t0 + 0.2), kg = gain(ctx, 0);
      knock.frequency.setValueAtTime(f * 5, t0); knock.frequency.exponentialRampToValueAtTime(f * 2, t0 + 0.03);
      pluck(kg.gain, t0, 0.5, 0.001, 0.03);
      o.connect(amp); amp.connect(sh); sh.connect(lp); knock.connect(kg); kg.connect(lp); lp.connect(out);
    },
  },

  // Dust for a slam: shift-register noise under a falling low-pass.
  impact: {
    bases: [C4], variants: 3, level: -24,
    len: () => 0.3,
    build(ctx, out, t0, { v, rnd }) {
      const src = noise(ctx, 'lfsr', t0, 0.3, rnd), lp = filter(ctx, 'lowpass', 6000, 0.8), hp = filter(ctx, 'highpass', 140), g = gain(ctx, 0);
      lp.frequency.setValueAtTime(6500 - 600 * v, t0); lp.frequency.exponentialRampToValueAtTime(380, t0 + 0.14);
      pluck(g.gain, t0, 1, 0.0006, 0.04 + 0.006 * v);
      src.connect(lp); lp.connect(hp); hp.connect(g); g.connect(out);
    },
  },

  // A wash for the biggest hits: the same noise, bright and long.
  air: {
    bases: [C4], variants: 2, level: -26,
    len: () => 1.5,
    build(ctx, out, t0, { v, rnd }) {
      const src = noise(ctx, 'lfsr', t0, 1.5, rnd), hp = filter(ctx, 'highpass', 3200 + 500 * v, 0.6), lp = filter(ctx, 'lowpass', 11000, 0.5), g = gain(ctx, 0);
      lp.frequency.setValueAtTime(11000, t0); lp.frequency.exponentialRampToValueAtTime(3600, t0 + 1.2);
      pluck(g.gain, t0, 1, 0.004, 0.3 + 0.05 * v);
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out);
    },
  },

  // The pad that marks a new scene: two stair triangles a fraction of a hertz apart and an octave
  // above them, swelled in and then cut to 32 levels.
  pad: {
    bases: [96, 128, 192, 256], variants: 1, level: -24,
    len: () => 2.4,
    crush: (f) => ({ rate: clockFor(f, 7000), bits: 7, smooth: 5200 }),
    build(ctx, out, t0, { f }) {
      const t1 = t0 + 2.4, amp = gain(ctx, 0), lp = filter(ctx, 'lowpass', 2100 * (f / 128) ** 0.5, 0.6);
      amp.gain.setValueAtTime(0, t0);
      amp.gain.setTargetAtTime(1, t0, 0.028);
      amp.gain.setTargetAtTime(0, t0 + 0.11, 0.42);
      for (const [fr, lvl, wave] of [[f - 0.35, 0.5, stairWave(ctx)], [f + 0.35, 0.5, stairWave(ctx)], [f * 2 + 0.25, 0.3, 'sine'], [f * 3, 0.13, 'sine'], [f * 4 - 0.3, 0.06, 'sine']]) {
        const o = osc(ctx, wave, fr, t0, t1), g = gain(ctx, lvl);
        o.connect(g); g.connect(amp);
      }
      amp.connect(lp); lp.connect(out);
    },
  },

  // The wrong answer: a hollow square with its octave below, dulled.
  dull: {
    bases: [384, 512], variants: 1, level: -23,
    len: () => 0.3,
    build(ctx, out, t0, { f }) {
      const frames = 15, t1 = t0 + frames * FRAME + 0.004, amp = gain(ctx, 0), lp = filter(ctx, 'lowpass', 1500, 0.9);
      chipEnv(amp.gain, t0, frames, (n) => (n < 3 ? 1 : Math.exp(-(n - 3) / 3.4)));
      const a = osc(ctx, pulseWave(ctx, 0.5), f, t0, t1), b = osc(ctx, stairWave(ctx), f / 2, t0, t1), bg = gain(ctx, 0.5);
      a.connect(amp); b.connect(bg); bg.connect(amp);
      amp.connect(lp); lp.connect(out);
    },
  },
};

// The wipe between cards is 16 frames: eight that cover the card and eight that uncover the next.
// Its sound is shift-register noise gated the same way. Each frame is cut into eight cells, and a
// frame that covers k eighths of the screen lets the noise through in the first k cells of the
// Bayer order. The band the noise sits in moves a step with every frame.
function wipe({ cover, reveal, from, to, q = 2.2, tone = 0 }) {
  const frames = 16, len = cover + reveal;
  return {
    bases: [C4], variants: 2, len: () => len + 0.03,
    build(ctx, out, t0, { v, rnd }) {
      const sr = ctx.sampleRate, n = Math.ceil(len * sr), gate = ctx.createBuffer(1, n, sr), d = gate.getChannelData(0);
      const edge = Math.max(2, Math.round(0.00028 * sr));
      const bp = filter(ctx, 'bandpass', from, q), g = gain(ctx, 0);
      let t = 0;
      for (let s = 0; s < frames; s++) {
        const dur = (s < 8 ? cover : reveal) / 8, k = s < 8 ? s + 1 : 16 - s, cell = dur / 8;
        const x = s / (frames - 1), lvl = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, (s + 1) / 9) * 0.5) * (s < 8 ? 1 : 1 - (s - 8) / 14);
        bp.frequency.setValueAtTime(from * (to / from) ** x * (1 + 0.04 * (v ? 1 : -1)), t0 + t);
        for (let c = 0; c < 8; c++) {
          if (BAYER8[c] >= k) continue;
          const a = Math.round((t + c * cell) * sr), b = Math.min(n, Math.round((t + (c + 1) * cell) * sr));
          for (let i = a; i < b; i++) d[i] = Math.max(d[i], lvl * Math.min(1, (i - a + 1) / edge, (b - i) / edge));
        }
        t += dur;
      }
      const gs = ctx.createBufferSource();
      gs.buffer = gate; gs.connect(g.gain); gs.start(t0);
      // A second, sharper band an octave up, moving with the first, gives each frame a pitch.
      const src = noise(ctx, 'lfsr', t0, len, rnd), hp = filter(ctx, 'highpass', 300), ring = filter(ctx, 'bandpass', from * 2, 7), rg = gain(ctx, 1.6);
      for (let s = 0; s < frames; s++) ring.frequency.setValueAtTime(2 * from * (to / from) ** (s / (frames - 1)), t0 + (s < 8 ? (s * cover) / 8 : cover + ((s - 8) * reveal) / 8));
      src.connect(bp); bp.connect(hp); hp.connect(g);
      src.connect(ring); ring.connect(rg); rg.connect(g);
      if (tone) {
        const m = noise(ctx, 'metal', t0, len, rnd), mb = filter(ctx, 'bandpass', (from * to) ** 0.5 * 1.5, 0.7), mg = gain(ctx, tone);
        m.connect(mb); mb.connect(mg); mg.connect(g);
      }
      g.connect(out);
    },
  };
}

// Forward climbs, back falls, and the flip inside a card is the short bright one.
INSTRUMENTS.wipeUp = { ...wipe({ cover: 0.18, reveal: 0.24, from: 620, to: 5600 }), level: -29 };
INSTRUMENTS.wipeDown = { ...wipe({ cover: 0.18, reveal: 0.24, from: 5200, to: 560 }), level: -29 };
INSTRUMENTS.wipeFlip = { ...wipe({ cover: 0.14, reveal: 0.22, from: 900, to: 6400, q: 1.8, tone: 0.5 }), level: -27 };

export const WIPE = { next: [0.18, 0.24], flip: [0.14, 0.22] };
