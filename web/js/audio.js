// The sound of a saved video. While the frames are made, the exporter notes what would be heard
// and when; this plays those notes through the story's own sound engine on an offline context, so
// the file sounds like the screen. For an MP4 written here the result is encoded as a track; for a
// video the browser records, it is handed back as a buffer to play into the recording.
import { audioCodec, encodeAudio } from './mp4.js';

const RATE = 48000;
const TAIL = 2.6; // seconds a loop's last sounds are given to ring out, folded back onto its start
const Offline = () => globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;

// The engine is loaded when it is first wanted, and a save goes on without sound if it can't be.
let parts = null;
function engineParts() {
  if (!parts) {
    parts = Promise.all([import('./audio/bank.js'), import('./audio/engine.js'), import('./audio/tuning.js')])
      .then(([b, e, t]) => ({ Engine: e.Engine, keyOf: t.keyOf, bank: new b.Bank() }));
  }
  return parts;
}

// Whether a saved video can carry sound here: offline rendering, and an audio encoder unless the
// browser's recorder is doing the encoding (`recorded`).
const able = {};
export async function canSound(recorded = false) {
  const key = recorded ? 'recorded' : 'encoded';
  if (able[key] === undefined) {
    try { able[key] = !!Offline() && (recorded || !!(await audioCodec(RATE, 2))) && !!(await engineParts()); } catch { able[key] = false; }
  }
  return able[key];
}

// events: what play() in export.js noted, in order: { t (ms), sound, arg } for a sound and
// { t, card, at } for a card arriving (`at` > 0 when the frames open part-way into it).
// ms: the video's length. loop: the video closes on itself.
// Resolves to one Float32Array per channel, or null when there is nothing to hear.
async function render(events, ms, loop) {
  const { Engine, keyOf, bank } = await engineParts();
  await bank.all(events.find((e) => e.card)?.card.ramp);
  const seconds = ms / 1000, frames = Math.ceil(seconds * RATE), tail = loop ? Math.round(TAIL * RATE) : 0;
  const ctx = new (Offline())(2, frames + tail, RATE);
  const engine = new Engine(ctx, bank, { seed: 1, reduced: false, bed: true });
  for (const e of events) {
    const t = e.t / 1000;
    if (e.sound) engine.play(e.sound, e.arg, t);
    else if (e.at > 0) {
      // Part-way into a card: its bed is already up, and its entrance is not heard again.
      engine.ramp = e.card.ramp; engine.card = e.card.id; engine.key = keyOf(e.card.ramp);
      engine.bedTo(e.card.ramp, t);
    } else engine.scene(e.card.ramp, e.card.id, t);
  }
  // A loop lets the bed sink at its end; what rings past the end is laid over the start.
  if (loop) engine.bedTo('', seconds);
  const buffer = await new Promise((done, fail) => {
    ctx.oncomplete = (ev) => done(ev.renderedBuffer);
    const p = ctx.startRendering();
    if (p && p.then) p.then(done, fail);
  });
  const fade = Math.min(frames, Math.round(0.25 * RATE));
  const channels = [0, 1].map((c) => {
    const d = buffer.getChannelData(c), out = d.slice(0, frames);
    for (let i = 0; i < tail && i < frames; i++) out[i] += d[frames + i];
    if (!loop) for (let i = 0; i < fade; i++) out[frames - 1 - i] *= i / fade;
    return out;
  });
  return channels.some((d) => d.some((v) => Math.abs(v) > 1e-5)) ? channels : null;
}

// The soundtrack as an audio track for mp4(), or null.
export async function soundtrack(events, ms, { loop = false } = {}) {
  if (!(await canSound())) return null;
  const channels = await render(events, ms, loop);
  return channels ? encodeAudio(await audioCodec(RATE, 2), channels, RATE) : null;
}

// The soundtrack as an AudioBuffer, or null.
export async function soundBuffer(events, ms, { loop = false } = {}) {
  if (!(await canSound(true))) return null;
  const channels = await render(events, ms, loop);
  if (!channels) return null;
  const buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: 2, sampleRate: RATE });
  channels.forEach((d, i) => buffer.copyToChannel(d, i));
  return buffer;
}
