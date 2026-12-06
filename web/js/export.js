// Saving cards as pictures, GIFs and videos. A card is mounted again off screen on a fixed
// 540 x 960 stage and its clocks are turned by hand: the story clock that drives tickers and
// bars, the CSS animations and transitions (paused, with their time set per frame), the field
// and the wipes. Each frame is then painted from that DOM, so nothing is recorded from the screen
// and the same card always gives the same file.
import { Field, Wipe, wipeStep, withCell, abgr, C, RAMPS, ACCENT } from './dither.js';
import { Timeline } from './anim.js';
import { cardElement, context, fit, quiet } from './mount.js';
import { paintDom } from './paint.js';
import { Gif } from './gif.js';
import { h264, Video } from './mp4.js';
import { zip } from './zip.js';
import { drawShare, SHARE_T, SHARE_LOOP } from './share.js';
import { soundtrack, soundBuffer } from './audio.js';
import { esc } from './format.js';

const W = 540, H = 960, CELL = 3; // the off-screen stage, in CSS px
const STILL_T = 7.3; // the field's time in a picture, the same as ?still
const GIF_MS = 70, FPS = 30;
// Video comes at two sizes: the full 1080 x 1920, and a quarter of the pixels for where a file must be small.
const VIDEO = { full: { scale: 2, bps: 5e6 }, small: { scale: 1, bps: 1.6e6 } };
const HOLD = 1900; // how long a finished card stays up before the next wipe
const SHARE_HOLD = 4200; // the share card has more to read
const LEAD = 560; // how much of that hold opens a loop, so its first frame is a finished card
const COVER = 180, REVEAL = 240; // the wipe between cards
const GUESS_AT = 2300; // when the viewer's guess is tapped in a saved card
// Extra time a finished card can be given on top of that hold when it is saved as a GIF or video,
// in ms: what a card saved on its own gets, what the last card of several in one file gets, and
// the most that can be asked for.
export const HOLDS = { each: 1000, last: 2000, max: 10000 };
export const X_LIMIT = 140000; // the longest video X takes from a normal account
const extra = (holds, card) => Math.max(0, Math.min(HOLDS.max, holds?.[card.id] || 0));

const tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toBlob = (canvas, type) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('The picture could not be made'))), type));
const stopped = () => new DOMException('Stopped', 'AbortError');

function canvasOf(w, h, opts) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', opts);
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// One job on the off-screen stage at a time; the rest wait their turn.
let line = Promise.resolve();
function alone(fn) {
  const run = line.then(() => fn());
  line = run.catch(() => {});
  return run;
}

// ---- the off-screen stage -------------------------------------------------------------------

let rig = null;
function getRig(flags) {
  if (rig) return rig;
  const host = document.createElement('div');
  host.className = 'xhost';
  host.setAttribute('aria-hidden', 'true');
  host.inert = true;
  const stage = document.createElement('div');
  host.append(stage);
  const field = new Field(document.createElement('canvas'), { cpu: !!flags?.nogl });
  const wipe = new Wipe(document.createElement('canvas'));
  withCell(CELL, () => { field.resize(W, H, { x: 0, y: 0, w: W, h: H }); wipe.resize(W, H); });
  rig = { host, stage, field, wipe };
  return rig;
}

// What every card on the stage has: a clock and the wipes over it.
class Stage {
  constructor(env, card) { this.env = env; this.card = card; this.rig = getRig(env.flags); this.T = 0; this.wipe = null; this.hold = HOLD; this.guesses = []; }

  wipeOf(t0, cover, reveal, color, edge, apply) {
    return { t0, cover, reveal, a: abgr(color), b: abgr(edge), apply, swapped: false, th: this.rig.th || (this.rig.th = this.rig.wipe.thresholds(0.5, 0.5)) };
  }

  // On screen a card arrives under the second half of a wipe; so does this one.
  open() { this.wipe = { ...this.wipeOf(-COVER, COVER, REVEAL, ACCENT[this.card.ramp] || C.lime, C.bone), swapped: true }; }

  // Starts the wipe that covers the card, in the colour of the card that comes next.
  cover(next = this.card) { this.wipe = this.wipeOf(this.T, COVER, REVEAL, ACCENT[next.ramp] || C.lime, C.bone); }

