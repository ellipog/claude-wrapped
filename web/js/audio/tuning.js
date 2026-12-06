// Tuning. C is 256 Hz, so every C is a power of two. Intervals are five-limit just ratios taken
// from each scene's own root, so every chord in every scene is beatless.

export const C4 = 256;

const MAJOR = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
const MINOR = [1, 6 / 5, 4 / 3, 3 / 2, 9 / 5];

// One five-note scale per colour ramp, all drawn from C lydian. `root` sits between G3 and E4.
export const KEYS = {
  slick: { name: 'C', root: C4, mode: MAJOR, minor: false },
  aurora: { name: 'G', root: (C4 * 3) / 4, mode: MAJOR, minor: false },
  bloom: { name: 'D', root: (C4 * 9) / 8, mode: MAJOR, minor: false },
  ice: { name: 'A minor', root: (C4 * 5) / 6, mode: MINOR, minor: true },
  ember: { name: 'E minor', root: (C4 * 5) / 4, mode: MINOR, minor: true },
};
export const RAMPS = Object.keys(KEYS);
export const keyOf = (ramp) => KEYS[ramp] || KEYS.slick;

// Scale degree i of a key in Hz. 0 is the root, 5 the octave, negative numbers go below.
export function deg(key, i) {
  const o = Math.floor(i / 5);
  return key.root * key.mode[i - o * 5] * 2 ** o;
}

// How fast to play a sample made in C so that it sounds in `key`.
export const rateOf = (key) => key.root / C4;

// The 2 x 2 Bayer matrix read row by row is 0 2 3 1. As degrees of C major pentatonic that is
// C E G D: the motif, with the D taken up an octave so the line keeps rising. It ends on the
// second, which hangs until something answers it.
export const BAYER2 = [0, 2, 3, 1];
export const MOTIF = BAYER2.map((d, i) => deg(KEYS.slick, d) * (i === 3 ? 2 : 1));

// The order a row of eight dither thresholds fills in: steps that sound first are spread widest.
export const BAYER8 = [0, 4, 2, 6, 1, 5, 3, 7];
