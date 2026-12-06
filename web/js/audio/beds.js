// One quiet loop per colour ramp, in that ramp's key. Every frequency and every slow swell in a
// loop is a whole number of cycles long, so the end meets the start exactly. The loop is rendered
// twice over and the second pass is kept, by which time the filters and the room have settled.
import { KEYS } from './tuning.js';
import { rng, velvet } from './dsp.js';

export const BED_SECONDS = 8;
export const BED_RATE = 24000;

const L = BED_SECONDS;
const snap = (f) => Math.round(f * L) / L;

// parts: [ratio to the root, level, swells per loop (negative starts on the way down)].
// grains: [ratio, level], a few soft notes per loop. air: [band centre in Hz, level].
const RECIPES = {
  // Oil on water: an open C where the second and the third trade places.
  slick: { parts: [[0.5, 0.55, 0], [0.75, 0.5, 0], [1, 0.7, 1], [1.125, 0.34, 1], [1.25, 0.3, -1], [1.5, 0.42, 2], [2, 0.2, 3]], grains: [[4.5, 0.5], [3, 0.4], [5, 0.3]], air: [2400, 0.05], warm: 2600 },
  // Curtains of light: fifths stacked high, each with its own slow swell.
  aurora: { parts: [[0.5, 0.5, 0], [0.75, 0.5, 0], [1, 0.7, 1], [1.5, 0.5, 2], [2.25, 0.3, 3], [2.5, 0.2, -2], [4, 0.1, 3]], grains: [[6, 0.4], [4.5, 0.35], [5, 0.3], [8, 0.2]], air: [5200, 0.07], warm: 3400 },
  // Warm and close: the major third sits in the middle.
  bloom: { parts: [[0.5, 0.5, 0], [0.75, 0.55, 0], [1, 0.7, 1], [1.25, 0.45, 1], [1.5, 0.36, -2], [1.875, 0.14, 2]], grains: [[2.5, 0.45], [3, 0.4], [3.75, 0.3]], air: [1800, 0.045], warm: 2200 },
  // Cold and thin: a minor seventh with nothing in the middle, and high glass.
  ice: { parts: [[0.5, 0.5, 0], [0.75, 0.4, 0], [1, 0.6, 1], [1.2, 0.36, 2], [1.8, 0.3, -1], [3, 0.16, 3]], grains: [[6, 0.5], [7.2, 0.4], [8, 0.34], [9, 0.26], [4.8, 0.3]], air: [6800, 0.06], warm: 4200 },
  // Coals: low, with a slow breath and a few crackles.
  ember: { parts: [[0.25, 0.3, 0], [0.5, 0.7, 0], [0.75, 0.55, 1], [0.9, 0.3, -1], [1.2, 0.34, 2], [1.5, 0.3, 2]], grains: [[2.4, 0.34], [3, 0.3]], air: [900, 0.1], crackle: 9, warm: 1900 },
};

// Where the grains fall: a 16-cell loop filled in Bayer order, so few grains sit far apart.
const CELLS = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];

