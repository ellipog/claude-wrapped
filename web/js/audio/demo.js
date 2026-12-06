// Whole cards as lists of sound events, at the times web/js/cards.js and web/js/type.js fire them:
// [seconds after the card's clock starts, name, argument]. The sound lab plays them and
// tools/sound renders them. `beats` are the milliseconds at which a hit has to land.
// The numbers are the sample story's.
import { compact, full, pct, usd, ms } from '../format.js';

// A number counting up, the way anim.js's ticker fires: a tick whenever the text changes, on an
// ease-out, the run-up 300 ms before the end and the landing on it.
export function count(at, dur, value, fmt) {
  const out = [];
  let last = '';
  for (let t = 0; t <= dur; t += 1000 / 60) {
    const raw = t / dur, text = fmt(raw >= 1 ? value : value * (1 - 2 ** (-10 * raw)));
    if (text !== last) { last = text; if (raw > 0 && raw < 1) out.push([(at + t) / 1000, 'tick', raw]); }
  }
  out.push([(at + dur - 300) / 1000, 'rise'], [(at + dur) / 1000, 'sum']);
  return out.sort((a, b) => a[0] - b[0]);
}

const every = (n, from, gap, name) => Array.from({ length: n }, (_, i) => [from + i * gap, name]);

export const CARDS = [
  { id: 'intro', label: 'Intro', ramp: 'slick', list: [[0.12, 'intro']], beats: [120, 450, 800, 1150] },
  { id: 'tokens', label: 'Tokens', ramp: 'aurora', list: count(350, 1700, 32.3e9, compact), beats: [2050] },
  { id: 'model', label: 'Model, right', ramp: 'bloom', file: 'model-right', list: [[0, 'right'], [0, 'flip'], [0.14, 'reveal']], beats: [0, 140] },
  { id: 'model', label: 'Model, wrong', ramp: 'bloom', file: 'model-wrong', list: [[0, 'wrong'], [0, 'flip'], [0.14, 'reveal']], beats: [0, 140] },
  { id: 'week', label: 'Week', ramp: 'ice', list: [[0.35, 'scan'], [1.5, 'blink']], beats: [1500, 2400, 3300] },
  { id: 'day', label: 'Biggest day', ramp: 'ember', list: [[0.26, 'slam'], [1.85, 'peak']], beats: [260, 1850] },
  { id: 'streak', label: 'Streak', ramp: 'ember', list: count(350, 1100, 23, (v) => String(Math.round(v))), beats: [1450] },
  { id: 'projects', label: 'Projects', ramp: 'aurora', list: [...every(4, 0.45, 0.52, 'step'), [2.53, 'slam']], beats: [450, 970, 1490, 2010, 2530] },
  { id: 'files', label: 'Files', ramp: 'aurora', list: count(350, 1100, 812, (v) => full(Math.round(v))), beats: [1450] },
  { id: 'records', label: 'Records', ramp: 'slick', list: every(3, 0.5, 0.9, 'plate'), beats: [500, 1400, 2300] },
  { id: 'units', label: 'Other units', ramp: 'bloom', list: every(4, 0.45, 1.1, 'step'), beats: [450, 1550, 2650, 3750] },
  { id: 'cache', label: 'Cache', ramp: 'ice', list: count(350, 1300, 0.934, (v) => pct(v, 1)), beats: [1650] },
  { id: 'value', label: 'Value', ramp: 'ember', list: [...count(350, 1500, 35600, usd), [4.3, 'flip'], [4.44, 'reveal']], beats: [1850, 4440] },
  { id: 'speed', label: 'Speed', ramp: 'ice', list: count(350, 1100, 1480, ms), beats: [1450] },
  { id: 'months', label: 'Months', ramp: 'bloom', list: every(3, 0.5, 0.309, 'step'), beats: [500, 809, 1118] },
  { id: 'firsts', label: 'Firsts', ramp: 'ice', list: every(6, 0.7, 0.52, 'node'), beats: [700, 1220, 1740, 2260, 2780, 3300] },
  // The type card under the names type.js sends: a tick for each flicker, a land for each lock,
  // the reveal, and a tick as each axis settles.
  {
    id: 'type', label: 'Your type', ramp: 'slick',
    list: [...every(25, 0.11, 0.11, 'tick'), ...every(4, 1, 0.6, 'land'), [3.9, 'flip'], [4.04, 'reveal'], ...every(4, 5.78, 0.14, 'tick')].sort((a, b) => a[0] - b[0]),
    beats: [1000, 1600, 2200, 2800, 4040, 5780, 5920, 6060, 6200],
  },
  { id: 'share', label: 'Share', ramp: 'slick', list: [[0.3, 'outro']], beats: [300, 600, 900, 1200, 1600] },
  { id: 'door', label: 'Door', ramp: 'slick', list: [[0.3, 'door']], beats: [300] },
];
