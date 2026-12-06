// Which variant of a line shows. One number, the seed, decides every pick on the page, so the
// story, the share card and the exports all say the same thing.
//
// Each pool of lines has its own fixed shuffle, and the seed walks through it. A page load takes
// the seed after the last one (kept in sessionStorage), so a reload changes every line that has
// more than one variant and none comes back until the pool has been through. Moving between cards
// doesn't touch the seed.
//
//   ?seed=N   use that seed, for screenshots and tests
//   ?still    seed 5, unless ?seed says otherwise
const KEY = 'wrapped-seed';
const STILL = 5;
const SIZE = 2 ** 31;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function start() {
  let q = new URLSearchParams();
  try { q = new URLSearchParams(location.search); } catch { /* no page: a random seed */ }
  const given = q.get('seed');
  if (given) return { seed: /^\d+$/.test(given) ? Number(given) % SIZE : hash(given) % SIZE, fixed: true };
  if (q.has('still')) return { seed: STILL, fixed: true };
  let seed = Math.floor(Math.random() * SIZE);
  try {
    const last = sessionStorage.getItem(KEY);
    if (last && /^\d+$/.test(last)) seed = (Number(last) + 1) % SIZE;
    sessionStorage.setItem(KEY, String(seed));
  } catch { /* storage is off: a random seed per load */ }
  return { seed, fixed: false };
}

const state = start();

export const seed = () => state.seed;

// Tests walk the seeds without reloading the page.
export function setSeed(n) { state.seed = Math.abs(Math.trunc(n)) % SIZE; }

// The next seed, for a replay. A seed fixed by the URL stays.
export function reroll() {
  if (state.fixed) return;
  state.seed = (state.seed + 1) % SIZE;
  try { sessionStorage.setItem(KEY, String(state.seed)); } catch { /* storage is off */ }
}

// The order a pool is walked in: a shuffle of 0..n-1 that depends only on the pool's key and size.
const orders = new Map();
function order(key, n) {
  const id = `${n}:${key}`;
  let o = orders.get(id);
  if (o) return o;
  let x = hash(id) || 1;
  const next = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x; };
  o = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = next() % (i + 1); [o[i], o[j]] = [o[j], o[i]]; }
  orders.set(id, o);
  return o;
}

// One of `items` for the pool named `key`. '' when the pool is empty.
export function pick(key, items) {
  const n = items.length;
  if (n === 0) return '';
  return n === 1 ? items[0] : items[order(key, n)[state.seed % n]];
}