// Builds the graph for one ramp on `ctx`, which must be stereo and 2 x BED_SECONDS long.
export function buildBed(ctx, ramp) {
  const R = KEYS[ramp].root, rec = RECIPES[ramp], sr = ctx.sampleRate;
  const rnd = rng(ramp.charCodeAt(0) * 131 + ramp.charCodeAt(1) * 17 + ramp.length);
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const sine = (f) => { const o = ctx.createOscillator(); o.frequency.value = f; o.start(0); o.stop(2 * L); return o; };
  const out = G(1);
  out.connect(ctx.destination);

  // The pad. Each partial is a centre tone with a copy a little sharp on the left and a little
  // flat on the right: the pair drifts round the head every few seconds and never cancels in mono.
  const merge = ctx.createChannelMerger(2), warm = ctx.createBiquadFilter();
  warm.type = 'lowpass'; warm.frequency.value = rec.warm; warm.Q.value = 0.5;
  merge.connect(warm); warm.connect(out);
  rec.parts.forEach(([ratio, level, swells], i) => {
    const f = snap(R * ratio), det = (1 + (i % 3)) / L;
    const sides = [G(level), G(level)];
    if (swells) {
      const lfo = sine(Math.abs(swells) / L), depth = G(Math.sign(swells) * 0.4 * level);
      lfo.connect(depth);
      for (const s of sides) { s.gain.value = level * 0.6; depth.connect(s.gain); }
    }
    const centre = G(0.6), sharp = G(0.4), flat = G(0.4);
    sine(f).connect(centre); sine(f + det).connect(sharp); sine(f - det).connect(flat);
    centre.connect(sides[0]); centre.connect(sides[1]); sharp.connect(sides[0]); flat.connect(sides[1]);
    sides[0].connect(merge, 0, 0); sides[1].connect(merge, 0, 1);
  });

  // The room for the grains and the air: a long velvet-noise tail.
  const room = ctx.createConvolver(), ir = velvet(sr, { seconds: 2.4, t60: 2.1, density: 1500, lpFrom: 6000, lpTo: 1200, seed: 5 });
  const irBuf = ctx.createBuffer(2, ir[0].length, sr), wet = G(0.9);
  irBuf.getChannelData(0).set(ir[0]); irBuf.getChannelData(1).set(ir[1]);
  room.normalize = false; room.buffer = irBuf;
  room.connect(wet); wet.connect(out);

  // Grains: one soft FM note each, at the same place in both passes.
  const sideBus = [G(1), G(1)], split = ctx.createChannelMerger(2);
  sideBus[0].connect(split, 0, 0); sideBus[1].connect(split, 0, 1); split.connect(out);
  rec.grains.forEach(([ratio, level], i) => {
    const f = snap(R * ratio), at = (CELLS[(i * 3 + 1) % 16] / 16) * L + rnd() * 0.18;
    for (const t0 of [at, at + L]) {
      const end = Math.min(2 * L, t0 + 3.4);
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), dev = G(0), amp = G(0), send = G(0.8);
      car.frequency.value = f; mod.frequency.value = f * 4;
      dev.gain.setValueAtTime(1.4 * f * 4, t0); dev.gain.setTargetAtTime(0.05 * f * 4, t0, 0.05);
      amp.gain.setValueAtTime(0, t0); amp.gain.linearRampToValueAtTime(level * 0.42, t0 + 0.012); amp.gain.setTargetAtTime(0, t0 + 0.012, 0.5);
      mod.connect(dev); dev.connect(car.frequency); car.connect(amp);
      amp.connect(sideBus[i % 2]); amp.connect(send); send.connect(room);
      car.start(t0); mod.start(t0); car.stop(end); mod.stop(end);
    }
  });

  // Air: noise that repeats every loop, held in one band and breathing once per loop.
  const n = L * sr, nb = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) { const d = nb.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1; }
  const ns = ctx.createBufferSource(), band = ctx.createBiquadFilter(), ng = G(rec.air[1] * 1.1), breath = sine(1 / L), bd = G(rec.air[1] * 0.55), toRoom = G(0.35);
  ns.buffer = nb; ns.loop = true;
  band.type = 'bandpass'; band.frequency.value = rec.air[0]; band.Q.value = 0.9;
  breath.connect(bd); bd.connect(ng.gain);
  ns.connect(band); band.connect(ng); ng.connect(out); ng.connect(toRoom); toRoom.connect(room);
  ns.start(0);

  // Crackle: a few single ticks per loop, rung through a narrow band.
  if (rec.crackle) {
    const cb = ctx.createBuffer(2, n, sr);
    for (let k = 0; k < rec.crackle; k++) {
      const d = cb.getChannelData(k % 2), at = Math.floor(rnd() * (n - 64)), size = 0.4 + 0.6 * rnd();
      for (let j = 0; j < 10; j++) d[at + j] = (rnd() * 2 - 1) * size * (1 - j / 10);
    }
    const cs = ctx.createBufferSource(), cf = ctx.createBiquadFilter(), cg = G(0.22);
    cs.buffer = cb; cs.loop = true;
    cf.type = 'bandpass'; cf.frequency.value = 3100; cf.Q.value = 2.2;
    cs.connect(cf); cf.connect(cg); cg.connect(out); cg.connect(toRoom);
    cs.start(0);
  }
}
