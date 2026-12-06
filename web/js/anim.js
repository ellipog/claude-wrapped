// A timeline driven by the story clock, so hold-to-pause freezes everything together.

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  outExpo: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
};

export class Timeline {
  constructor() { this.items = []; }

  // Run fn once when the clock passes `ms`.
  at(ms, fn) { this.items.push({ ms, fn, done: false }); return this; }

  // Call fn(eased, raw) every frame from `ms` for `dur`. It is called once with 0 right away,
  // so whatever it draws has a start state.
  tween(ms, dur, fn, e = ease.outCubic) {
    fn(e(0), 0);
    this.items.push({ ms, dur, fn, e, done: false });
    return this;
  }

  update(t) {
    for (const it of this.items) {
      if (it.done || t < it.ms) continue;
      if (it.dur == null) { it.done = true; it.fn(); continue; }
      const p = Math.min(1, (t - it.ms) / it.dur);
      it.fn(it.e(p), p);
      if (p >= 1) it.done = true;
    }
  }

  finish() { this.items.sort((a, b) => a.ms - b.ms); this.update(Number.MAX_SAFE_INTEGER); }
}

// Counts el's text from 0 to `value` using `fmt`. Only touches the DOM when the text changes.
export function ticker(tl, el, value, fmt, { at = 300, dur = 1400, onTick, onDone } = {}) {
  let last = '';
  tl.tween(at, dur, (p, raw) => {
    const text = fmt(raw >= 1 ? value : value * p);
    if (text !== last) { last = text; el.textContent = text; if (raw > 0 && raw < 1) onTick?.(); }
    if (raw >= 1) onDone?.();
  }, ease.outExpo);
}
