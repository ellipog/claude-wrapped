// The story: a stage of cards with one clock. Progress, auto-advance, the field, tickers and CSS
// animations all stop together when it is paused.
import { cardsFor } from './cards.js';
import { Timeline } from './anim.js';
import { Wipe, ACCENT, C, cellCss } from './dither.js';
import { sound } from './sound.js';
import { esc } from './format.js';
import { cardElement, context, fit, quiet } from './mount.js';
import { SaveRow } from './save.js';
import { reroll } from './rng.js';

const ICONS = {
  pause: [[2, 1, 2, 7], [5, 1, 2, 7]],
  play: [[2, 1, 2, 7], [4, 2, 2, 5], [6, 3, 1, 3]],
  sound: [[1, 3, 2, 3], [3, 2, 1, 5], [4, 1, 1, 7], [6, 3, 1, 3], [8, 2, 1, 5]],
  mute: [[1, 3, 2, 3], [3, 2, 1, 5], [4, 1, 1, 7], [6, 3, 1, 1], [8, 3, 1, 1], [7, 4, 1, 1], [6, 5, 1, 1], [8, 5, 1, 1]],
  close: [[1, 1, 1, 1], [2, 2, 1, 1], [3, 3, 1, 1], [4, 4, 1, 1], [5, 5, 1, 1], [6, 6, 1, 1], [7, 7, 1, 1], [7, 1, 1, 1], [6, 2, 1, 1], [5, 3, 1, 1], [3, 5, 1, 1], [2, 6, 1, 1], [1, 7, 1, 1]],
};
const icon = (name) => `<svg viewBox="0 0 9 9" width="27" height="27" shape-rendering="crispEdges" aria-hidden="true">${ICONS[name].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</svg>`;

const ROW = 39; // the save row under a framed stage

export class Story {
  constructor({ root, data, field, flags, sample, onDashboard }) {
    Object.assign(this, { root, data, field, flags, sample, onDashboard });
    this.cards = cardsFor(data);
    this.calm = flags.still || flags.reduced; // no wipes, no auto-advance, animations at their end state
    this.index = -1; this.elapsed = 0; this.fieldT = flags.still ? 7.3 : 0;
    this.held = false; this.userPaused = false; this.token = 0; this.dirty = true;
    this.used = {};
    this.build();
    this.bind();
  }

  build() {
    const n = this.cards.length;
    this.root.innerHTML = `
      <div class="story${this.flags.still ? ' is-still' : ''}${this.calm ? ' is-calm' : ''}">
        <nav class="rail rail--index" aria-label="Cards"><ol>${this.cards.map((c, i) => `<li><button type="button" data-i="${i}">${esc(c.title)}</button></li>`).join('')}</ol></nav>
        <main class="stage" tabindex="-1">
          <section class="card"></section>
          <canvas class="wipe" aria-hidden="true"></canvas>
          <header class="chrome" data-nonav>
            <div class="progress" role="progressbar" aria-valuemin="1" aria-valuemax="${n}">${'<i><b></b></i>'.repeat(n)}</div>
            <div class="chrome__row">
              <span class="chrome__name">${this.sample ? '<em>Sample data</em>' : 'Claude Wrapped'}</span>
              <span class="chrome__count"></span>
              <button class="ic" type="button" data-act="pause" aria-label="Pause">${icon('pause')}</button>
              <button class="ic" type="button" data-act="sound" aria-label="Sound" aria-pressed="false">${icon('mute')}</button>
              <button class="ic" type="button" data-act="close" aria-label="Open the dashboard">${icon('close')}</button>
            </div>
          </header>
          <button class="more" type="button" data-nonav hidden>See all</button>
        </main>
        <aside class="rail rail--keys"><dl>
          <div><dt>→</dt><dd>Next</dd></div><div><dt>←</dt><dd>Back</dd></div><div><dt>Space</dt><dd>Pause</dd></div>
          <div><dt>M</dt><dd>Sound</dd></div><div><dt>Home</dt><dd>Replay</dd></div><div><dt>Esc</dt><dd>Dashboard</dd></div>
        </dl></aside>
      </div>`;
    const $ = (s) => this.root.querySelector(s);
    this.el = $('.story'); this.stage = $('.stage'); this.cardEl = $('.card');
    this.wipe = new Wipe($('.wipe'));
    this.segs = [...this.root.querySelectorAll('.progress b')];
    this.count = $('.chrome__count'); this.more = $('.more');
    this.btnPause = $('[data-act="pause"]'); this.btnSound = $('[data-act="sound"]');
    this.railItems = [...this.root.querySelectorAll('.rail--index button')];
    // The save row sits under the stage, outside it, so its buttons never reach the stage's taps.
    // A saved card is mounted again off screen: it gets the copy that was on screen (`lines`) and
    // the answer the viewer gave (`guesses`), so the file says what the screen said.
    this.lines = {}; this.guesses = {};
    this.save = new SaveRow({
      card: () => this.cards[this.index],
      cards: () => this.cards,
      env: () => ({ data: this.data, flags: this.flags, used: this.used, sample: this.sample, cards: this.cards, lines: this.lines, guesses: this.guesses }),
      onBusy: (busy) => { this.exporting = busy; this.el.classList.toggle('is-exporting', busy); },
    });
    this.stage.after(this.save.el);
  }

