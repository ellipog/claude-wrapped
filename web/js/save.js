// Saving from the story. The row under the stage saves the card that is showing with one press:
// Picture, GIF or Video. "More" opens the sheet, where any set of cards can be picked, as separate
// files or as one GIF or video of the cards in order. Files are downloaded (several as a zip); on
// a touch screen that can share files they go to the share sheet instead.
import { KINDS, HOLDS, X_LIMIT, exportSet, estimate, describe, thumb, canVideo, videoHow, bundle, canShare, download, share } from './export.js';
import { canSound } from './audio.js';
import { Px, RAMPS, C, cellCss } from './dither.js';
import { sound } from './sound.js';
import { esc } from './format.js';

const ICONS = {
  png: [[1, 1, 7, 1], [1, 7, 7, 1], [1, 2, 1, 5], [7, 2, 1, 5], [5, 3, 1, 1], [3, 4, 1, 1], [2, 5, 3, 1], [5, 5, 1, 1], [2, 6, 5, 1]],
  gif: [[3, 1, 5, 1], [3, 2, 1, 1], [7, 2, 1, 4], [6, 5, 1, 1], [1, 3, 5, 1], [1, 7, 5, 1], [1, 4, 1, 3], [5, 4, 1, 3]],
  video: [[1, 1, 7, 1], [1, 7, 7, 1], [1, 2, 1, 5], [7, 2, 1, 5], [3, 3, 1, 3], [4, 4, 1, 1]],
  more: [[1, 1, 3, 3], [5, 1, 3, 3], [1, 5, 3, 3], [5, 5, 3, 3]],
  share: [[4, 1, 4, 1], [7, 2, 1, 3], [6, 2, 1, 1], [5, 3, 1, 1], [4, 4, 1, 1], [1, 3, 1, 5], [2, 3, 1, 1], [2, 7, 5, 1], [6, 6, 1, 1]],
  down: [[4, 1, 1, 4], [2, 4, 5, 1], [3, 5, 3, 1], [4, 6, 1, 1], [1, 8, 7, 1]],
  stop: [[1, 1, 1, 1], [2, 2, 1, 1], [3, 3, 1, 1], [4, 4, 1, 1], [5, 5, 1, 1], [6, 6, 1, 1], [7, 7, 1, 1], [7, 1, 1, 1], [6, 2, 1, 1], [5, 3, 1, 1], [3, 5, 1, 1], [2, 6, 1, 1], [1, 7, 1, 1]],
  tick: [[1, 4, 1, 1], [2, 5, 1, 1], [3, 6, 1, 1], [4, 5, 1, 1], [5, 4, 1, 1], [6, 3, 1, 1], [7, 2, 1, 1]],
  less: [[2, 4, 5, 1]],
  longer: [[2, 4, 5, 1], [4, 2, 1, 5]],
};
export const saveIcon = (name, size = 18) => `<svg viewBox="0 0 9 9" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${ICONS[name].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</svg>`;
const button = (attrs, icon, label, cls = '') => `<button type="button" class="save__b ${cls}" ${attrs}>${saveIcon(icon)}${label ? `<span>${label}</span>` : ''}</button>`;

// Touch screens that can share these files get the share sheet; everything else downloads.
const sheetFor = (files) => window.matchMedia('(pointer: coarse)').matches && canShare(files);

