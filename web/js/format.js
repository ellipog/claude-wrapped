// Number, money, time and date formatting. Dates are read straight from the ISO string so the
// local time the importer wrote (Europe/Oslo) is what shows, whatever timezone the browser is in.

const NF0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const NF2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const has = (v) => isNum(v) && v > 0;
export const str = (v) => (typeof v === 'string' && v.trim() ? v : '');

export function full(n, digits = 0) {
  if (!isNum(n)) return '';
  return digits === 0 ? NF0.format(n) : digits === 1 ? NF1.format(n) : NF2.format(n);
}

const UNITS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

function sig3(v) {
  if (v >= 100) return String(Math.round(v));
  if (v >= 10) return (Math.round(v * 10) / 10).toFixed(1);
  return (Math.round(v * 100) / 100).toFixed(2);
}

// 32.3B, 258K, 1.47B, 812. Below 1000 the number is shown whole.
export function compact(n) {
  if (!isNum(n)) return '';
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  for (let i = 0; i < UNITS.length; i++) {
    const [size, suffix] = UNITS[i];
    if (a >= size) {
      let s = sig3(a / size);
      // 999.6K rounds to 1000K: move up a unit instead.
      if (s === '1000' && i > 0) return sign + '1.00' + UNITS[i - 1][1];
      return sign + s + suffix;
    }
  }
  if (a >= 100 || Number.isInteger(a)) return sign + String(Math.round(a));
  return sign + (a >= 10 ? a.toFixed(1) : a.toFixed(2)).replace(/\.?0+$/, '');
}

export function usd(n) {
  if (!isNum(n)) return '';
  const a = Math.abs(n);
  if (a >= 1000) return '$' + compact(n);
  if (a >= 100) return '$' + Math.round(n);
  return '$' + NF2.format(n);
}
export const usdFull = (n) => (isNum(n) ? '$' + NF2.format(n) : '');

export function pct(n, digits) {
  if (!isNum(n)) return '';
  const d = digits ?? (n >= 10 || Number.isInteger(n) ? (Number.isInteger(n) ? 0 : 1) : 2);
  return n.toFixed(d).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + '%';
}

export function plural(n, one, many) {
  return n === 1 ? one : many ?? one + 's';
}

// 1480 -> "1.48 s", 6420 -> "6.4 s", 598221 -> "9 min 58 s", 410 -> "410 ms"
export function ms(n) {
  if (!isNum(n)) return '';
  if (n < 1000) return Math.round(n) + ' ms';
  const s = n / 1000;
  if (s < 10) return s.toFixed(2).replace(/0$/, '') + ' s';
  if (s < 60) return s.toFixed(1).replace(/\.0$/, '') + ' s';
  const m = Math.floor(s / 60);
  const r = Math.round(s - m * 60);
  if (m < 60) return r ? `${m} min ${r} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m - h * 60} min`;
}

export function hoursText(h) {
  if (!isNum(h)) return '';
  if (h < 1) return Math.round(h * 60) + ' min';
  if (h < 100) return NF1.format(h) + ' h';
  return NF0.format(h) + ' h';
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const DAY_NAMES = DAYS;
export const DAY_SHORT = DAYS.map((d) => d.slice(0, 3));

// { y, m, d, hh, mm } or null. hh/mm are null for a bare date.
export function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(iso || '');
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], hh: m[4] == null ? null : +m[4], mm: m[5] == null ? null : +m[5] };
}

// Monday = 0
export function weekday(iso) {
  const p = parts(iso);
  if (!p) return null;
  return (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7;
}

export function dayNumber(iso) {
  const p = parts(iso);
  return p ? Math.round(Date.UTC(p.y, p.m - 1, p.d) / 864e5) : null;
}

// "1 Dec" or "1 December"
export function date(iso, long = false) {
  const p = parts(iso);
  if (!p) return '';
  const name = MONTHS[p.m - 1];
  return `${p.d} ${long ? name : name.slice(0, 3)}`;
}
export function dateYear(iso) {
  const p = parts(iso);
  return p ? `${date(iso)} ${p.y}` : '';
}
export function clock(iso) {
  const p = parts(iso);
  if (!p || p.hh == null) return '';
  return `${String(p.hh).padStart(2, '0')}:${String(p.mm).padStart(2, '0')}`;
}
export function dateTime(iso) {
  const c = clock(iso);
  return c ? `${date(iso)}, ${c}` : date(iso);
}
export const hourLabel = (h) => (isNum(h) ? String(h).padStart(2, '0') + ':00' : '');
export const monthName = (m) => MONTHS[m - 1] || '';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// "claude-opus-5-5" -> "Opus 5.5", using the labels in data.models when the id is known.
export function modelLabel(id, models) {
  if (!id) return '';
  const hit = (models || []).find((m) => m.model === id);
  if (hit?.label) return hit.label;
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(id);
  if (!m) return id;
  return m[1][0].toUpperCase() + m[1].slice(1) + ' ' + m[2] + (m[3] ? '.' + m[3] : '');
}
