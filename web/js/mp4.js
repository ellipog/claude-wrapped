// Video for the saved cards: H.264 and, when there is sound, AAC or Opus from the browser's own
// encoders (WebCodecs), wrapped in a minimal MP4 written here. The index sits in front of the
// data and the two tracks are interleaved a second at a time, so the file starts playing at once.

const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const u16 = (v) => [(v >> 8) & 255, v & 255];
const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const zeros = (n) => new Array(n).fill(0);

function cat(parts) {
  const arrays = parts.map((p) => (p instanceof Uint8Array ? p : Uint8Array.from(p)));
  const out = new Uint8Array(arrays.reduce((s, a) => s + a.length, 0));
  let at = 0;
  for (const a of arrays) { out.set(a, at); at += a.length; }
  return out;
}
const box = (type, ...parts) => { const body = cat(parts); return cat([u32(body.length + 8), ascii(type), body]); };
const full = (type, version, flags, ...parts) => box(type, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...parts);

const MOVIE = 1000; // the movie's own clock: milliseconds
const MATRIX = [...u32(0x10000), ...zeros(12), ...u32(0x10000), ...zeros(12), ...u32(0x40000000)];
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
const MATRICES = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };

// A descriptor from MPEG-4 Systems: a tag, a length, a body.
const desc = (tag, ...parts) => { const body = cat(parts); return cat([[tag, body.length], body]); };

function sampleEntry(t) {
  if (t.kind === 'video') {
    const cs = t.colorSpace || {};
    const colr = PRIMARIES[cs.primaries] && TRANSFER[cs.transfer] && MATRICES[cs.matrix] != null
      ? box('colr', ascii('nclx'), u16(PRIMARIES[cs.primaries]), u16(TRANSFER[cs.transfer]), u16(MATRICES[cs.matrix]), [cs.fullRange ? 0x80 : 0])
      : [];
    return box('avc1', zeros(6), u16(1), zeros(16), u16(t.width), u16(t.height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), u16(0xFFFF),
      box('avcC', t.description), colr);
  }
  const head = [...zeros(6), ...u16(1), ...zeros(8), ...u16(t.channels), ...u16(16), ...zeros(4), ...u32(t.sampleRate * 65536)];
  if (t.codec === 'opus') {
    // dOps, from the encoder's OpusHead when it gave one: pre-skip and gain are little-endian there.
    const h = t.description && t.description.length >= 19 ? t.description : null;
    const preSkip = h ? h[10] | (h[11] << 8) : 312, gain = h ? h[16] | (h[17] << 8) : 0;
    return box('Opus', head, box('dOps', [0, t.channels], u16(preSkip), u32(t.sampleRate), u16(gain), [0]));
  }
  const es = desc(0x03, u16(1), [0],
    desc(0x04, [0x40, 0x15], zeros(3), u32(t.bitrate || 128000), u32(t.bitrate || 128000), desc(0x05, t.description)),
    desc(0x06, [2]));
  return box('mp4a', head, full('esds', 0, 0, es));
}

// Runs of equal values as [count, value] pairs.
function runs(values) {
  const out = [];
  for (const v of values) { const last = out[out.length - 1]; if (last && last[1] === v) last[0]++; else out.push([1, v]); }
  return out;
}

