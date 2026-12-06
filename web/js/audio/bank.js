// The sample bank. It renders each instrument once on an OfflineAudioContext, which needs no user
// gesture and runs off the main thread, then crushes, trims and levels the notes here. After that
// the story only plays buffers. Every bake gives the same samples, at 48 kHz on every device.
import { INSTRUMENTS } from './voices.js';
import { buildBed, BED_SECONDS, BED_RATE } from './beds.js';
import { RAMPS } from './tuning.js';
import { rng, hash, velvet, crush, fade, lastAbove, measure, halve, dB } from './dsp.js';

export const RATE = 48000;
const GAP = 0.03;

const Offline = () => globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
export const canBake = () => !!Offline();

function render(ctx) {
  // Old WebKit only has the callback form.
  return new Promise((done, fail) => {
    ctx.oncomplete = (e) => done(e.renderedBuffer);
    const p = ctx.startRendering();
    if (p && p.then) p.then(done, fail);
  });
}

function toBuffer(chans, sr) {
  const AB = globalThis.AudioBuffer;
  let b;
  try { b = new AB({ length: chans[0].length, numberOfChannels: chans.length, sampleRate: sr }); } catch { b = new (Offline())(chans.length, chans[0].length, sr).createBuffer(chans.length, chans[0].length, sr); }
  chans.forEach((d, i) => b.getChannelData(i).set(d));
  return b;
}

// Takes the DC off with a 20 Hz high-pass, so nothing thumps when a note is cut.
function unbias(d, sr) {
  const a = Math.exp((-2 * Math.PI * 20) / sr);
  let x1 = 0, y = 0;
  for (let i = 0; i < d.length; i++) { const x = d[i]; y = a * (y + x - x1); x1 = x; d[i] = y; }
}

function level(chans, sr, target, ceiling = -1.5) {
  const m = measure(chans, sr);
  let g = dB(target - m.lmax);
  const peak = dB(m.peak) * g;
  if (peak > dB(ceiling)) g *= dB(ceiling) / peak;
  for (const d of chans) for (let i = 0; i < d.length; i++) d[i] *= g;
}

// The two rooms, as velvet-noise impulse responses. The small one is on most sounds; the hall is
// kept for the big moments.
const ROOMS = {
  room: { seconds: 0.62, t60: 0.5, density: 2600, lpFrom: 9000, lpTo: 2200, pre: 0.004, early: [[7, 0.5], [13, 0.4], [21, 0.3], [34, 0.2]], seed: 3 },
  hall: { seconds: 2.7, t60: 2.3, density: 1900, lpFrom: 8000, lpTo: 1300, pre: 0.018, early: [[23, 0.35], [41, 0.3], [67, 0.22]], seed: 11 },
};

export class Bank {
  constructor() {
    this.notes = new Map(); // instrument -> [{ base, v, buffer }]
    this.beds = new Map(); // ramp -> buffer
    this.rooms = {};
    this.pending = new Map();
    this.turn = new Map();
    this.ms = 0;
  }

  room(name) {
    if (!this.rooms[name]) this.rooms[name] = toBuffer(velvet(RATE, ROOMS[name]), RATE);
    return this.rooms[name];
  }

  has(name) { return this.notes.has(name); }

  // Bakes one instrument: all its notes laid end to end on one context, then cut apart.
  instrument(name) {
    if (this.notes.has(name)) return Promise.resolve();
    if (!this.pending.has(name)) this.pending.set(name, this.bake(name).finally(() => this.pending.delete(name)));
    return this.pending.get(name);
  }

