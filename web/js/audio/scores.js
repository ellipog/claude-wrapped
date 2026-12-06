// Every sound in the story, written as notes for the instruments in voices.js. A score runs
// against the engine at the moment its event happens and in the key of the card on screen.
//
// S.note(instrument, hz, { at, vel, pan, room, hall, bend }): `at` in seconds after the event,
// `vel` in dB. S.deg(i) is scale degree i of the scene's key (0 the root, 5 the octave).
import { MOTIF, C4 } from './tuning.js';

const C2 = 64;

// Lays chord tones out low to high, a few milliseconds apart and spread a little across the field.
function strum(S, inst, notes, { at = 0, gap = 0.012, vel = 0, width = 0.3, drop = 0.4, ...rest } = {}) {
  notes.forEach((hz, i) => S.note(inst, hz, { at: at + i * gap, vel: vel - i * drop, pan: notes.length > 1 ? width * ((2 * i) / (notes.length - 1) - 1) : 0, ...rest }));
}

// The rows that land one after another climb the scale. Which steps they take depends on the card.
const STEPS = {
  projects: [5, 6, 7, 8],
  units: [5, 7, 8, 10],
  months: [5, 6, 8, 9, 10, 11, 13, 14, 15, 16, 18, 19],
};

export const SCORES = {
  // The motif, on the first card: one note for each thing that arrives (the year, the title, the
  // line), and the fourth left hanging.
  intro: {
    label: 'Intro motif', hall: 0.34, room: 0.1, trim: -1,
    play(S) {
      S.note('sub', C2, { vel: -5 });
      S.note('impact', C4, { vel: -10 });
      strum(S, 'glass', [128, 256], { vel: -9, gap: 0.008, width: 0.1 });
      [0, 0.33, 0.68, 1.03].forEach((at, i) => {
        S.note('pix', MOTIF[i] * 2, { at, vel: i === 3 ? 1 : 0, pan: [-0.22, 0.12, -0.06, 0.22][i] });
        S.note('glass', MOTIF[i] * 2, { at, vel: -2, pan: [0.15, -0.1, 0.1, -0.15][i] });
      });
      S.note('glass', MOTIF[3] * 4, { at: 1.58, vel: -15, pan: 0.3 });
      S.duck(0, 5, 1.3);
    },
  },

  // Turning sound on plays the motif fast; turning it off closes with a falling fifth.
  on: {
    label: 'Sound on', group: 'ui', calm: true, hall: 0.14, room: 0.14, trim: -3,
    play(S) {
      MOTIF.forEach((hz, i) => S.note('pix', hz * 2, { at: i * 0.085, vel: i === 3 ? 0 : -2, pan: -0.15 + 0.1 * i }));
      S.note('glass', MOTIF[3] * 2, { at: 0.255, vel: -6 });
    },
  },
  off: {
    label: 'Sound off', group: 'ui', calm: true, room: 0.1, trim: -5,
    play(S) { S.note('pix', 768, { vel: -1 }); S.note('pix', 512, { at: 0.075, vel: -3 }); },
  },

  // The wipes. `arg` is where across the stage the wipe starts, 0 to 1.
  next: { label: 'Wipe forward', group: 'ui', room: 0.1, trim: 0, play(S, x) { S.note('wipeUp', C4, { pan: pan(x) }); } },
  back: { label: 'Wipe back', group: 'ui', room: 0.1, trim: 0, play(S, x) { S.note('wipeDown', C4, { pan: pan(x) }); } },
  flip: { label: 'Wipe to a flat ground', room: 0.12, trim: 0, play(S) { S.note('wipeFlip', C4, {}); } },
  // With reduced motion there is no wipe, so a card change is one soft knock and the root.
  cut: {
    label: 'Card change, reduced motion', group: 'ui', calm: true, room: 0.12, trim: -5,
    play(S) { S.note('clack', C4 * S.rate, { vel: -4 }); S.note('pix', S.deg(5), { vel: -3 }); },
  },

  // A new colour ramp: the pad swells in on the new root and its fifth.
  arrive: {
    label: 'New scene', hall: 0.2, room: 0.15, trim: -7,
    play(S) { S.note('pad', S.deg(0), { vel: 0 }); S.note('pad', S.deg(3), { at: 0.03, vel: -5, pan: 0.15 }); S.note('pad', S.deg(-5), { vel: -7 }); S.note('glass', S.deg(5), { at: 0.07, vel: -14, pan: -0.15 }); },
  },

  // A number counting up. `arg` is how far through the count is, 0 to 1. Grains start slow, speed
  // up, and then follow the digits as they settle; the pitch climbs the whole way.
  tick: {
    label: 'Count grain', room: 0.1, trim: -2, every: (r) => 0.042 + 0.058 * Math.max(0, 1 - r / 0.45) ** 1.5,
    play(S, r = 0) {
      const p = Math.max(0, Math.min(1, r));
      S.note('tick', S.deg(5 + Math.floor(6 * p ** 0.8)), { vel: -6 + 5 * p + (S.rnd() - 0.5) * 2.4, pan: (S.rnd() - 0.5) * 0.3 });
    },
  },
  // The run-up into the final hit: seven grains up the scale, each gap shorter than the last.
  rise: {
    label: 'Count run-up', room: 0.12, trim: -2,
    play(S) { [0, 0.068, 0.126, 0.175, 0.216, 0.25, 0.277].forEach((at, i) => S.note('tick', S.deg(3 + i), { at, vel: -9 + i, pan: -0.25 + i * 0.08 })); },
  },
  // Where the count lands: root, fifth and octave, with the key's third on top.
  sum: {
    label: 'Count lands', room: 0.22, hall: 0.12, trim: -3,
    play(S) {
      S.note('sub', S.root / 4, { vel: -7 });
      S.note('clack', C4 * S.rate, { vel: -9 });
      strum(S, 'glass', [S.deg(5), S.deg(8), S.deg(10), S.deg(10 + S.third)], { vel: -2, gap: 0.008, drop: 1.4 });
      S.note('pix', S.deg(10), { vel: -6 });
      S.note('pix', S.deg(15), { at: 0.016, vel: -15, pan: 0.2 });
      S.duck(0, 4, 0.3);
    },
  },

  // A hero slamming down: the thump on the root, dust, and a bare fifth.
  slam: {
    label: 'Slam', room: 0.2, hall: 0.06, trim: -2,
    play(S) {
      S.note('sub', S.root / 4, { vel: -3 });
      S.note('impact', C4, { vel: -3 });
      S.note('clack', C4 * S.rate, { vel: -7 });
      strum(S, 'pix', [S.deg(0), S.deg(3), S.deg(5)], { vel: -1, gap: 0.004, width: 0.2, drop: 0.8 });
      strum(S, 'glass', [S.deg(-5), S.deg(0)], { vel: -6, gap: 0.006, width: 0.1 });
      S.duck(0, 5, 0.4);
    },
  },
  // A reveal on a flat ground: the slam, and the scene's full chord opening upward from it.
  reveal: {
    label: 'Reveal', room: 0.16, hall: 0.3, trim: -2, soft: 'revealSoft',
    play(S) {
      const T = S.third;
      S.note('sub', S.root / 4, { vel: -3 });
      S.note('impact', C4, { vel: -6 });
      S.note('air', C4, { vel: -13 });
      strum(S, 'glass', [S.deg(-5), S.deg(0), S.deg(3), S.deg(5), S.deg(5 + T), S.deg(8), S.deg(10)], { vel: -2, gap: 0.014, drop: -0.25, width: 0.35 });
      strum(S, 'pix', [S.deg(5), S.deg(10 + T)], { vel: -8, gap: 0.07, width: 0.15 });
      S.duck(0, 7, 0.7);
    },
  },
  revealSoft: {
    label: 'Reveal, reduced motion', calm: true, room: 0.2, hall: 0.2, trim: -8,
    play(S) { strum(S, 'glass', [S.deg(0), S.deg(3), S.deg(5 + S.third)], { vel: -2, gap: 0.02 }); },
  },

  // The guess. Right runs up into the reveal and rings on above it. Wrong is the one sound in the
  // story that leaves the scale: a note a semitone under the third, sagging, which the reveal's
  // chord then puts right.
  right: {
    label: 'Guess: right', calm: true, room: 0.15, hall: 0.25, trim: -2,
    play(S) {
      const T = S.third;
      [[0, 8], [0.06, 10], [0.12, 10 + T]].forEach(([at, d], i) => S.note('pix', S.deg(d), { at, vel: -5 + i, pan: -0.2 + 0.2 * i }));
      S.note('glass', S.deg(13), { at: 0.32, vel: -8, pan: 0.3 });
      S.note('glass', S.deg(15), { at: 0.44, vel: -9, pan: -0.3 });
    },
  },
  wrong: {
    label: 'Guess: wrong', calm: true, room: 0.14, trim: -3,
    play(S) {
      S.note('dull', S.root * 2 * (S.key.minor ? 16 / 15 : 6 / 5), { vel: 0, bend: [-70, 0.2] });
      S.note('clack', C4 * S.rate * 0.7, { vel: -7 });
    },
  },

  // Things that land one by one.
  step: {
    label: 'Row lands', room: 0.16, trim: -2.5, human: true,
    play(S) {
      const n = S.count('step'), line = STEPS[S.card];
      const d = line ? line[Math.min(n, line.length - 1)] : 5 + n;
      S.note('pix', S.deg(d), { vel: 0, pan: -0.1 });
      S.note('clack', C4 * S.rate, { vel: -9, pan: 0.1 });
    },
  },
  plate: {
    label: 'Plate drops', room: 0.2, hall: 0.1, trim: -2, human: true,
    play(S) {
      const n = S.count('plate');
      S.note('clack', C4 * S.rate * 0.8, { vel: -3 });
      S.note('sub', S.root / 4, { vel: -11 });
      S.note('glass', S.deg([0, 3, 5, 8][Math.min(n, 3)]), { vel: -1, pan: [-0.15, 0.15, 0, 0.1][Math.min(n, 3)] });
    },
  },
  node: {
    label: 'Timeline node', room: 0.14, hall: 0.14, trim: -7, human: true,
    play(S) { const d = 5 + S.count('node'); S.note('glass', S.deg(d), { vel: 0 }); S.note('tick', S.deg(d), { vel: -4 }); },
  },
  // The four letters of the type lock in on the four notes of the motif.
  letter: {
    label: 'Type letter locks', room: 0.18, hall: 0.12, trim: -3,
    play(S) {
      const n = Math.min(3, S.count('letter'));
      S.note('clack', C4, { vel: -4 });
      S.note('sub', C2, { vel: -12 });
      S.note('pix', MOTIF[n] * 2, { vel: 0, pan: -0.24 + 0.16 * n });
      S.note('glass', MOTIF[n] * 2, { vel: -6, pan: 0.24 - 0.16 * n });
    },
  },

  // A single high point: the fifth, two octaves up.
  peak: {
    label: 'Peak', room: 0.14, hall: 0.2, trim: -4,
    play(S) { S.note('glass', S.deg(13), { vel: 0 }); S.note('pix', S.deg(13), { vel: -9 }); S.note('sub', S.root / 4, { vel: -12 }); },
  },
  // The same point, once for each of the three blinks of the heatmap's loudest cell.
  blink: {
    label: 'Peak blinks', room: 0.14, hall: 0.2, trim: -5,
    play(S) { [0, 0.9, 1.8].forEach((at, i) => { S.note('glass', S.deg(13), { at, vel: -i * 6 }); S.note('pix', S.deg(13), { at, vel: -9 - i * 6, pan: 0.2 - 0.2 * i }); }); },
  },
  // The heatmap filling row by row: twelve grains down the scale.
  scan: {
    label: 'Rows scan', room: 0.12, hall: 0.08, trim: -4,
    play(S) { for (let i = 0; i < 12; i++) S.note('tick', S.deg(15 - i), { at: (i * 1.1) / 12, vel: -2 + i * 0.25, pan: (i % 2 ? 0.15 : -0.15) }); },
  },

  // The biggest moment. The thump and a wide C chord that is built as the card is: the root with
  // the code, then the motif's hanging D as the name drops in, the third with the blurb, the fifth
  // and the octave with the axes. The D that was left open now sits inside the chord.
  type: {
    label: 'Type reveal', room: 0.1, hall: 0.42, trim: 2, soft: 'typeSoft',
    play(S) {
      S.count('type');
      S.note('sub', C2, { vel: 1 });
      S.note('impact', C4, { vel: -5 });
      S.note('air', C4, { vel: -7 });
      S.note('clack', C4, { vel: -8 });
      strum(S, 'glass', [128, 256, 384], { vel: -3, gap: 0.01, drop: -0.5, width: 0.2 });
      strum(S, 'pix', [256, 384, 512], { vel: -5, gap: 0.005, width: 0.25, drop: 0.5 });
      [[0.42, 576, -1], [0.64, 640, -1.5], [0.86, 768, -2], [0.875, 1024, -4]].forEach(([at, hz, vel], i) => {
        S.note('glass', hz, { at, vel, pan: [-0.3, 0.3, -0.15, 0.15][i] });
        S.note('pix', hz, { at, vel: vel - 7, pan: [0.3, -0.3, 0.15, -0.15][i] });
      });
      S.duck(0, 8, 2.6);
    },
  },
  // The four axes settle on the four notes of the motif, fast. After the last, it steps up to the
  // third and stays there, and the top of the chord glitters out.
  axis: {
    label: 'Type axis settles', room: 0.12, hall: 0.36, trim: 0,
    play(S) {
      const n = Math.min(3, S.count('axis'));
      S.note('pix', MOTIF[n] * 2, { vel: -4 + n, pan: [-0.25, 0.25, -0.1, 0.1][n] });
      S.note('glass', MOTIF[n] * 2, { vel: -6 + n, pan: [0.2, -0.2, 0.1, -0.1][n] });
      if (n < 3) return;
      S.note('pix', 1280, { at: 0.17, vel: -1 });
      S.note('glass', 1280, { at: 0.17, vel: 0 });
      strum(S, 'glass', [256, 384, 640], { at: 0.17, vel: -6, gap: 0.012 });
      [1536, 1024, 2048, 1280, 1706.667, 1152, 2048].forEach((hz, i) => S.note('glass', hz, { at: 0.5 + i * 0.17 + S.rnd() * 0.04, vel: -12 - i * 1.4, pan: i % 2 ? 0.5 : -0.5 }));
      S.duck(0, 5, 1.2);
    },
  },
  // Before the reveal every undecided letter flickers between two candidates, and so does the
  // sound: the note the next letter will lock on, and the one beside it.
  flicker: {
    label: 'Type letters flicker', room: 0.1, trim: 1,
    play(S) {
      const n = Math.min(3, S.peek('letter')), i = S.count('flicker');
      S.note('tick', MOTIF[n] * 2 * (i % 2 ? [9 / 8, 9 / 10, 10 / 9, 8 / 9][n] : 1), { vel: -3 + n, pan: i % 2 ? 0.2 : -0.2 });
    },
  },
  typeSoft: {
    label: 'Type reveal, reduced motion', calm: true, room: 0.15, hall: 0.3, trim: -6,
    play(S) { strum(S, 'glass', [128, 256, 384, 576, 640], { vel: -2, gap: 0.03 }); S.note('glass', 1280, { at: 0.3, vel: -4 }); },
  },

  // The share card: the motif once more, slower, and it finally steps home to C.
  outro: {
    label: 'Outro', room: 0.1, hall: 0.4, trim: -2,
    play(S) {
      [0, 0.3, 0.6, 0.9].forEach((at, i) => { S.note('glass', MOTIF[i] * 2, { at, vel: -3, pan: [-0.2, 0.1, -0.1, 0.2][i] }); S.note('pix', MOTIF[i] * 2, { at, vel: -10 }); });
      S.note('glass', 1024, { at: 1.3, vel: -1 });
      S.note('pix', 1024, { at: 1.3, vel: -9 });
      strum(S, 'glass', [128, 192, 320, 512], { at: 1.3, vel: -3, gap: 0.03, drop: 0.5 });
      S.note('sub', C2, { at: 1.3, vel: -8 });
      S.note('pad', 128, { at: 1.3, vel: -5 });
      S.note('glass', 2048, { at: 2.2, vel: -17, pan: 0.25 });
      S.duck(0, 4, 2.2);
    },
  },
  // The last card: C, its fifth and its octave, slowly.
  door: {
    label: 'Door', room: 0.1, hall: 0.4, trim: -6,
    play(S) { strum(S, 'glass', [256, 384, 512], { vel: -1, gap: 0.18, drop: 0.5, width: 0.2 }); S.note('pad', 128, { vel: -3 }); },
  },

  // Small controls.
  pause: {
    label: 'Pause', group: 'ui', calm: true, room: 0.12, trim: -6,
    play(S) { S.note('pix', S.deg(8), { vel: -1 }); S.note('pix', S.deg(5), { at: 0.07, vel: -2 }); S.note('clack', C4 * S.rate * 0.8, { at: 0.07, vel: -8 }); },
  },
  resume: {
    label: 'Resume', group: 'ui', calm: true, room: 0.12, trim: -6,
    play(S) { S.note('pix', S.deg(5), { vel: -2 }); S.note('pix', S.deg(8), { at: 0.07, vel: -1 }); S.note('clack', C4 * S.rate * 1.25, { vel: -9 }); },
  },
  hold: { label: 'Hold', group: 'ui', room: 0.1, trim: -12, play(S) { S.note('clack', C4 * S.rate * 0.75, {}); } },
  release: { label: 'Release', group: 'ui', room: 0.1, trim: -9, play(S) { S.note('clack', C4 * S.rate * 1.3, {}); } },
  swatch: {
    label: 'Colourway', group: 'ui', calm: true, room: 0.14, trim: -9,
    play(S) { const d = [5, 7, 8, 10][S.count('swatch') % 4]; S.note('pix', S.deg(d), {}); S.note('tick', S.deg(d), { vel: -3 }); },
  },
  save: {
    label: 'Save', group: 'ui', calm: true, room: 0.16, hall: 0.1, trim: -5,
    play(S) {
      S.note('clack', C4 * 1.2, { vel: -3 }); S.note('clack', C4 * 0.9, { at: 0.055, vel: -5 });
      S.note('pix', S.deg(8), { at: 0.03, vel: -3 }); S.note('pix', S.deg(10), { at: 0.11, vel: -1 });
    },
  },
};

function pan(x) { return typeof x === 'number' ? Math.max(-1, Math.min(1, (x - 0.5) * 0.7)) : 0; }

// Sounds a card plays by arriving, in seconds after it mounts.
export const CUES = { share: ['outro', 0.3], door: ['door', 0.3] };

// Names from before this file, and names that mean something else on a particular card.
// `counts` is how many times each sound has played on this card.
export function resolve(name, card, arg, counts) {
  if (card === 'type') {
    if (name === 'land') return 'letter';
    if (name === 'reveal') return 'type';
    if (name === 'tick' && typeof arg !== 'number') return counts.type ? 'axis' : 'flicker';
  }
  if (name === 'land') return 'step';
  if (name === 'tick' && typeof arg !== 'number') return card === 'firsts' ? 'node' : 'swatch';
  if (name === 'right' && card !== 'model') return 'save';
  return name;
}