function trak(t, id, offsets) {
  const video = t.kind === 'video';
  const duration = t.samples.reduce((s, x) => s + x.dur, 0);
  const keys = [];
  if (video) t.samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
  const stts = runs(t.samples.map((s) => s.dur));
  const stsc = [];
  t.chunks.forEach((c, i) => { if (!stsc.length || stsc[stsc.length - 1][1] !== c.count) stsc.push([i + 1, c.count]); });
  return box('trak',
    full('tkhd', 0, 3, zeros(8), u32(id), zeros(4), u32(Math.round((duration / t.timescale) * MOVIE)), zeros(8), zeros(4), u16(video ? 0 : 0x100), zeros(2), MATRIX,
      u32(video ? t.width * 65536 : 0), u32(video ? t.height * 65536 : 0)),
    box('mdia',
      full('mdhd', 0, 0, zeros(8), u32(t.timescale), u32(duration), u16(0x55C4), u16(0)),
      full('hdlr', 0, 0, zeros(4), ascii(video ? 'vide' : 'soun'), zeros(12), ascii(video ? 'VideoHandler\0' : 'SoundHandler\0')),
      box('minf',
        video ? full('vmhd', 0, 1, zeros(8)) : full('smhd', 0, 0, zeros(4)),
        box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        box('stbl',
          full('stsd', 0, 0, u32(1), sampleEntry(t)),
          full('stts', 0, 0, u32(stts.length), stts.flatMap(([n, d]) => [...u32(n), ...u32(d)])),
          video ? full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)) : [],
          full('stsc', 0, 0, u32(stsc.length), stsc.flatMap(([first, n]) => [...u32(first), ...u32(n), ...u32(1)])),
          full('stsz', 0, 0, u32(0), u32(t.samples.length), t.samples.flatMap((s) => u32(s.data.length))),
          full('stco', 0, 0, u32(t.chunks.length), t.chunks.flatMap((c) => u32(offsets + c.at)))))));
}

// tracks: a video track { kind: 'video', width, height, timescale, description (avcC), colorSpace, samples }
// and optionally an audio track { kind: 'audio', codec: 'aac' | 'opus', sampleRate, channels, timescale,
// description, bitrate, samples }. A sample is { data: Uint8Array, dur (in the track's timescale), key }.
export function mp4(tracks) {
  // Cut each track into chunks of about a second and lay them out turn by turn.
  const order = [];
  let at = 0;
  const cursors = tracks.map((t) => { t.chunks = []; return { t, i: 0, time: 0 }; });
  for (let end = 1; cursors.some((c) => c.i < c.t.samples.length); end++) {
    for (const c of cursors) {
      const first = c.i;
      let size = 0;
      while (c.i < c.t.samples.length && c.time / c.t.timescale < end) { size += c.t.samples[c.i].data.length; c.time += c.t.samples[c.i].dur; c.i++; }
      if (c.i === first) continue;
      c.t.chunks.push({ at, count: c.i - first });
      order.push(...c.t.samples.slice(first, c.i).map((s) => s.data));
      at += size;
    }
  }
  const length = Math.max(...tracks.map((t) => (t.samples.reduce((s, x) => s + x.dur, 0) / t.timescale) * MOVIE));
  const moov = (offsets) => box('moov',
    full('mvhd', 0, 0, zeros(8), u32(MOVIE), u32(Math.round(length)), u32(0x10000), u16(0x100), zeros(10), MATRIX, zeros(24), u32(tracks.length + 1)),
    ...tracks.map((t, i) => trak(t, i + 1, offsets)));
  const ftyp = box('ftyp', ascii('isom'), u32(0x200), ascii('isomiso2avc1mp41'));
  const head = moov(ftyp.length + moov(0).length + 8);
  return new Blob([ftyp, head, cat([u32(at + 8), ascii('mdat')]), ...order], { type: 'video/mp4' });
}

const bytesOf = (d) => (d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)));

// The first H.264 setup this browser will encode at this size, or null.
export async function h264(width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const base = { width, height, framerate: fps, bitrate, bitrateMode: 'variable', latencyMode: 'quality', avc: { format: 'avc' } };
  for (const codec of ['avc1.640028', 'avc1.4D4028', 'avc1.42E028']) {
    try {
      const { supported, config } = await VideoEncoder.isConfigSupported({ ...base, codec });
      if (supported) return config;
    } catch { /* try the next profile */ }
  }
  return null;
}