  layout() {
    const vw = window.innerWidth, vh = window.innerHeight, cell = cellCss();
    const snap = (v) => Math.floor(v / cell) * cell;
    let w = vw, h = vh, x = 0, y = 0;
    const framed = vw >= 700 && vw / vh > 0.62;
    this.el.classList.toggle('is-framed', framed);
    const row = this.save.el.style;
    if (framed) {
      // The stage and the row under it, with the stage's 3 px line between them, sit centred as one block.
      const margin = vh > 620 ? 48 : 6;
      h = snap(Math.min(vh - margin - ROW - 3, 920));
      w = snap((h * 9) / 16);
      x = Math.round((vw - w) / 2 / cell) * cell;
      y = Math.round((vh - h - ROW - 3) / 2 / cell) * cell;
      Object.assign(row, { left: x + 'px', top: y + h + 3 + 'px', width: w + 'px', height: ROW + 'px' });
    } else {
      // On a phone the row takes a strip at the bottom of the screen and the stage takes the rest.
      Object.assign(row, { left: '0', top: '', width: '100%', height: '' });
      h = snap(vh - this.save.el.offsetHeight);
      row.top = h + 'px';
    }
    this.el.classList.toggle('is-short', h <= 760);
    Object.assign(this.stage.style, { width: w + 'px', height: h + 'px', left: x + 'px', top: y + 'px' });
    this.el.style.setProperty('--stage-x', x + 'px');
    this.el.style.setProperty('--stage-w', w + 'px');
    this.size = { w, h, x, y, cell };
    this.field.resize(vw, vh, { x, y, w, h });
    this.wipe.resize(w, h);
    this.dirty = true;
  }