  // Moves a wipe along. True while one is up: the card's own clock stands still under it.
  wiping() {
    const w = this.wipe;
    if (!w) return false;
    const wt = this.T - w.t0;
    if (!w.swapped && wt >= w.cover) { w.swapped = true; w.apply?.(); }
    if (wt >= w.cover + w.reveal) this.wipe = null;
    return true;
  }

  paintWipe(ctx, scale) {
    const w = this.wipe;
    if (!w) return;
    const st = wipeStep(this.T - w.t0, w.cover, w.reveal);
    if (st.done) return;
    this.rig.wipe.paint(w.th, st.p, st.hide, w.a, w.b);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.rig.wipe.canvas, 0, 0, W * scale, H * scale);
  }

  end() {}
}

// A story card, as DOM.
class Run extends Stage {
  constructor(env, card) {
    super(env, card);
    document.body.append(this.rig.host);
  }

  // final: as the card ends up, with nothing left to animate. reveal: arrive under a wipe.
  // ask: show a card's question as on screen, to read what can be guessed.
  mount({ final = false, reveal = true, ask = false } = {}) {
    const { stage, field } = this.rig, { card, env } = this;
    const guess = this.noGuess ? null : env.guesses?.[card.id] || null;
    this.final = final;
    this.T = 0; // ms since the card was mounted: the clock CSS animations run on
    this.E = 0; // the story clock, which stands still under a wipe
    this.fieldT = final ? STILL_T : 0;
    this.anims = new Map();
    this.tl = new Timeline();
    this.wipe = null;
    field.pulse = 0;
    stage.className = `stage xstage${final ? ' is-final' : ''}`;
    stage.dataset.ramp = card.ramp;
    const el = cardElement(card);
    const head = document.createElement('header');
    head.className = 'chrome';
    head.innerHTML = `<div class="chrome__row"><span class="chrome__name">${env.sample ? '<em>Sample data</em>' : 'Claude Wrapped'}</span><span class="chrome__count">${esc(env.data.meta?.year || '')}</span></div>`;
    stage.replaceChildren(el, head);
    this.el = el; this.head = head;
    const sc = card.field(env.data);
    const k = {
      // phase 'b': without a guess to tap, a card that waits for the viewer goes on to its answer.
      ...context(card, el, this.tl, {
        data: env.data, used: env.used, w: W, h: H, cell: CELL, L: env.lines?.[card.id],
        flags: { ...env.flags, phase: guess || ask ? null : 'b', still: false, reduced: false },
      }),
      now: () => this.E,
      wait() {}, answered() {},
      nav: { dashboard() {}, replay() {} },
      fx: {
        sound: (name, arg) => { if (!final) this.onSound?.(name, arg); },
        buzz() {},
        pulse: (v) => { if (!final) field.pulse = Math.max(field.pulse, v); },
        flip: (next, { light = false, color = C.lime } = {}, mid) => {
          const apply = () => withCell(CELL, () => {
            stage.classList.toggle('is-light', light);
            mid?.();
            fit(el, W);
            quiet(card, el, next, H);
            field.set(next);
          });
          if (final) apply(); else { this.wipe = this.wipeOf(this.T, 140, 220, color, C.void, apply); this.onSound?.('flip'); }
        },
      },
    };
    withCell(CELL, () => card.render(k));
    fit(el, W);
    quiet(card, el, sc, H);
    field.set(sc);
    // The guess: the chip the viewer picked is tapped for them a beat after the question lands.
    const chips = [...el.querySelectorAll('.chip')];
    this.guesses = chips.map((c) => c.textContent);
    const pick = guess && chips.find((c) => c.textContent === guess);
    if (guess && !pick) { this.noGuess = true; return this.mount({ final, reveal }); }
    if (pick && final) pick.click();
    else if (pick) this.tl.at(GUESS_AT, () => pick.click());
    if (!final && reveal) this.open();
    if (final) this.tl.finish();
    this.sync();
  }

  // Takes hold of every CSS animation and transition on the stage and sets it to the clock.
  sync() {
    for (const a of this.rig.stage.getAnimations({ subtree: true })) {
      let t0 = this.anims.get(a);
      if (t0 === undefined) { t0 = this.T; this.anims.set(a, t0); a.pause(); }
      a.currentTime = this.T - t0;
    }
  }