// Feed it canvases in order, then finish() for the file.
export class Video {
  constructor(config, fps) {
    this.config = config; this.fps = fps;
    this.samples = []; this.description = null; this.colorSpace = null; this.error = null; this.count = 0; this.lastTs = -1;
    this.encoder = new VideoEncoder({
      output: (chunk, meta) => {
        if (chunk.timestamp <= this.lastTs) this.error = this.error || new Error('The encoder reordered frames');
        this.lastTs = chunk.timestamp;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this.samples.push({ data, key: chunk.type === 'key', dur: 1000 });
        const dc = meta?.decoderConfig;
        if (dc?.description) {
          this.description = bytesOf(dc.description);
          if (dc.colorSpace) this.colorSpace = typeof dc.colorSpace.toJSON === 'function' ? dc.colorSpace.toJSON() : dc.colorSpace;
        }
      },
      error: (e) => { this.error = this.error || e; },
    });
    this.encoder.configure(config);
  }

  async add(canvas) {
    if (this.error) throw this.error;
    const us = 1e6 / this.fps;
    const frame = new VideoFrame(canvas, { timestamp: Math.round(this.count * us), duration: Math.round(us) });
    this.encoder.encode(frame, { keyFrame: this.count % (this.fps * 2) === 0 });
    frame.close();
    this.count++;
    // Don't let frames pile up in front of a slow encoder.
    while (this.encoder.encodeQueueSize > 3 && !this.error) await new Promise((r) => setTimeout(r, 4));
  }

  // `audio`: the track from encodeAudio(), or nothing for a silent file.
  async finish(audio) {
    await this.encoder.flush();
    this.encoder.close();
    if (this.error) throw this.error;
    if (!this.description || !this.samples.length) throw new Error('The encoder gave no video');
    const video = { kind: 'video', width: this.config.width, height: this.config.height, timescale: this.fps * 1000, description: this.description, colorSpace: this.colorSpace, samples: this.samples };
    return mp4(audio ? [video, audio] : [video]);
  }

  cancel() { try { this.encoder.close(); } catch { /* already closed */ } }
}

// The audio setup this browser will encode: AAC where it can (it plays everywhere), else Opus.
export async function audioCodec(sampleRate, channels) {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  for (const [codec, name, bitrate] of [['mp4a.40.2', 'aac', 128000], ['opus', 'opus', 96000]]) {
    try {
      const { supported, config } = await AudioEncoder.isConfigSupported({ codec, sampleRate, numberOfChannels: channels, bitrate });
      if (supported) return { config, name, bitrate };
    } catch { /* try the next codec */ }
  }
  return null;
}

// channels: one Float32Array per channel. Resolves to an audio track for mp4().
export async function encodeAudio(codec, channels, sampleRate) {
  const samples = [];
  let description = null, error = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: true, dur: Math.round(((chunk.duration || 0) * sampleRate) / 1e6) || (codec.name === 'aac' ? 1024 : 960) });
      if (meta?.decoderConfig?.description) description = bytesOf(meta.decoderConfig.description);
    },
    error: (e) => { error = error || e; },
  });
  encoder.configure(codec.config);
  const n = channels[0].length, block = sampleRate; // a second at a time
  for (let at = 0; at < n; at += block) {
    const len = Math.min(block, n - at);
    const data = new Float32Array(len * channels.length);
    channels.forEach((c, i) => data.set(c.subarray(at, at + len), i * len));
    const frame = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: len, numberOfChannels: channels.length, timestamp: Math.round((at / sampleRate) * 1e6), data });
    encoder.encode(frame);
    frame.close();
  }
  await encoder.flush();
  encoder.close();
  if (error) throw error;
  if (!samples.length) throw new Error('The encoder gave no sound');
  if (codec.name === 'aac' && !description) throw new Error('The encoder gave no AAC setup');
  return { kind: 'audio', codec: codec.name, sampleRate, channels: channels.length, timescale: sampleRate, description, bitrate: codec.bitrate, samples };
}
