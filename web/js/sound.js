// Sound for the story. Off until the toggle is pressed; the choice is remembered, and ?sound=on
// or ?sound=off sets it for one visit. Nothing is made until then: the first press bakes the
// samples (audio/bank.js) and starts the player (audio/engine.js). See SOUND.md.
import { Bank, canBake } from './audio/bank.js';
import { Engine } from './audio/engine.js';

const KEY = 'cw.sound';
const q = new URLSearchParams(location.search);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

function read() {
  if (q.get('sound') === 'on') return true;
  if (q.get('sound') === 'off') return false;
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
function write(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode */ } }

let ctx = null, bank = null, engine = null, on = false, baking = null;
let now = { ramp: '', card: '' }, paused = false, hideTimer = 0, offTimer = 0, waking = 0;

// Vibration patterns that follow the shape of the sound they go with.
const BUZZ = { tap: 10, sum: [8, 36, 14], slam: 18, reveal: [10, 120, 26], type: [10, 50, 10, 50, 36] };

function bake() {
  if (!bank) bank = new Bank();
  if (!baking) baking = bank.all(now.ramp).catch((err) => { baking = null; console.warn('sound: bake failed', err); });
  return baking;
}

// Makes the context and the player. Only ever called from inside a user gesture.
function start() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !canBake()) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { try { ctx = new AC(); } catch { return false; } }
    // Play alongside whatever else the phone is playing, and stay quiet when it is on silent.
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
    // iOS only lets a context run once a source has started inside a gesture.
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* fine */ }
    bake();
    engine = new Engine(ctx, bank, { seed: (Math.random() * 2 ** 32) >>> 0, reduced, bed: q.get('bed') !== 'off' });
    engine.ramp = now.ramp; // the pad is for a change of scene, not for switching on
    engine.scene(now.ramp, now.card);
    if (paused) engine.hold(true);
  }
  wake();
  return true;
}

// Phones suspend the context behind our back (a call, the lock screen, another tab).
function wake() {
  if (ctx && ctx.state !== 'running' && !document.hidden) { waking = performance.now(); ctx.resume?.().catch(() => {}); }
}
// Running, or about to be: a context woken by this very tap takes a moment to say so, and the
// sounds of that tap are scheduled for when it does. Anything later than that is dropped, so a
// context that stays asleep doesn't play a pile of old sounds when it wakes.
const awake = () => ctx.state === 'running' || performance.now() - waking < 400;

function change() { sound.onchange?.(on); }

export const sound = {
  get on() { return on; },
  // The saved choice only takes effect after a gesture, since audio can't start without one.
  wanted: read(),
  onchange: null,
  // Set to a function to be told every event, whether or not sound is on (tools/sound uses it).
  trace: null,

  set(v) {
    clearTimeout(offTimer);
    if (v) {
      on = start();
      if (on) {
        engine.fade(1);
        // The motif needs two instruments; they are the first things baked.
        Promise.all([bank.instrument('pix'), bank.instrument('glass')]).then(() => { if (on) engine.play('on'); }, () => {});
      }
    } else if (on) {
      engine.play('off');
      engine.fade(0, ctx.currentTime + 0.16, 0.05);
      on = false;
      offTimer = setTimeout(() => { if (!on) ctx.suspend?.().catch(() => {}); }, 700);
    }
    this.wanted = on;
    write(on);
    change();
    return on;
  },

  // Called on a gesture: turns sound on if it was on last time.
  arm() {
    if (!this.wanted) return;
    if (on) { wake(); return; }
    on = start();
    if (on) { engine.fade(1); change(); }
  },

  play(name, arg) {
    this.trace?.({ kind: 'play', name, arg });
    if (!on || !awake()) return;
    try { engine.play(name, arg); } catch (err) { console.warn('sound:', name, err); }
  },

  // A card has mounted: its colour ramp sets the key and the bed.
  scene(ramp, card) {
    now = { ramp, card };
    this.trace?.({ kind: 'scene', ramp, card });
    if (!bank && this.wanted && canBake()) (window.requestIdleCallback || setTimeout)(() => bake());
    if (engine) try { engine.scene(ramp, card); } catch (err) { console.warn('sound: scene', err); }
  },

  // The story clock stopped (`soft` for press-and-hold, which gets a quieter mark than the button).
  pause(v, soft = false) {
    if (v === paused) return;
    paused = v;
    this.trace?.({ kind: 'pause', on: v, soft });
    if (!engine) return;
    if (on && awake()) engine.play(soft ? (v ? 'hold' : 'release') : v ? 'pause' : 'resume');
    engine.hold(v);
  },

  // The story is no longer on screen.
  rest() {
    this.trace?.({ kind: 'rest' });
    now = { ramp: '', card: '' };
    if (engine) engine.scene('', '');
  },

  buzz(d = 'tap') { try { navigator.vibrate?.(BUZZ[d] ?? d); } catch { /* unsupported */ } },
};

// Any gesture can be the one that unlocks audio or wakes a context the system put to sleep.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
  window.addEventListener(type, () => { if (sound.wanted) sound.arm(); }, { capture: true, passive: true });
}

// Nothing plays in a hidden tab: fade, then stop the audio clock. Voices carry on from the same
// sample when the tab comes back.
document.addEventListener('visibilitychange', () => {
  if (!ctx || !on) return;
  clearTimeout(hideTimer);
  if (document.hidden) {
    engine.fade(0, ctx.currentTime, 0.04);
    hideTimer = setTimeout(() => { if (document.hidden) ctx.suspend?.().catch(() => {}); }, 250);
  } else {
    ctx.resume?.().then(() => engine.fade(1, ctx.currentTime, 0.08), () => {});
  }
});