  step(dt) {
    const { field } = this.rig;
    this.T += dt;
    if (!this.wiping()) {
      this.E += dt;
      this.fieldT += dt / 1000;
      this.tl.update(this.E);
    }
    if (field.pulse > 0) { field.pulse *= Math.exp(-dt / 170); if (field.pulse < 0.01) field.pulse = 0; }
    this.sync();
  }

  // Nothing is left to play but the field (and tweens that never end, like the type card's shimmer).
  get settled() {
    if (this.wipe) return false;
    for (const it of this.tl.items) if (!it.done && !(it.dur > 20000)) return false;
    for (const [a, t0] of this.anims) {
      const end = a.effect?.getComputedTiming().endTime;
      if (Number.isFinite(end) && this.T - t0 < end) return false;
    }
    return true;
  }

  // Draws the stage as it stands, `scale` canvas px to a CSS px.
  paint(ctx, scale) {
    const { stage, field } = this.rig;
    field.draw(this.fieldT);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(field.canvas, 0, 0, W * scale, H * scale);
    const r = stage.getBoundingClientRect(), at = { x: r.left, y: r.top, scale };
    paintDom(ctx, this.el, at);
    this.paintWipe(ctx, scale);
    paintDom(ctx, this.head, at);
  }

  end() {
    this.rig.stage.replaceChildren();
    this.rig.host.remove();
  }
}

// The share card, which is drawn on a canvas to begin with.
class ShareRun extends Stage {
  constructor(env, card) { super(env, card); this.hold = SHARE_HOLD; this.canvas = document.createElement('canvas'); }

  mount({ final = false, reveal = true } = {}) {
    this.T = 0; this.fieldT = SHARE_T; this.wipe = null;
    if (!final && reveal) this.open();
  }

  step(dt) { this.T += dt; if (!this.wiping()) this.fieldT += dt / 1000; }

  get settled() { return !this.wipe; }

  async paint(ctx, scale) {
    const pick = this.env.used.share || {};
    await drawShare(this.canvas, this.env.data, pick.way, { showProject: pick.showProject !== false, scale: scale / 2, time: this.fieldT });
    ctx.drawImage(this.canvas, 0, 0);
    this.paintWipe(ctx, scale);
  }
}

const stageFor = (env, card) => (card.id === 'share' ? new ShareRun(env, card) : new Run(env, card));

// For the test scripts: mounts a card and puts the off-screen stage on screen, field and all, so
// a real screenshot can be laid over what paint() draws of the same state. `at` is ms into the
// card; without it the card is in its finished state. Call end() on the run when done.
export function showStage(env, card, { at = null } = {}) {
  const run = new Run(env, card);
  run.mount({ final: at == null });
  for (let t = 0; at != null && t < at; t += 1000 / FPS) run.step(1000 / FPS);
  run.wipe = null;
  const { host, field } = run.rig;
  Object.assign(field.canvas.style, { position: 'absolute', left: '0', top: '0', width: `${W}px`, height: `${H}px`, imageRendering: 'pixelated' });
  host.prepend(field.canvas);
  host.classList.add('is-shown');
  field.draw(run.fieldT);
  return run;
}

// ---- how long a card plays, and what can be guessed on it ----------------------------------------

const memo = new WeakMap(); // data -> Map
function known(env) {
  let m = memo.get(env.data);
  if (!m) memo.set(env.data, (m = new Map()));
  return m;
}

function measureNow(env, card) {
  const m = known(env), key = `ms|${card.id}|${env.guesses?.[card.id] || ''}`;
  if (m.has(key)) return m.get(key);
  const st = stageFor(env, card);
  let ms = 0;
  try {
    st.mount();
    while (!st.settled && st.T < 20000) st.step(1000 / FPS);
    ms = st.T + st.hold;
  } finally { st.end(); }
  m.set(key, ms);
  return ms;
}

function guessesNow(env, card) {
  const m = known(env), key = `guess|${card.id}`;
  if (m.has(key)) return m.get(key);
  let list = [];
  if (card.id !== 'share') {
    const st = new Run(env, card);
    try { st.mount({ final: true, ask: true }); list = st.guesses; } finally { st.end(); }
  }
  m.set(key, list);
  return list;
}

// How long each card plays (ms, with its hold) and what a viewer can guess on it.
export function describe(env, card) {
  return alone(() => ({ ms: measureNow(env, card), guesses: guessesNow(env, card) }));
}

