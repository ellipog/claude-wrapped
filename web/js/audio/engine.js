// The player. It turns events into buffer voices on a small bus graph: dry, two reverb sends, the
// scene bed with its duck, then a compressor and a soft clip. It takes its context and the time of
// every event from outside, so the same code plays live and renders offline.
import { keyOf, deg, rateOf } from './tuning.js';
import { rng, dB } from './dsp.js';
import { SCORES, CUES, resolve } from './scores.js';

const MAX_VOICES = 40;
const BED_LEVEL = dB(-6.5);

// Linear up to -5 dB, then bending over so nothing can leave the context above -1 dB.
function softClip() {
  const n = 2049, c = new Float32Array(n), knee = 0.56, top = 0.89;
  for (let i = 0; i < n; i++) {
    const x = (i - 1024) / 1024, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee)));
  }
  return c;
}

export class Engine {
  constructor(ctx, bank, { seed = 1, reduced = false, bed = true } = {}) {
    Object.assign(this, { ctx, bank, reduced, bedOn: bed });
    this.rnd = rng(seed);
    this.key = keyOf('slick'); this.ramp = ''; this.card = '';
    this.voices = new Set(); this.stash = null;
    this.counts = {}; this.lastAt = {}; this.rising = -1;
    this.graph();
  }

  graph() {
    const c = this.ctx, G = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.out = G(1);
    const clip = c.createWaveShaper(), comp = c.createDynamicsCompressor(), makeup = G(dB(-2.2));
    clip.curve = softClip();
    comp.threshold.value = -15; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.14;
    this.sum = G(1);
    this.sum.connect(comp); comp.connect(makeup); makeup.connect(clip); clip.connect(this.out); this.out.connect(c.destination);
    this.dry = { card: G(1), ui: G(1) };
    this.dry.card.connect(this.sum); this.dry.ui.connect(this.sum);
    this.sends = {};
    for (const [name, lvl] of [['room', 1], ['hall', 1]]) {
      const input = G(1), conv = c.createConvolver(), ret = G(lvl);
      conv.normalize = false; conv.buffer = this.bank.room(name);
      input.connect(conv); conv.connect(ret); ret.connect(this.sum);
      this.sends[name] = input;
    }
    // The bed: its fader, the low-pass that closes while the story is paused, the duck under hits.
    this.bedLP = c.createBiquadFilter(); this.bedLP.type = 'lowpass'; this.bedLP.frequency.value = 16000; this.bedLP.Q.value = 0.5;
    this.bedDuck = G(1); this.bedOut = G(BED_LEVEL * (this.reduced ? 0.5 : 1));
    this.bedLP.connect(this.bedDuck); this.bedDuck.connect(this.bedOut); this.bedOut.connect(this.sum);
    this.bedVoice = null; this.bedRamp = '';
  }