const clockText = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const holdText = (ms) => `+${Math.round(ms / 1000)} s`;
const LAST = [0, 1000, 2000, 3000, 5000]; // what the last card can be held for with one press
const sizeText = (b) => (b >= 1e6 ? `${(b / 1e6).toFixed(b >= 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

// A dithered progress bar in the card's ramp. Returns the function that moves it.
function meter(bar, n, ramp) {
  const px = new Px(Math.max(8, Math.floor(bar.clientWidth / cellCss())), 3);
  const pal = (RAMPS[ramp] || RAMPS.slick).slice(1);
  bar.replaceChildren(px.canvas);
  return (p) => {
    const len = Math.round(px.cols * Math.min(1, p));
    px.clear().rect(0, 0, px.cols, 3, C.line);
    if (len > 0) px.dither(0, 0, len, 3, (x) => 0.38 + (0.62 * x * len) / px.cols, pal);
    px.flush();
    n.textContent = `${Math.round(Math.min(1, p) * 100)}%`;
    bar.setAttribute('aria-valuenow', String(Math.round(Math.min(1, p) * 100)));
  };
}
const METER = '<span class="save__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></span><span class="save__n">0%</span>';

// Downloads the files (several as one zip), or opens the share sheet on a phone. Resolves to
// true when they are handed over, false when they wait for a press (see Ready below).
async function handOver(files, zipName) {
  if (sheetFor(files)) return (await share(files)) === 'shared';
  download(files.length > 1 ? await bundle(files, zipName) : files[0]);
  return true;
}
// What is shown when files wait: the share sheet was closed, or the browser wanted a fresh tap.
const READY = `${button('data-act="share"', 'share', 'Share')}${button('data-act="down"', 'down', 'Save')}`;

export class SaveRow {
  // card(): the card on screen. cards(): every card. env(): what the exporter needs to mount a
  // card as the story does. onBusy(bool): the story stops and starts its clock.
  constructor({ card, cards, env, onBusy }) {
    Object.assign(this, { card, cards, env, onBusy });
    this.el = document.createElement('div');
    this.el.className = 'save';
    this.video = false;
    this.job = null;
    this.files = null;
    this.sheet = null;
    this.idle();
    canVideo().then((ok) => { this.video = ok; if (!this.job && !this.files) this.idle(); }, () => {});
    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.kind) this.start(b.dataset.kind);
      else if (b.dataset.act === 'more') this.more();
      else if (b.dataset.act === 'stop') this.cancel();
      else if (b.dataset.act === 'share') this.send();
      else if (b.dataset.act === 'down') { this.keep(); this.idle(); }
      else if (b.dataset.act === 'close') this.idle();
    });
  }

  get busy() { return !!this.job; }
  // True while the sheet is up: the story must not take keys or move.
  get open() { return !!this.sheet?.open; }

  zipName() { return `claude-wrapped${this.env().data.meta?.year ? `-${this.env().data.meta.year}` : ''}-cards.zip`; }

  idle(focus) {
    this.files = null;
    const kinds = Object.keys(KINDS).filter((k) => k !== 'video' || this.video);
    this.el.dataset.state = 'idle';
    this.el.innerHTML = `<span class="save__t">Save</span>${kinds.map((k) => button(`data-kind="${k}"`, k, KINDS[k].label)).join('')}${button('data-act="more" aria-haspopup="dialog"', 'more', 'More', 'save__x save__more')}`;
    if (focus) this.el.querySelector(focus)?.focus();
  }

  // The sheet: every card, every format.
  more(preset) {
    if (this.job) return;
    if (!this.sheet) this.sheet = new SaveSheet(this);
    this.sheet.show(preset);
  }

  async start(kind) {
    if (this.job) return;
    const card = this.card(), env = this.env();
    if (!card) return;
    const hadFocus = this.el.contains(document.activeElement);
    // A card with a question: without the viewer's answer there is nothing to play, so ask.
    if (kind !== 'png' && !env.guesses[card.id] && (await describe(env, card)).guesses.length) { this.more({ ids: [card.id], kind }); return; }
    const job = this.job = { kind, stop: new AbortController() };
    this.onBusy(true);
    this.el.dataset.state = 'busy';
    // The picture takes a moment; the others get a bar and a way out.
    if (kind === 'png') {
      this.el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    } else {
      this.el.innerHTML = `<span class="save__t">${KINDS[kind].label}</span>${METER}${button('data-act="stop"', 'stop', 'Cancel')}`;
      if (hadFocus) this.el.querySelector('[data-act="stop"]').focus();
      job.progress = meter(this.el.querySelector('.save__bar'), this.el.querySelector('.save__n'), card.ramp);
      job.progress(0);
    }
    let files = null;
    try {
      // A card saved on its own stays up a little longer once it has settled.
      files = await exportSet(env, { cards: [card], kind, holds: { [card.id]: HOLDS.each }, sound: kind === 'video' && sound.on && (await canSound((await videoHow())?.live)) }, { onProgress: job.progress, signal: job.stop.signal });
    } catch (err) {
      if (err?.name !== 'AbortError') { console.error(err); this.fail(KINDS[kind].label, hadFocus); }
    }
    this.job = null;
    this.onBusy(false);
    const back = hadFocus && `[data-kind="${kind}"]`;
    if (!files) { if (this.el.dataset.state !== 'failed') this.idle(back); return; }
    sound.play('right');
    this.files = files;
    this.label = KINDS[kind].label;
    if (await handOver(files, this.zipName())) this.idle(back); else this.ready(hadFocus);
  }

  ready(focus) {
    this.el.dataset.state = 'ready';
    this.el.innerHTML = `<span class="save__t">${this.label}</span>${READY}${button('data-act="close" aria-label="Close"', 'stop', '', 'save__x')}`;
    if (focus) this.el.querySelector('[data-act="share"]').focus();
  }

  async send() {
    const files = this.files;
    const ok = (await share(files)) === 'shared';
    if (ok && this.files === files) this.idle();
  }

  async keep() {
    const files = this.files;
    download(files.length > 1 ? await bundle(files, this.zipName()) : files[0]);
  }

  fail(label, focus) {
    this.el.dataset.state = 'failed';
    this.el.innerHTML = `<span class="save__t">${label} failed</span>${button('data-act="close" aria-label="Close"', 'stop', '', 'save__x')}`;
    if (focus) this.el.querySelector('button').focus();
  }

  cancel() { this.job?.stop.abort(); this.sheet?.cancel(); }
}

// The sheet. Cards as small pictures to tick, the format, one file or many, and what it comes to.
class SaveSheet {
  constructor(row) {
    this.row = row;
    this.el = document.createElement('dialog');
    this.el.className = 'sheet';
    this.el.setAttribute('aria-label', 'Save cards');
    document.body.append(this.el);
    this.picked = new Set();
    this.kind = 'png';
    this.combined = false;
    this.small = false;
    this.sound = false;
    this.guess = {};
    this.held = {}; // card id -> the extra ms asked for on that card's own stepper
    this.endHold = null; // the extra ms for the card that ends a file, once it has been chosen
    this.info = new Map(); // card id -> { ms, guesses }
    this.thumbs = new Map();
    this.job = null;
    this.files = null;
    this.token = 0;
    this.el.addEventListener('click', (e) => this.click(e));
    // Esc stops a save that is running before it closes the sheet.
    this.el.addEventListener('cancel', (e) => { if (this.job) { e.preventDefault(); this.cancel(); } });
    this.el.addEventListener('close', () => this.closed());
    this.el.addEventListener('keydown', (e) => e.stopPropagation());
  }

  get open() { return this.el.open; }

  async show({ ids, kind } = {}) {
    const row = this.row, cards = row.cards(), env = row.env(), here = row.card();
    this.cards = cards;
    this.env = env;
    this.video = await canVideo();
    this.canSound = this.video && (await canSound((await videoHow())?.live));
    this.sound = this.canSound && sound.on;
    this.picked = new Set(ids || [here.id]);
    if (kind) this.kind = kind;
    if (this.kind === 'video' && !this.video) this.kind = 'gif';
    this.guess = { ...env.guesses };
    this.files = null;
    this.build();
    row.onBusy(true);
    if (this.el.showModal) this.el.showModal(); else this.el.setAttribute('open', '');
    this.el.querySelector(`[data-card="${here.id}"]`)?.scrollIntoView({ block: 'nearest' });
    this.refresh();
    this.fill(here);
  }

  closed() {
    this.cancel();
    this.token++;
    this.row.onBusy(this.row.busy);
  }

  close() { if (this.el.close) this.el.close(); else { this.el.removeAttribute('open'); this.closed(); } }

  build() {
    const radio = (name, value, label, on) => `<button type="button" role="radio" aria-checked="${on}" data-${name}="${esc(value)}">${esc(label)}</button>`;
    this.el.innerHTML = `
      <header class="sheet__head"><h2>Save</h2><button class="ic" type="button" data-act="close" aria-label="Close">${saveIcon('stop', 27)}</button></header>
      <div class="sheet__body">
        <div class="sheet__row"><h3>Cards</h3><div class="switch">
          <button type="button" data-set="all">All</button><button type="button" data-set="none">None</button><button type="button" data-set="this">This one</button>
        </div></div>
        <ol class="thumbs">${this.cards.map((c) => `<li>
          <button type="button" class="thumb" role="checkbox" aria-checked="false" data-card="${c.id}"><span class="thumb__pic"><i>${saveIcon('tick', 15)}</i></span><span class="thumb__name">${esc(c.title)}</span></button>
          <span class="hold" role="group" aria-label="Hold ${esc(c.title)}" hidden><button type="button" data-hold="-1" data-for="${c.id}" aria-label="Shorter">${saveIcon('less', 9)}</button><output></output><button type="button" data-hold="1" data-for="${c.id}" aria-label="Longer">${saveIcon('longer', 9)}</button></span>
        </li>`).join('')}</ol>
        <div class="sheet__row"><h3>Format</h3><div class="switch" role="radiogroup" aria-label="Format">
          ${Object.keys(KINDS).filter((k) => k !== 'video' || this.video).map((k) => radio('kind', k, KINDS[k].label, false)).join('')}
        </div></div>
        <div class="sheet__row" data-row="as"><h3>As</h3><div class="switch" role="radiogroup" aria-label="As">${radio('as', 'each', 'A file each', false)}${radio('as', 'one', 'One file', false)}</div></div>
        <div class="sheet__row" data-row="size"><h3>Size</h3><div class="switch" role="radiogroup" aria-label="Size">${radio('size', 'full', '1080 × 1920', false)}${radio('size', 'small', '540 × 960', false)}</div></div>
        <div class="sheet__row" data-row="sound"><h3>Sound</h3><div class="switch" role="radiogroup" aria-label="Sound">${radio('sound', 'on', 'On', false)}${radio('sound', 'off', 'Off', false)}</div></div>
        <div class="sheet__row" data-row="last"><h3>Hold last</h3><div class="switch" role="radiogroup" aria-label="Hold the last card">${LAST.map((ms) => radio('last', ms, holdText(ms), false)).join('')}</div></div>
        <div data-row="guess"></div>
      </div>
      <footer class="sheet__foot"></footer>`;
    for (const [id, canvas] of this.thumbs) this.el.querySelector(`[data-card="${id}"] .thumb__pic`)?.prepend(canvas);
  }

  what() {
    const cards = this.cards.filter((c) => this.picked.has(c.id));
    const combined = this.combined && this.kind !== 'png' && cards.length > 1;
    const holds = {};
    if (this.kind !== 'png') for (const c of cards) holds[c.id] = this.holdFor(c, cards, combined);
    return { cards, kind: this.kind, combined, holds, sound: this.kind === 'video' && this.sound, small: this.kind === 'video' && this.small };
  }

  // How much longer a finished card stays up. Its own stepper wins. Otherwise the card that ends
  // a file gets the end hold: every card when each is a file of its own, the last one when they
  // are one file. The cards before it move on as the story does.
  holdFor(card, cards, combined) {
    if (this.held[card.id] != null) return this.held[card.id];
    if (!combined) return this.endHold ?? HOLDS.each;
    return card === cards[cards.length - 1] ? this.endHold ?? HOLDS.last : 0;
  }

  // Brings every control and the sums in line with what is chosen.
  refresh() {
    if (this.job || this.files) return;
    const $ = (s) => this.el.querySelector(s), all = (s) => this.el.querySelectorAll(s);
    const what = this.what(), many = what.cards.length > 1, moving = this.kind !== 'png';
    all('.thumb').forEach((b) => b.setAttribute('aria-checked', String(this.picked.has(b.dataset.card))));
    all('[data-kind]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.kind === this.kind)));
    all('[data-as]').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.as === 'one') === this.combined)));
    all('[data-sound]').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.sound === 'on') === this.sound)));
    all('[data-size]').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.size === 'small') === this.small)));
    $('[data-row="size"]').hidden = this.kind !== 'video';
    $('[data-as="one"]').textContent = this.kind === 'gif' ? 'One GIF' : 'One video';
    $('[data-row="as"]').hidden = !moving || !many;
    $('[data-row="sound"]').hidden = this.kind !== 'video' || !this.canSound;
    // Each picked card carries its hold; the row sets the last card's with one press.
    all('.hold').forEach((h) => {
      const ms = what.holds[h.querySelector('[data-for]').dataset.for];
      h.hidden = ms == null;
      if (ms == null) return;
      h.querySelector('output').textContent = holdText(ms);
      h.classList.toggle('is-on', ms > 0);
      h.querySelector('[data-hold="-1"]').disabled = ms <= 0;
      h.querySelector('[data-hold="1"]').disabled = ms >= HOLDS.max;
    });
    const last = what.cards[what.cards.length - 1];
    $('[data-row="last"]').hidden = !moving || !last;
    $('[data-row="last"] h3').textContent = what.combined ? 'Hold last' : 'Hold';
    all('[data-last]').forEach((b) => b.setAttribute('aria-checked', String(!!last && +b.dataset.last === what.holds[last.id])));
    // A card with a question plays with the answer picked here.
    const asks = what.cards.filter((c) => this.info.get(c.id)?.guesses.length);
    $('[data-row="guess"]').innerHTML = asks.map((c) => {
      const options = this.info.get(c.id).guesses;
      if (!options.includes(this.guess[c.id])) this.guess[c.id] = options[0];
      return `<div class="sheet__row"><h3>${esc(c.title)}</h3><div class="switch" role="radiogroup" aria-label="${esc(c.title)}">${options.map((o) => `<button type="button" role="radio" aria-checked="${o === this.guess[c.id]}" data-guess="${esc(o)}" data-for="${c.id}">${esc(o)}</button>`).join('')}</div></div>`;
    }).join('');
    this.foot(what, null);
    const token = ++this.token;
    if (!what.cards.length) return;
    estimate({ ...this.env, guesses: this.guess }, what).then((sum) => { if (token === this.token && !this.job && !this.files) this.foot(what, sum); }, () => {});
  }

  foot(what, sum) {
    const n = what.cards.length, moving = what.kind !== 'png';
    const stat = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    // One video longer than X takes says so beside its length.
    const over = sum && what.kind === 'video' && sum.files === 1 && sum.ms > X_LIMIT;
    const length = sum ? `${clockText(sum.ms)}${over ? `<small class="is-over">! X takes ${clockText(X_LIMIT)}</small>` : ''}` : '';
    this.el.querySelector('.sheet__foot').innerHTML = `
      <dl class="sheet__sum">${stat('Cards', n)}${moving ? stat('Length', length) : ''}${stat('Size', sum ? `about ${sizeText(sum.bytes)}` : '')}</dl>
      <button class="btn btn--main" type="button" data-act="go"${n ? '' : ' disabled'}>Save</button>`;
  }

  // Draws the small pictures one at a time, the card on screen first, and learns each card's length.
  async fill(first) {
    const token = this.token, order = [first, ...this.cards.filter((c) => c !== first)];
    for (const c of order) {
      if (!this.open) return;
      while (this.job) await new Promise((r) => setTimeout(r, 200));
      try {
        if (!this.thumbs.has(c.id)) {
          const canvas = await thumb(this.env, c);
          this.thumbs.set(c.id, canvas);
          this.el.querySelector(`[data-card="${c.id}"] .thumb__pic`)?.prepend(canvas);
        }
        if (!this.info.has(c.id)) {
          this.info.set(c.id, await describe(this.env, c));
          if (this.info.get(c.id).guesses.length && this.picked.has(c.id) && token === this.token) this.refresh();
        }
      } catch (err) { console.error(err); }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.act === 'close') return this.close();
    if (d.act === 'stop') return this.cancel();
    if (d.act === 'go') return this.go();
    if (d.act === 'share') return this.send();
    if (d.act === 'down') return this.keep();
    if (this.job) return;
    if (d.card) { if (this.picked.has(d.card)) this.picked.delete(d.card); else this.picked.add(d.card); }
    else if (d.set === 'all') this.picked = new Set(this.cards.map((c) => c.id));
    else if (d.set === 'none') this.picked = new Set();
    else if (d.set === 'this') this.picked = new Set([this.row.card().id]);
    else if (d.kind) this.kind = d.kind;
    else if (d.as) this.combined = d.as === 'one';
    else if (d.sound) this.sound = d.sound === 'on';
    else if (d.size) this.small = d.size === 'small';
    else if (d.guess) this.guess[d.for] = d.guess;
    else if (d.hold) {
      const now = this.what().holds[d.for] || 0;
      this.held[d.for] = Math.max(0, Math.min(HOLDS.max, now + +d.hold * 1000));
    } else if (d.last) {
      // The end hold, which takes over from the steppers of the cards it is for.
      const { cards, combined } = this.what();
      this.endHold = +d.last;
      for (const c of combined ? cards.slice(-1) : cards) delete this.held[c.id];
    } else return;
    this.files = null;
    this.refresh();
  }

  async go() {
    const what = this.what();
    if (this.job || !what.cards.length) return;
    const job = this.job = { stop: new AbortController() };
    this.token++;
    this.el.classList.add('is-busy');
    const foot = this.el.querySelector('.sheet__foot');
    foot.innerHTML = `<span class="save__t">${KINDS[what.kind].label}</span>${METER}${button('data-act="stop"', 'stop', 'Cancel')}`;
    foot.querySelector('button').focus();
    const progress = meter(foot.querySelector('.save__bar'), foot.querySelector('.save__n'), this.row.card().ramp);
    progress(0);
    let files = null, failed = false;
    try {
      files = await exportSet({ ...this.env, guesses: this.guess }, what, { onProgress: progress, signal: job.stop.signal });
    } catch (err) {
      if (err?.name !== 'AbortError') { console.error(err); failed = true; }
    }
    this.job = null;
    this.el.classList.remove('is-busy');
    if (!files) {
      this.refresh();
      if (failed) this.el.querySelector('.sheet__sum').innerHTML = `<div><dt>${KINDS[what.kind].label}</dt><dd class="is-bad">Failed</dd></div>`;
      return;
    }
    sound.play('right');
    this.files = files;
    if (await handOver(files, this.row.zipName())) { this.files = null; this.close(); return; }
    foot.innerHTML = `<span class="save__t">${files.length > 1 ? `${files.length} files` : KINDS[what.kind].label}</span>${READY}`;
    foot.querySelector('button').focus();
  }

  async send() {
    const files = this.files;
    if ((await share(files)) === 'shared' && this.files === files) { this.files = null; this.close(); }
  }

  async keep() {
    const files = this.files;
    download(files.length > 1 ? await bundle(files, this.row.zipName()) : files[0]);
    this.files = null;
    this.close();
  }

  cancel() { this.job?.stop.abort(); }
}