// A small picture of the finished card, for choosing cards.
export function thumb(env, card, width = 144) {
  return alone(async () => {
    const [big, bctx] = canvasOf(W / 2, H / 2);
    const st = stageFor(env, card);
    try { st.mount({ final: true }); await st.paint(bctx, 0.5); } finally { st.end(); }
    const [small, sctx] = canvasOf(width, Math.round((width * 16) / 9));
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(big, 0, 0, small.width, small.height);
    return small;
  });
}

// ---- frames ----------------------------------------------------------------------------------

// Plays cards one after another and hands every frame to `emit`. Each card runs from its entrance
// until it has settled and held, with the story's wipe between cards.
// loop: the frames close on themselves and open on the first card finished: the end of its hold,
// the wipe that covers it, the other cards, then its entrance. Otherwise they start on the first
// card's entrance and stop on the last card.
// holds: { card id: ms } keeps a finished card up that much longer. The card goes on as it was:
// its field keeps moving and nothing new is heard.
// onEvent gets what would be heard and when: { t, sound } and { t, card, at }.
// dry: nothing is painted; the clocks run only to learn those events.
// pace(i): for frames shown as they are made. It waits until frame i is due and says how many
// frames late it is; those are stepped over unpainted, so the frames keep to the clock.
async function play(env, cards, { dt, scale, loop, holds, emit, onProgress, signal, onEvent, pace, dry }) {
  if (loop && cards.length === 1 && cards[0].id === 'share') return dry ? shareFrames(holds, dt) * dt : shareLoop(env, { dt, scale, holds, emit, onProgress, signal, pace });
  const n = cards.map((c) => Math.max(2, Math.round((measureNow(env, c) + extra(holds, c)) / dt)));
  const covers = Math.ceil(COVER / dt), lead = loop ? Math.min(Math.round(LEAD / dt), n[0] - 1) : 0;
  const total = n.reduce((a, b) => a + b, 0) + covers * (loop ? cards.length : cards.length - 1);
  const [canvas, ctx] = dry ? [] : canvasOf(W * scale, H * scale, { willReadFrequently: scale === 1 });
  let done = 0, st = null;
  const shoot = async (count) => {
    for (let i = 0; i < count; i++) {
      if (signal?.aborted) throw stopped();
      if (dry) { done++; st.step(dt); if (done % 40 === 0) await tick(); continue; }
      for (let late = pace ? await pace(done) : 0; late > 0 && i < count - 1; late--, i++) { done++; st.step(dt); }
      await st.paint(ctx, scale);
      await emit(canvas, ctx);
      done++;
      onProgress?.(done / total);
      await tick();
      st.step(dt);
    }
  };
  const enter = (i, reveal, skip = 0) => {
    st?.end();
    st = stageFor(env, cards[i]);
    st.mount({ reveal });
    for (let k = 0; k < skip; k++) st.step(dt);
    st.onSound = (sound, arg) => onEvent?.({ t: done * dt, sound, arg, card: cards[i] });
    onEvent?.({ t: done * dt, card: cards[i], at: skip * dt });
  };
  const leave = async (next) => {
    st.cover(next);
    onEvent?.({ t: done * dt, sound: 'next', arg: 0.5, card: next });
    await shoot(covers);
  };
  try {
    if (loop) {
      enter(0, true, n[0] - lead);
      await shoot(lead);
      for (let i = 1; i <= cards.length; i++) {
        const j = i % cards.length;
        await leave(cards[j]);
        enter(j, true);
        await shoot(j === 0 ? n[0] - lead : n[j]);
      }
    } else {
      for (let i = 0; i < cards.length; i++) {
        enter(i, i > 0);
        await shoot(n[i]);
        if (i < cards.length - 1) await leave(cards[i + 1]);
      }
    }
  } finally { st?.end(); }
  return total * dt;
}

// The share card alone has no entrance: its field turns once and the loop is seamless. Held
// longer, the field just keeps turning.
const shareFrames = (holds, dt) => Math.round((SHARE_LOOP * 1000 + extra(holds, { id: 'share' })) / dt);
async function shareLoop(env, { dt, scale, holds, emit, onProgress, signal, pace }) {
  const pick = env.used.share || {};
  const turn = Math.round((SHARE_LOOP * 1000) / dt), n = shareFrames(holds, dt);
  const [canvas, ctx] = canvasOf(W * scale, H * scale, { willReadFrequently: scale === 1 });
  for (let i = 0; i < n; i++) {
    if (signal?.aborted) throw stopped();
    if (pace) await pace(i);
    await drawShare(canvas, env.data, pick.way, { showProject: pick.showProject !== false, scale: scale / 2, time: SHARE_T + (SHARE_LOOP * i) / turn });
    await emit(canvas, ctx);
    onProgress?.((i + 1) / n);
    await tick();
  }
  return n * dt;
}