  // One buffer, played once.
  voice(buffer, { t, rate = 1, gain = 1, pan = 0, room = 0, hall = 0, group = 'card', offset = 0, fadeIn = 0, bend = null }) {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), nodes = [g];
    src.buffer = buffer; src.playbackRate.value = rate;
    if (bend) { src.playbackRate.setValueAtTime(rate, t); src.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (bend[0] / 1200), t + bend[1]); }
    if (fadeIn) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn); } else g.gain.value = gain;
    let tail = g;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); tail = p; nodes.push(p); }
    tail.connect(this.dry[group]);
    for (const [name, amount] of [['room', room], ['hall', this.reduced ? 0 : hall]]) {
      if (amount <= 0) continue;
      const s = c.createGain(); s.gain.value = amount;
      tail.connect(s); s.connect(this.sends[name]); nodes.push(s);
    }
    src.connect(g);
    src.start(t, offset);
    const v = { src, g, nodes, buffer, t, rate, gain, pan, room, hall, group, offset, end: t + (buffer.duration - offset) / rate };
    this.voices.add(v);
    src.onended = () => { this.voices.delete(v); for (const n of nodes) n.disconnect(); };
    if (this.voices.size > MAX_VOICES) this.trim(t);
    return v;
  }

  // Fades a voice out and stops it. One that hasn't started yet just never starts.
  cut(v, t, time = 0.06) {
    this.voices.delete(v);
    try {
      if (v.t >= t) { v.src.stop(t); for (const n of v.nodes) n.disconnect(); return; }
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setValueAtTime(v.gain, t);
      v.g.gain.linearRampToValueAtTime(0, t + time);
      v.src.stop(t + time + 0.005);
    } catch { /* already stopped */ }
  }

  trim(t) {
    for (const v of this.voices) if (v.end < t) this.voices.delete(v);
    let over = this.voices.size - MAX_VOICES;
    for (const v of this.voices) { if (over-- <= 0) break; this.cut(v, t, 0.02); }
  }

  // What a score sees.
  scoreApi(spec, t) {
    const e = this, key = this.key;
    return {
      key, card: this.card, root: key.root, rate: rateOf(key), third: key.minor ? 1 : 2,
      deg: (i) => deg(key, i),
      rnd: this.rnd,
      count: (name) => { const n = e.counts[name] || 0; e.counts[name] = n + 1; return n; },
      peek: (name) => e.counts[name] || 0,
      note(inst, hz, o = {}) {
        const s = e.bank.note(inst, hz, e.rnd);
        if (!s) return;
        let at = t + (o.at || 0), vel = (o.vel || 0) + (spec.trim || 0);
        if (spec.human) { at += e.rnd() * 0.006; vel += (e.rnd() - 0.5) * 2; }
        if (e.reduced) vel -= 4;
        e.voice(s.buffer, { t: at, rate: s.rate, gain: dB(vel), pan: o.pan || 0, room: o.room ?? spec.room ?? 0, hall: o.hall ?? spec.hall ?? 0, group: spec.group || 'card', bend: o.bend });
      },
      duck: (at, depth, hold) => e.duck(t + at, depth, hold),
    };
  }

  // Plays the sound `name` at time t. Returns whether anything was scheduled.
  play(name, arg, t = this.ctx.currentTime) {
    let id = resolve(name, this.card, arg, this.counts);
    if (this.reduced && (id === 'next' || id === 'back')) id = 'cut';
    let spec = SCORES[id];
    if (!spec) return false;
    if (this.reduced) { if (spec.soft) { id = spec.soft; spec = SCORES[id]; } else if (!spec.calm) return false; }
    if (this.stash && (spec.group || 'card') === 'card') return false;
    if (id === 'tick') {
      // Once the run-up has started, the grains leave it alone.
      if (this.rising >= 0 && t - this.rising < 0.6) return false;
      if (t - (this.lastAt.tick ?? -1) < spec.every(arg || 0)) return false;
    } else if (t - (this.lastAt[id] ?? -1) < 0.03) return false;
    // A letter locking has the moment to itself.
    if (id === 'flicker' && t - (this.lastAt.letter ?? -1) < 0.08) return false;
    this.lastAt[id] = t;
    if (id === 'rise') this.rising = t;
    spec.play(this.scoreApi(spec, t), arg);
    return true;
  }

  // Dips the bed under a hit and lets it back up: a sidechain without the detector.
  duck(t, depth, hold) {
    const p = this.bedDuck.gain;
    p.setTargetAtTime(dB(-depth), t, 0.012);
    p.setTargetAtTime(1, t + hold, 0.22);
  }

  // A card has mounted. Whatever the last card was still playing fades, the key follows the new
  // ramp, and a new ramp gets its pad and its bed.
  scene(ramp, card, t = this.ctx.currentTime) {
    for (const v of this.voices) { if (v.end < t) this.voices.delete(v); else if (v.group === 'card') this.cut(v, t, 0.07); }
    if (this.stash) this.stash = []; // still paused, with nothing left to pick up
    this.counts = { swatch: this.counts.swatch || 0 }; this.rising = -1; this.lastAt.tick = -1;
    const newRamp = ramp !== this.ramp, newCard = newRamp || card !== this.card;
    this.enter(ramp, card);
    this.bedTo(ramp, t);
    if (!ramp) return;
    if (newRamp && !this.reduced) this.play('arrive', undefined, t);
    // A card that is only mounted again (the window was resized) doesn't play its cue twice.
    const cue = CUES[card];
    if (cue && newCard) this.play(cue[0], undefined, t + cue[1]);
  }

  // Takes up a scene without marking it: no pad, no cue, no bed.
  enter(ramp, card) { this.ramp = ramp; this.card = card; this.key = keyOf(ramp); }

  bedTo(ramp, t) {
    if (!this.bedOn || ramp === this.bedRamp) return;
    this.bedRamp = ramp;
    if (this.bedVoice) {
      const b = this.bedVoice;
      b.g.gain.setTargetAtTime(0, t, 0.3);
      try { b.src.stop(t + 2.2); } catch { /* already stopped */ }
      this.bedVoice = null;
    }
    if (!ramp) return;
    const start = (buffer, at) => {
      if (this.bedRamp !== ramp || this.closed) return;
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
      src.buffer = buffer; src.loop = true;
      g.gain.setValueAtTime(0, at); g.gain.setTargetAtTime(1, at + 0.12, 0.5);
      src.connect(g); g.connect(this.bedLP);
      src.start(at);
      src.onended = () => g.disconnect();
      this.bedVoice = { src, g };
    };
    const ready = this.bank.beds.get(ramp);
    if (ready) start(ready, t); else this.bank.bed(ramp).then((b) => start(b, Math.max(t, this.ctx.currentTime)), () => {});
  }

  // The story clock stopped or started again. Card voices stop where they are and pick up from
  // the same sample later; the bed sinks under a low-pass meanwhile.
  hold(on, t = this.ctx.currentTime) {
    if (on === !!this.stash) return;
    const f = this.bedLP.frequency, g = this.bedOut.gain, lvl = BED_LEVEL * (this.reduced ? 0.5 : 1);
    if (on) {
      this.stash = [];
      for (const v of this.voices) {
        if (v.group !== 'card' || v.end <= t) continue;
        this.stash.push(v.t >= t ? { ...v, wait: v.t - t, offset: v.offset } : { ...v, wait: 0, offset: v.offset + (t - v.t) * v.rate });
        this.cut(v, t, 0.04);
      }
      f.setTargetAtTime(420, t, 0.06); g.setTargetAtTime(lvl * 0.6, t, 0.08);
      return;
    }
    const list = this.stash;
    this.stash = null;
    for (const v of list) {
      if (v.buffer.duration - v.offset < 0.03) continue;
      this.voice(v.buffer, { t: t + v.wait, rate: v.rate, gain: v.gain, pan: v.pan, room: v.room, hall: v.hall, group: v.group, offset: v.offset, fadeIn: v.wait ? 0 : 0.03 });
    }
    f.setTargetAtTime(16000, t, 0.1); g.setTargetAtTime(lvl, t, 0.12);
  }

  // The master fader, for muting and for leaving the story.
  fade(to, t = this.ctx.currentTime, tau = 0.04) { this.out.gain.setTargetAtTime(to, t, tau); }

  close() { this.closed = true; this.bedTo('', this.ctx.currentTime); }
}