  bind() {
    const st = this.stage;
    let down = null, holdTimer = 0;
    const nonav = (t) => t.closest('[data-nonav], button, a, input, label');
    st.addEventListener('pointerdown', (e) => {
      sound.arm();
      if (nonav(e.target) || e.button > 0) return;
      down = { x: e.clientX, y: e.clientY, id: e.pointerId };
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { if (down) { this.held = true; this.el.classList.add('is-held'); sound.pause(true, true); } }, 200);
    });
    const up = (e, cancel) => {
      if (!down || e.pointerId !== down.id) return;
      clearTimeout(holdTimer);
      const dx = e.clientX - down.x, dy = e.clientY - down.y, wasHeld = this.held;
      down = null; this.held = false; this.el.classList.remove('is-held');
      if (wasHeld) sound.pause(this.userPaused, true);
      if (cancel || wasHeld) return;
      const r = st.getBoundingClientRect();
      const origin = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) return dx < 0 ? this.next(origin) : this.prev(origin);
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
      if (origin[0] < 1 / 3) this.prev(origin); else this.next(origin);
    };
    st.addEventListener('pointerup', (e) => up(e, false));
    st.addEventListener('pointercancel', (e) => up(e, true));
    st.addEventListener('contextmenu', (e) => { if (!nonav(e.target)) e.preventDefault(); });
    // The answer picked on a card that asks, kept for saving that card.
    st.addEventListener('click', (e) => { const chip = e.target.closest('.chip'); if (chip) this.guesses[this.cards[this.index].id] = chip.textContent; });

    this.onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !this.active || this.save.open) return;
      const k = e.key;
      if (k === 'ArrowRight') this.next();
      else if (k === 'ArrowLeft') this.prev();
      else if (k === ' ') { if (e.target.closest?.('button, input')) return; this.togglePause(); }
      else if (k === 'Escape') this.onDashboard();
      else if (k === 'm' || k === 'M') this.toggleSound();
      else if (k === 'Home') this.replay();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.onKey);

    this.btnPause.addEventListener('click', () => this.togglePause());
    this.btnSound.addEventListener('click', () => this.toggleSound());
    sound.onchange = (on) => this.paintSound(on);
    this.root.querySelector('[data-act="close"]').addEventListener('click', () => this.onDashboard());
    this.more.addEventListener('click', () => this.onDashboard(this.cards[this.index]?.more));
    this.railItems.forEach((b) => b.addEventListener('click', () => this.go(+b.dataset.i, { dir: +b.dataset.i < this.index ? -1 : 1 })));

    let resizeTimer = 0;
    this.onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!this.active) return; this.layout(); this.mount(this.index, true); }, 120); };
    window.addEventListener('resize', this.onResize);
  }

  start(index = 0) {
    this.active = true;
    this.el.hidden = false;
    this.layout();
    this.mount(Math.max(0, Math.min(this.cards.length - 1, index)));
    this.last = performance.now();
    this.lastDraw = 0;
    cancelAnimationFrame(this.raf);
    const loop = (now) => { this.raf = requestAnimationFrame(loop); this.tick(now); };
    this.raf = requestAnimationFrame(loop);
  }

  stop() { this.active = false; this.save.cancel(); cancelAnimationFrame(this.raf); this.el.hidden = true; sound.rest(); }

  find(key) {
    const n = parseInt(key, 10);
    if (Number.isFinite(n) && String(n) === String(key).trim()) return n - 1;
    const i = this.cards.findIndex((c) => c.id === key);
    return i < 0 ? 0 : i;
  }

  togglePause() {
    this.userPaused = !this.userPaused;
    this.el.classList.toggle('is-paused', this.userPaused);
    this.btnPause.innerHTML = icon(this.userPaused ? 'play' : 'pause');
    this.btnPause.setAttribute('aria-label', this.userPaused ? 'Play' : 'Pause');
    sound.pause(this.userPaused || this.held);
  }

  toggleSound() { sound.set(!sound.on); }

  // Sound can also come on by itself, on the first tap after a visit where it was left on.
  paintSound(on) {
    this.btnSound.innerHTML = icon(on ? 'sound' : 'mute');
    this.btnSound.setAttribute('aria-pressed', String(on));
  }

  // Back to the first card on the next seed, so the lines come out differently this time.
  replay() { if (this.wipe.busy || this.exporting) return; reroll(); this.go(0, { dir: -1 }); }

  next(origin) { if (this.index < this.cards.length - 1) this.go(this.index + 1, { origin, dir: 1 }); }
  prev(origin) { if (this.index > 0) this.go(this.index - 1, { origin, dir: -1 }); else this.go(0, { origin, dir: -1 }); }

  go(i, { origin = [0.5, 0.5], dir = 1 } = {}) {
    if (i < 0 || i >= this.cards.length || this.wipe.busy || this.exporting) return;
    if (this.calm) { this.mount(i); sound.play('cut'); return; }
    sound.play(dir > 0 ? 'next' : 'back', origin[0]);
    this.wipe.run({ origin, color: ACCENT[this.cards[i].ramp] || C.lime, edge: C.bone, mid: () => this.mount(i) });
  }

  quiet(card, sc) { quiet(card, this.cardEl, sc, this.size.h); }

  fit() { fit(this.cardEl, this.size.w); }

  mount(i, keepTime = false) {
    const card = this.cards[i], token = ++this.token, { w, h, cell } = this.size;
    this.index = i;
    const el = cardElement(card);
    this.cardEl.replaceWith(el);
    this.cardEl = el;
    this.stage.classList.remove('is-light');
    this.stage.dataset.ramp = card.ramp;
    sound.scene(card.ramp, card.id);
    this.tl = new Timeline();
    this.elapsed = 0;
    this.waiting = false; // a card waiting for the viewer (the model guess) doesn't advance
    this.endAt = 0; // when set, the card's end, moved later after the viewer answered
    const sc = card.field(this.data);
    const live = () => token === this.token;
    const k = {
      ...context(card, el, this.tl, { data: this.data, flags: this.flags, used: this.used, w, h, cell }),
      now: () => this.elapsed,
      // Hold the card until the viewer answers, then give it `ms` more before moving on.
      wait: () => { if (live() && !this.calm) this.waiting = true; },
      answered: (ms) => { if (!live()) return; this.waiting = false; this.endAt = Math.max(card.dur || 0, this.elapsed + ms); },
      nav: { dashboard: (s) => this.onDashboard(s), replay: () => this.replay() },
      fx: {
        // With reduced motion the timeline finishes at once; sound.js then keeps only a few quiet sounds.
        sound: (name, arg) => { if (live() && !this.flags.still) sound.play(name, arg); },
        buzz: (d) => { if (live() && !this.calm) sound.buzz(d); },
        pulse: (v) => { if (live() && !this.calm) this.field.pulse = Math.max(this.field.pulse, v); },
        // Swap the scene mid-card behind a wipe (the flat-ground reveals).
        flip: (next, { light = false, color = C.lime } = {}, mid) => {
          const apply = () => {
            if (!live()) return;
            this.stage.classList.toggle('is-light', light);
            mid?.();
            this.fit();
            this.quiet(card, next);
            this.field.set(next);
            this.dirty = true;
          };
          if (this.calm) { apply(); return; }
          sound.play('flip');
          this.wipe.run({ color, edge: C.void, mid: apply, cover: 140, reveal: 220 });
        },
      },
    };
    card.render(k);
    this.lines = { [card.id]: k.L }; // what this card says now, for saving it
    this.fit();
    this.quiet(card, sc);
    this.field.set(sc);
    if (this.calm) this.tl.finish(); // may flip the scene, so it comes after the scene is set
    this.dirty = true;

    this.segs.forEach((b, j) => { b.style.transform = `scaleX(${j < i || (j === i && this.calm) ? 1 : 0})`; });
    this.count.textContent = `${String(i + 1).padStart(2, '0')}/${String(this.cards.length).padStart(2, '0')}`;
    this.root.querySelector('.progress').setAttribute('aria-valuenow', String(i + 1));
    this.more.hidden = !card.more;
    this.railItems.forEach((b, j) => b.classList.toggle('is-on', j === i));
    this.railItems[i]?.scrollIntoView?.({ block: 'nearest' });
    if (!keepTime) { try { history.replaceState(null, '', `${location.pathname}${location.search}#card=${i + 1}`); } catch { /* file: URLs */ } }
  }

  tick(now) {
    const dt = Math.min(100, now - this.last);
    this.last = now;
    const card = this.cards[this.index];
    const paused = this.held || this.userPaused || document.hidden || this.wipe.busy || this.exporting;
    if (!this.calm && !paused) {
      this.elapsed += dt;
      this.fieldT += dt / 1000;
      this.tl.update(this.elapsed);
      const end = this.endAt || card.dur;
      if (end && !this.waiting) this.segs[this.index].style.transform = `scaleX(${Math.min(1, this.elapsed / end)})`;
      if (end && !this.waiting && this.elapsed >= end) { this.next(); }
    }
    if (this.field.pulse > 0) { this.field.pulse *= Math.exp(-dt / 170); if (this.field.pulse < 0.01) this.field.pulse = 0; this.dirty = true; }
    const animate = !this.calm && !paused;
    if ((animate && now - this.lastDraw >= (this.field.webgl ? 40 : 80)) || this.dirty) {
      this.field.draw(this.fieldT);
      this.lastDraw = now; this.dirty = false;
    }
  }
}