// How long the frames of play() run, in ms, without playing them.
function lengthNow(env, cards, loop, dt, holds) {
  if (loop && cards.length === 1 && cards[0].id === 'share') return shareFrames(holds, dt) * dt;
  const frames = cards.reduce((s, c) => s + Math.max(2, Math.round((measureNow(env, c) + extra(holds, c)) / dt)), 0) + Math.ceil(COVER / dt) * (loop ? cards.length : cards.length - 1);
  return frames * dt;
}

// ---- the three kinds of file -----------------------------------------------------------------

async function pngOf(env, card) {
  try { await document.fonts.ready; } catch { /* draw with what is loaded */ }
  if (card.id === 'share') {
    const pick = env.used.share || {};
    return toBlob(await drawShare(document.createElement('canvas'), env.data, pick.way, { showProject: pick.showProject !== false }), 'image/png');
  }
  const run = new Run(env, card);
  try {
    run.mount({ final: true });
    const [canvas, ctx] = canvasOf(W * 2, H * 2);
    run.paint(ctx, 2);
    return await toBlob(canvas, 'image/png');
  } finally { run.end(); }
}

async function gifOf(env, cards, o) {
  const seed = [...new Set([...Object.values(C), ...Object.values(RAMPS).flat()])];
  const out = new Gif(W, H, { seed });
  await play(env, cards, { ...o, dt: GIF_MS, scale: 1, loop: true, emit: (canvas, ctx) => out.add(ctx.getImageData(0, 0, W, H).data, GIF_MS) });
  return new Blob([out.finish()], { type: 'image/gif' });
}

// How this browser makes video. With WebCodecs and an H.264 encoder: MP4, frame by frame, as fast
// as the machine goes. Without: the frames are played into a canvas at their real speed and the
// browser's own recorder takes them down, as MP4 or WebM, whichever it writes.
const hows = {};
export async function videoHow(size = 'full') {
  if (hows[size] !== undefined) return hows[size];
  const { scale, bps } = VIDEO[size];
  const forced = new URLSearchParams(location.search).has('recorder');
  const config = forced ? null : await h264(W * scale, H * scale, FPS, bps);
  if (config) return (hows[size] = { ext: 'mp4', type: 'video/mp4', config, live: false, scale, bps });
  if (typeof MediaRecorder !== 'undefined' && HTMLCanvasElement.prototype.captureStream) {
    for (const [mime, ext] of [['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm;codecs=vp8,opus', 'webm'], ['video/webm', 'webm']]) {
      if (MediaRecorder.isTypeSupported(mime)) return (hows[size] = { ext, type: mime.split(';')[0], mime, live: true, scale, bps });
    }
  }
  return (hows[size] = null);
}
export const canVideo = async () => !!(await videoHow());

// Browsers on Linux can't encode AAC, so their MP4s carry Opus sound, which X (and older iPhones
// and some chat apps) play silent, and the recorder fallback writes WebM. The local server re-encodes
// the file with ffmpeg to H.264 High + AAC-LC, yuv420p, moov first. Without that server (a static
// host, or no ffmpeg) the browser's own file is kept.
async function finishVideo(blob, o) {
  try {
    const res = await fetch(new URL('../api/finish', location.href), { method: 'POST', body: blob, signal: o.signal });
    if (!res.ok) return blob;
    const out = await res.blob();
    return out.size ? new Blob([out], { type: 'video/mp4' }) : blob;
  } catch (e) {
    if (e?.name === 'AbortError') throw e;
    return blob;
  }
}

async function videoOf(env, cards, o) {
  const way = await videoHow(o.size);
  if (!way) throw new Error('This browser cannot make video');
  const loop = cards.length === 1;
  // Making the frames is most of the bar; the server finishing the file is the last bit.
  const raw = await videoMade(env, cards, way, { ...o, loop, onProgress: (p) => o.onProgress?.(p * 0.95) });
  o.onProgress?.(0.97);
  const done = await finishVideo(raw, o);
  o.onProgress?.(1);
  return done;
}