  async bake(name) {
    const t = performance.now(), spec = INSTRUMENTS[name], slots = [];
    let at = 0.01;
    for (const base of spec.bases) for (let v = 0; v < spec.variants; v++) { const len = spec.len(base, v); slots.push({ base, v, at, len }); at += len + GAP; }
    const ctx = new (Offline())(1, Math.ceil(at * RATE), RATE);
    for (const s of slots) spec.build(ctx, ctx.destination, s.at, { f: s.base, v: s.v, rnd: rng(hash(`${name}/${s.base}/${s.v}`)) });
    const all = (await render(ctx)).getChannelData(0), out = [];
    for (const s of slots) {
      const a = Math.round(s.at * RATE), d = all.slice(a, a + Math.ceil((s.len + GAP * 0.5) * RATE));
      unbias(d, RATE);
      if (spec.crush) {
        // Crush at full scale, so the grid is the same size on every note.
        let peak = 0;
        for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
        const k = 0.9 / (peak || 1), c = spec.crush(s.base);
        for (let i = 0; i < d.length; i++) d[i] *= k;
        crush(d, RATE, c.rate, c.bits, c.smooth);
      }
      const cut = d.subarray(0, Math.min(d.length, lastAbove([d], 2e-4) + Math.round(0.004 * RATE)));
      fade(cut, 0, Math.min(cut.length >> 1, Math.round(0.006 * RATE)));
      level([cut], RATE, spec.level);
      out.push({ base: s.base, v: s.v, buffer: toBuffer([cut], RATE) });
    }
    this.notes.set(name, out);
    this.ms += performance.now() - t;
  }

  // The sample of `name` nearest in pitch to `hz` and how fast to play it. Variants take turns,
  // and never the same one twice running.
  note(name, hz, rnd) {
    const list = this.notes.get(name);
    if (!list) return null;
    let base = list[0].base, best = Infinity;
    for (const s of list) { const d = Math.abs(Math.log(hz / s.base)); if (d < best) { best = d; base = s.base; } }
    const same = list.filter((s) => s.base === base), id = name + base, was = this.turn.get(id) ?? -1;
    let v = Math.floor(rnd() * same.length);
    if (same.length > 1 && v === was) v = (v + 1 + Math.floor(rnd() * (same.length - 1))) % same.length;
    this.turn.set(id, v);
    return { buffer: same[v].buffer, rate: hz / base };
  }

  bed(ramp) {
    if (this.beds.has(ramp)) return Promise.resolve(this.beds.get(ramp));
    const id = 'bed:' + ramp;
    if (!this.pending.has(id)) this.pending.set(id, this.bakeBed(ramp).finally(() => this.pending.delete(id)));
    return this.pending.get(id);
  }

  async bakeBed(ramp) {
    const t = performance.now();
    let sr = BED_RATE, ctx;
    // Some browsers won't render below 44.1 kHz: render at 48 and halve it.
    try { ctx = new (Offline())(2, 2 * BED_SECONDS * sr, sr); } catch { sr = RATE; ctx = new (Offline())(2, 2 * BED_SECONDS * sr, sr); }
    buildBed(ctx, ramp);
    const buf = await render(ctx), n = BED_SECONDS * sr;
    let chans = [0, 1].map((ch) => buf.getChannelData(ch).slice(n, 2 * n));
    if (sr !== BED_RATE) chans = chans.map(halve);
    level(chans, BED_RATE, -30, -6);
    const b = toBuffer(chans, BED_RATE);
    this.beds.set(ramp, b);
    this.ms += performance.now() - t;
    return b;
  }

  // Everything, most needed first. `first` is the ramp on screen.
  async all(first, onStep) {
    this.room('room'); this.room('hall');
    const order = ['tick', 'wipeUp', 'wipeDown', 'pix', 'clack', 'sub', 'impact', 'glass', 'pad', 'wipeFlip', 'dull', 'air'];
    for (const name of order) {
      await this.instrument(name);
      onStep?.(name);
      await new Promise((r) => setTimeout(r, 0));
    }
    for (const ramp of [first, ...RAMPS.filter((r) => r !== first)]) {
      if (!ramp) continue;
      await this.bed(ramp);
      onStep?.('bed:' + ramp);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}