async function videoMade(env, cards, way, o) {
  const loop = o.loop;
  if (way.live) return record(env, cards, way, o);
  const out = new Video(way.config, FPS), events = [];
  try {
    const ms = await play(env, cards, { ...o, dt: 1000 / FPS, scale: way.scale, loop, emit: (canvas) => out.add(canvas), onEvent: (e) => events.push(e) });
    let audio = null;
    if (o.sound) { try { audio = await soundtrack(events, ms, { loop }); } catch (e) { console.warn('The video was saved without sound:', e); } }
    const blob = await out.finish(audio);
    return blob;
  } catch (e) { out.cancel(); throw e; }
}

// The fallback: play the frames at their real speed into a canvas the browser records. The sound
// is worked out first, from a run of the clocks alone, and played into the recording as it goes.
async function record(env, cards, way, o) {
  const dt = 1000 / FPS, chunks = [];
  let recorder = null, track = null, t0 = 0, voice = null;
  const finished = () => new Promise((ok, no) => { recorder.onstop = ok; recorder.onerror = (e) => no(e.error || new Error('The recorder failed')); });
  try {
    if (o.sound) {
      try {
        const events = [];
        const ms = await play(env, cards, { dt, scale: way.scale, loop: o.loop, holds: o.holds, dry: true, onEvent: (e) => events.push(e), signal: o.signal });
        const buffer = await soundBuffer(events, ms, { loop: o.loop });
        const AC = window.AudioContext || window.webkitAudioContext;
        if (buffer && AC) {
          const ctx = new AC();
          await ctx.resume();
          const out = ctx.createMediaStreamDestination(), src = ctx.createBufferSource();
          src.buffer = buffer;
          src.connect(out);
          voice = { ctx, src, track: out.stream.getAudioTracks()[0] };
        }
      } catch (e) { if (e?.name === 'AbortError') throw e; console.warn('The video was saved without sound:', e); }
    }
    await play(env, cards, {
      ...o, dt, scale: way.scale,
      pace: async (i) => {
        if (!recorder) return 0;
        const wait = t0 + i * dt - performance.now();
        if (wait > 1) await sleep(wait);
        return Math.floor(-wait / dt);
      },
      emit: (canvas) => {
        if (!recorder) {
          const stream = canvas.captureStream(FPS);
          track = stream.getVideoTracks()[0];
          if (voice) stream.addTrack(voice.track);
          recorder = new MediaRecorder(stream, { mimeType: way.mime, videoBitsPerSecond: way.bps, audioBitsPerSecond: 128000 });
          recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
          recorder.start();
          voice?.src.start();
          t0 = performance.now();
        }
        track?.requestFrame?.();
      },
    });
    await sleep(dt * 2);
    const end = finished();
    recorder.stop();
    await end;
    return new Blob(chunks, { type: way.type });
  } catch (e) {
    try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch { /* already stopped */ }
    throw e;
  } finally { track?.stop(); voice?.ctx.close().catch(() => {}); }
}

export const KINDS = {
  png: { label: 'Picture', ext: () => 'png', type: () => 'image/png' },
  gif: { label: 'GIF', ext: () => 'gif', type: () => 'image/gif' },
  video: { label: 'Video', ext: () => hows.full?.ext || 'mp4', type: () => hows.full?.type || 'video/mp4' },
};

// ---- saving ------------------------------------------------------------------------------------

// env: { data, flags, used, sample, lines, guesses }.
// what: { cards, kind: 'png' | 'gif' | 'video', combined, sound, small, holds }. `combined` makes one
// GIF or video of the cards in order; otherwise each card is its own file. `holds` is
// { card id: ms } of extra time for finished cards. Resolves to the files, in order; rejects with
// an AbortError when stopped.
export function exportSet(env, what, { onProgress, signal } = {}) {
  return alone(async () => {
    const { cards, kind } = what, K = KINDS[kind];
    if (kind === 'video') await videoHow();
    const size = what.small ? 'small' : 'full';
    const base = `claude-wrapped${env.data.meta?.year ? `-${env.data.meta.year}` : ''}`;
    const order = (c) => String(env.cards ? env.cards.indexOf(c) + 1 : cards.indexOf(c) + 1).padStart(2, '0');
    // A video's extension follows what it came back as: MP4 once the server has finished it.
    const ext = (blob) => (kind === 'video' && blob.type ? (blob.type.includes('mp4') ? 'mp4' : 'webm') : K.ext());
    const file = (blob, name) => new File([blob], `${name}.${ext(blob)}`, { type: kind === 'video' && blob.type ? blob.type : K.type() });
    const holds = what.holds;
    const make = (list, progress) => (kind === 'gif' ? gifOf(env, list, { onProgress: progress, signal, holds }) : videoOf(env, list, { onProgress: progress, signal, sound: what.sound, size, holds }));
    if (kind !== 'png' && what.combined && cards.length > 1) return [file(await make(cards, onProgress), base)];
    // One file a card. Progress runs on how long each card plays, so the bar moves evenly.
    const weight = cards.map((c) => (kind === 'png' ? 1 : lengthNow(env, [c], true, 1000 / FPS, holds)));
    const all = weight.reduce((a, b) => a + b, 0);
    const files = [];
    let before = 0;
    for (let i = 0; i < cards.length; i++) {
      if (signal?.aborted) throw stopped();
      const c = cards[i], progress = (p) => onProgress?.((before + p * weight[i]) / all);
      const blob = kind === 'png' ? await pngOf(env, c) : await make([c], progress);
      files.push(file(blob, cards.length > 1 ? `${base}-${order(c)}-${c.id}` : `${base}-${c.id}`));
      before += weight[i];
      onProgress?.(before / all);
      await tick();
    }
    return files;
  });
}

// One card, one file.
export async function exportCard(env, card, kind, opts) {
  return (await exportSet(env, { cards: [card], kind, sound: opts?.sound, holds: opts?.holds }, opts))[0];
}

// What a save would come to before it is made: { ms, bytes, files, live }. `live` means the video
// is recorded as it plays, so making it takes as long as it runs.
const BYTES = { png: 95e3, gifPerSecond: 150e3, videoPerSecond: { full: 700e3, small: 270e3 }, soundPerSecond: 16e3 };
export function estimate(env, what) {
  return alone(async () => {
    const { cards, kind } = what;
    if (!cards.length) return { ms: 0, bytes: 0, files: 0, live: false };
    if (kind === 'png') return { ms: 0, bytes: BYTES.png * cards.length, files: cards.length, live: false };
    const way = kind === 'video' ? await videoHow(what.small ? 'small' : 'full') : null;
    const dt = kind === 'gif' ? GIF_MS : 1000 / FPS;
    const one = what.combined && cards.length > 1;
    let ms = 0;
    if (one) ms = lengthNow(env, cards, kind === 'gif', dt, what.holds);
    else for (const c of cards) { ms += lengthNow(env, [c], true, dt, what.holds); await tick(); }
    const rate = kind === 'gif' ? BYTES.gifPerSecond : BYTES.videoPerSecond[what.small ? 'small' : 'full'] + (what.sound ? BYTES.soundPerSecond : 0);
    return { ms, bytes: (ms / 1000) * rate, files: one ? 1 : cards.length, live: !!way?.live };
  });
}

// A dashboard panel as a picture, at two pixels to the CSS px.
export async function exportPanel(el, name) {
  try { await document.fonts.ready; } catch { /* draw with what is loaded */ }
  const r = el.getBoundingClientRect(), pad = 24, scale = 2;
  const [canvas, ctx] = canvasOf(Math.round((r.width + 2 * pad) * scale), Math.round((r.height + 2 * pad) * scale));
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  paintDom(ctx, el, { x: r.left - pad, y: r.top - pad, scale });
  return new File([await toBlob(canvas, 'image/png')], name, { type: 'image/png' });
}

// ---- handing the files over ------------------------------------------------------------------

// Several files become one zip.
export async function bundle(files, name) {
  const parts = [];
  for (const f of files) parts.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
  return new File([zip(parts)], name, { type: 'application/zip' });
}

export function canShare(files) {
  try { return !!navigator.canShare?.({ files }); } catch { return false; }
}

export function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// 'shared', 'dismissed' (the sheet was closed) or 'blocked' (the browser wants a fresh tap first).
export async function share(files) {
  try { await navigator.share({ files, title: 'Claude Wrapped' }); return 'shared'; } catch (e) { return e?.name === 'AbortError' ? 'dismissed' : 'blocked'; }
}
