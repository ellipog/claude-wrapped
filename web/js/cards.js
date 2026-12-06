// The story's cards. Each one says when it can be shown, which field sits behind it, how long it
// stays, and how to draw itself. A card whose data is missing is left out of the story.
import { LINES, effortSorted, asPct } from '../copy.js';
import { compact, full, usd, pct, ms, date, clock, dateTime, esc, has, isNum, str, modelLabel, DAY_SHORT, dayNumber } from './format.js';
import { Px, RAMPS, C, scene } from './dither.js';
import { ticker, ease } from './anim.js';
import { renderType, typeScene } from './type.js';
import { renderShare } from './share.js';

const frag = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content; };
const line = (cls, text, d = 0) => (text ? `<p class="${cls} rise" style="--d:${d}ms"><span>${esc(text)}</span></p>` : '');
const hero = (text, d = 200, max = 15) => `<div class="hero slam" style="--d:${d}ms"><span class="hero__n" data-fit data-max="${max}">${esc(text)}</span></div>`;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const list = (v) => (Array.isArray(v) ? v : []);

// Bars read hotter the longer they are: the level climbs the ramp along the bar.
function makeBar(cols, rows, ramp) {
  const px = new Px(cols, rows);
  const pal = ramp.slice(1);
  return {
    el: px.canvas,
    set(f) {
      px.clear().rect(0, rows - 1, cols, 1, C.line);
      const len = Math.round(cols * clamp01(f));
      if (len > 0) px.dither(0, 0, len, rows, (x) => 0.38 + (0.62 * x * len) / cols, pal);
      px.flush();
    },
  };
}

// Rows of label, bar, value. Returns the node and a draw(progress) that grows the bars in turn.
function barRows(k, rows, { ramp, labelW = 90, valueW = 60, barRows: bh = 4, cls = '' } = {}) {
  const cols = Math.max(8, Math.floor((k.cw - labelW - valueW - 24) / k.cell));
  const ul = document.createElement('ul');
  ul.className = 'bars ' + cls;
  ul.style.setProperty('--lw', labelW + 'px');
  ul.style.setProperty('--vw', valueW + 'px');
  const bars = rows.map((r, i) => {
    const li = document.createElement('li');
    li.className = 'bars__row fade';
    li.style.setProperty('--d', 500 + i * 90 + 'ms');
    li.innerHTML = `<span class="bars__l">${esc(r.label)}</span><span class="bars__b"></span><span class="bars__v">${esc(r.value)}</span>` + (r.sub ? `<span class="bars__s">${esc(r.sub)}</span>` : '');
    const bar = makeBar(cols, bh, ramp);
    li.querySelector('.bars__b').append(bar.el);
    ul.append(li);
    return bar;
  });
  const n = rows.length;
  return {
    el: ul,
    draw(p) { bars.forEach((b, i) => b.set(rows[i].frac * ease.outCubic(clamp01(p * (1 + (n - 1) * 0.35) - i * 0.35)))); },
  };
}

// One square per day, wrapped into rows. paint(day, i) returns [level, ramp] or null for an empty day.
function dayGrid(k, days, paint, maxH = 150) {
  const n = days.length;
  let s = 2, per = 1, rows = 1;
  for (const size of [12, 10, 8, 6, 5, 4, 3, 2]) {
    per = Math.max(1, Math.floor((k.cols + 1) / (size + 1)));
    rows = Math.ceil(n / per);
    s = size;
    if ((rows * (size + 1) - 1) * k.cell <= maxH) break;
  }
  per = Math.min(per, n);
  const px = new Px(per * (s + 1) - 1, rows * (s + 1) - 1);
  return {
    el: px.canvas,
    draw(p) {
      px.clear();
      const lit = Math.floor(clamp01(p) * n + 0.0001);
      for (let i = 0; i < n; i++) {
        const x = (i % per) * (s + 1), y = Math.floor(i / per) * (s + 1);
        const c = i < lit ? paint(days[i], i) : null;
        if (c) px.dither(x, y, s, s, c[0], c[1]); else px.outline(x, y, s, s, C.line);
      }
      px.flush();
    },
  };
}

const statRow = (stats, d = 0) => (stats.length ? `<ul class="stats fade" style="--d:${d}ms">${stats.map(([v, l]) => `<li><b>${esc(v)}</b><span>${esc(l)}</span></li>`).join('')}</ul>` : '');

function countUp(k, value, fmt, opts = {}) {
  const el = k.el.querySelector('.hero__n'), at = opts.at ?? 350, dur = opts.dur ?? 1500;
  el.dataset.final = fmt(value); // the hero is sized for where the count ends
  ticker(k.tl, el, value, fmt, {
    at, dur,
    onTick: () => k.fx.sound('tick', (k.now() - at) / dur),
    onDone: () => { k.fx.pulse(0.4); k.fx.sound('sum'); k.fx.buzz('sum'); },
  });
  k.tl.at(at + dur - 300, () => k.fx.sound('rise')); // the run-up into the last digit
}

export const CARDS = [
  {
    id: 'intro', title: 'Intro', ramp: 'slick', dur: 5200, align: 'bottom',
    field: () => scene('contour', 'slick', { a: [2.4, 3.2, 1, 0] }),
    when: (d) => !!d.meta,
    render(k) {
      const L = k.L;
      k.el.append(frag(`${line('kick', L.title, 450)}${hero(L.hero, 120, 18)}${line('note', L.line, 800)}<p class="hint fade" style="--d:1700ms" data-nosave>${esc(L.hint)}</p>`));
      k.tl.at(120, () => { k.fx.pulse(0.6); k.fx.sound('intro'); });
    },
  },
  {
    id: 'tokens', title: 'Tokens', ramp: 'aurora', dur: 7000, align: 'middle',
    field: () => scene('rain', 'aurora', { a: [2, 2.1, 0.9, 0] }),
    when: (d) => has(d.totals?.tokens),
    render(k) {
      const L = k.L, t = k.d.totals.tokens;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(compact(t), 260)}${line('unit', L.unit, 420)}${line('note', L.note, 2000)}${line('foot', L.foot, 2300)}`));
      k.used.comparison = L.usedComparison;
      countUp(k, t, compact, { dur: 1700 });
    },
  },
  {
    id: 'requests', title: 'Requests', ramp: 'aurora', dur: 7000, align: 'top',
    field: () => scene('bars', 'aurora', { a: [13, 0.3, 1, 0] }),
    when: (d) => has(d.totals?.requests),
    render(k) {
      const L = k.L, d = k.d, n = d.totals.requests;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(compact(n), 260)}${line('unit', L.unit, 420)}<div class="viz fade" style="--d:700ms"></div>${line('note', L.note, 1900)}${line('foot', L.foot, 2200)}`));
      countUp(k, n, compact);
      const days = list(d.time?.daily);
      if (days.length > 1) {
        const max = Math.max(...days.map((x) => x.requests || 0), 1);
        const pal = RAMPS.aurora.slice(1);
        const grid = dayGrid(k, days, (x) => (x.requests > 0 ? [0.22 + 0.78 * (x.requests / max), pal] : null));
        k.el.querySelector('.viz').append(grid.el);
        k.tl.tween(750, 1100, (p) => grid.draw(p), ease.linear);
      }
    },
  },
  {
    id: 'model', title: 'Top model', ramp: 'bloom', dur: 9500, align: 'middle', more: 'models',
    field: () => scene('rays', 'bloom', { c: [0.5, 0.46], a: [9, 0.25, 0.2, 0.56], gain: 1.5 }),
    when: (d) => list(d.models).length > 0 && has(d.models[0].requests),
    render(k) {
      const L = k.L, models = k.d.models, top = models[0];
      const guessable = models.length >= 3 && k.flags.phase !== 'b';
      const picks = models.slice(0, 3).map((m) => m.label || modelLabel(m.model)).sort();
      const shown = models.slice(0, 5);
      const rest = models.slice(5).reduce((s, m) => s + (m.share || 0), 0);
      const legend = shown.map((m) => [m.label || modelLabel(m.model), m.share || 0]);
      if (rest > 0) legend.push(['Other', rest]);
      k.el.append(frag(`
        <div class="phase phase-a">
          ${line('say', L.kick, 80)}
          ${guessable ? `${line('note', L.ask, 500)}<div class="chips fade" style="--d:700ms" data-nonav>${picks.map((p) => `<button class="chip" type="button">${esc(p)}</button>`).join('')}</div>` : ''}
        </div>
        <div class="phase phase-b">
          <p class="kick">${esc(L.label)}</p>
          <div class="hero"><span class="hero__n" data-fit data-max="9">${esc(top.label || modelLabel(top.model))}</span></div>
          ${L.share ? `<p class="unit">${esc(L.share)}</p>` : ''}
          <p class="verdict note" hidden></p>
          <div class="viz mix"></div>
          <ul class="legend">${legend.map(([n, s]) => `<li><i></i><span>${esc(n)}</span><b>${pct(s)}</b></li>`).join('')}</ul>
          <p class="foot">${esc(L.note)}</p>
        </div>`));
      const levels = [1, 0.72, 0.5, 0.32, 0.18, 0.1];
      const ink = [null, C.void];
      const total = legend.reduce((s, [, v]) => s + v, 0) || 1;
      const mix = new Px(k.cols, 9);
      k.el.querySelector('.mix').append(mix.canvas);
      k.el.querySelectorAll('.legend i').forEach((sw, i) => { const p = new Px(4, 4); p.dither(0, 0, 4, 4, levels[i], ink).flush(); sw.append(p.canvas); });
      const drawMix = (p) => {
        mix.clear();
        let x = 0;
        legend.forEach(([, v], i) => {
          const w = Math.max(1, Math.round((v / total) * k.cols * p));
          mix.dither(x, 0, Math.max(1, w - 1), 9, levels[i], ink);
          x += w;
        });
        mix.flush();
      };
      drawMix(1);
      let revealed = false;
      const reveal = (verdict) => {
        if (revealed) return;
        revealed = true;
        if (verdict != null) { const v = k.el.querySelector('.verdict'); v.hidden = false; v.textContent = verdict ? L.right : L.wrong; }
        k.fx.flip(scene('rays', 'bloomFlat', { c: [0.5, 0.46], a: [9, 0.25, 0.26, 0.62], gain: 1.7 }), { light: true, color: C.bloom }, () => {
          k.el.classList.add('is-b');
          k.fx.sound('reveal'); k.fx.pulse(0.5); k.fx.buzz('reveal');
          const t0 = k.now();
          k.tl.tween(t0 + 250, 800, (p) => drawMix(p), ease.outCubic);
        });
      };
      k.el.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
        const ok = b.textContent === (top.label || modelLabel(top.model));
        b.classList.add('is-picked');
        k.fx.sound(ok ? 'right' : 'wrong');
        reveal(ok);
        k.answered(6500);
      }));
      // With a guess to make, the card waits for a pick (tapping right still skips it).
      if (guessable) k.wait();
      else if (k.flags.phase !== 'a') k.tl.at(1300, () => reveal(null));
    },
  },
  {
    id: 'effort', title: 'Effort', ramp: 'bloom', dur: 7000, align: 'top', more: 'effort',
    field: () => scene('stairs', 'bloom', { a: [9, 8, 1, 0], gain: 0.9 }),
    when: (d) => list(d.effort).some((e) => has(e.requests)),
    render(k) {
      const L = k.L, rows = effortSorted(k.d.effort).filter((e) => has(e.requests));
      const max = Math.max(...rows.map((e) => e.share || 0), 1);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(pct(L.hard, 0), 260)}${line('unit', L.unit, 420)}<div class="viz"></div>${line('note', L.note, 2000)}`));
      countUp(k, L.hard, (v) => pct(v, 0), { dur: 1200 });
      const bars = barRows(k, rows.map((e) => ({ label: e.effort, value: pct(e.share), frac: (e.share || 0) / max })), { ramp: RAMPS.bloom, labelW: 105, valueW: 48 });
      k.el.querySelector('.viz').append(bars.el);
      k.tl.tween(600, 1300, (p) => bars.draw(p), ease.linear);
    },
  },
  {
    id: 'week', title: 'Week', ramp: 'ice', dur: 8000, align: 'top', more: 'time',
    field: () => scene('contour', 'ice', { a: [2, 2.5, 1, 0], gain: 0.7 }),
    when: (d) => list(d.time?.heatmap).length === 7 && d.time.heatmap.every((r) => list(r).length === 24) && d.time.heatmap.some((r) => r.some((v) => v > 0)),
    render(k) {
      const L = k.L, t = k.d.time, hm = t.heatmap;
      k.el.append(frag(`${line('kick', L.kick, 80)}<div class="heat fade" style="--d:300ms"><div class="heat__days"></div><div class="heat__body"><div class="heat__hours"></div><div class="heat__grid"></div></div></div>${line('note', L.note, 1700)}${line('foot', L.foot, 2000)}`));
      const used = [...k.el.children].reduce((s, e) => s + (e.classList.contains('heat') ? 0 : e.offsetHeight + 12), 0);
      const avail = Math.floor((k.h - k.padTop - k.padBottom - used - 40) / k.cell);
      const rh = Math.max(3, Math.min(8, Math.floor(avail / 24) - 1));
      const hourCols = 9;
      const cw = Math.max(6, Math.floor((k.cols - hourCols - 6) / 7));
      const px = new Px(7 * (cw + 1) - 1, 24 * (rh + 1) - 1);
      const max = Math.max(...hm.flat(), 1);
      const pal = ['#15122B', RAMPS.ice[1], RAMPS.ice[2], RAMPS.ice[3], RAMPS.ice[4]];
      const grid = k.el.querySelector('.heat__grid');
      grid.append(px.canvas);
      const stepX = (cw + 1) * k.cell, stepY = (rh + 1) * k.cell;
      k.el.querySelector('.heat__days').style.paddingLeft = hourCols * k.cell + 'px';
      k.el.querySelector('.heat__days').innerHTML = DAY_SHORT.map((n) => `<span style="width:${stepX}px">${n[0]}</span>`).join('');
      k.el.querySelector('.heat__hours').style.width = hourCols * k.cell + 'px';
      k.el.querySelector('.heat__hours').innerHTML = [0, 6, 12, 18].map((hr) => `<span style="top:${hr * stepY}px;height:${rh * k.cell}px">${String(hr).padStart(2, '0')}</span>`).join('');
      if (isNum(t.peak_hour) && isNum(t.peak_weekday)) {
        const m = document.createElement('i');
        m.className = 'heat__peak';
        m.style.cssText = `left:${t.peak_weekday * stepX}px;top:${t.peak_hour * stepY}px;width:${cw * k.cell}px;height:${rh * k.cell}px`;
        grid.append(m);
        k.tl.at(1500, () => { m.classList.add('is-on'); k.fx.sound('blink'); });
      }
      k.tl.at(350, () => k.fx.sound('scan'));
      k.tl.tween(350, 1100, (p) => {
        px.clear();
        const rowsLit = Math.ceil(p * 24);
        for (let hr = 0; hr < 24; hr++) for (let wd = 0; wd < 7; wd++) {
          const v = hr < rowsLit ? (hm[wd][hr] / max) ** 0.85 : 0;
          px.dither(wd * (cw + 1), hr * (rh + 1), cw, rh, v, pal);
        }
        px.flush();
      }, ease.linear);
    },
  },
  {
    id: 'night', title: 'Night owl', ramp: 'ice', dur: 7000, align: 'bottom',
    field: (d) => scene('moon', 'ice', { c: [0.64, 0.25], a: [0.135, clamp01((d.time.night_owl.score || 0) / 100), 9, 0] }),
    when: (d) => has(d.time?.night_owl?.score),
    render(k) {
      const L = k.L, n = k.d.time.night_owl;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(String(n.score), 260)}${line('unit', L.unit, 420)}${line('note', L.note, 1700)}${line('foot', L.foot, 2000)}`));
      countUp(k, n.score, (v) => String(Math.round(v)), { dur: 1200 });
    },
  },
  {
    id: 'day', title: 'Biggest day', ramp: 'ember', dur: 7000, align: 'top', more: 'days',
    field: () => scene('ripple', 'ember', { c: [0.9, 1.04], a: [44, 1.6, 0.8, 0] }),
    when: (d) => str(d.records?.busiest_day?.date) && has(d.records.busiest_day.requests),
    render(k) {
      const L = k.L, d = k.d, b = d.records.busiest_day, days = list(d.time?.daily);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(L.hero, 260, 12)}${line('unit', L.sub, 420)}<div class="viz sky fade" style="--d:600ms"></div>${line('note', L.note, 1900)}${line('foot', L.foot, 2200)}`));
      k.tl.at(260, () => k.fx.sound('slam'));
      if (days.length > 2) {
        const rows = 44, bins = Math.min(days.length, k.cols), bw = Math.max(1, Math.floor(k.cols / bins));
        const per = days.length / bins;
        const vals = Array.from({ length: bins }, (_, i) => Math.max(...days.slice(Math.floor(i * per), Math.max(Math.floor(i * per) + 1, Math.floor((i + 1) * per))).map((x) => x.requests || 0)));
        const peak = Math.min(bins - 1, Math.floor(Math.max(0, days.findIndex((x) => x.date === b.date)) / per));
        const max = Math.max(...vals, 1);
        const px = new Px(bins * bw, rows);
        const pal = RAMPS.ember.slice(1);
        const sky = k.el.querySelector('.sky');
        sky.append(px.canvas);
        sky.append(frag(`<div class="axis"><span>${date(days[0].date)}</span><span>${date(days[days.length - 1].date)}</span></div>`));
        k.tl.tween(650, 1200, (p, raw) => {
          px.clear().rect(0, rows - 1, bins * bw, 1, C.line);
          for (let i = 0; i < bins; i++) {
            const grow = i === peak ? clamp01(raw * 4 - 3) : ease.outCubic(clamp01(raw * 1.6 - (i / bins) * 0.6));
            const hgt = Math.round((vals[i] / max) * (rows - 1) * grow);
            if (hgt <= 0) continue;
            if (i === peak) px.rect(i * bw, rows - 1 - hgt, bw, hgt, C.bone);
            else px.dither(i * bw, rows - 1 - hgt, bw, hgt, (x, y) => 0.25 + 0.6 * (vals[i] / max) * (1 - y * 0.5), pal);
          }
          px.flush();
          if (raw >= 1) { k.fx.pulse(0.35); k.fx.sound('peak'); }
        }, ease.linear);
      }
    },
  },
  {
    id: 'streak', title: 'Streak', ramp: 'ember', dur: 6500, align: 'bottom',
    field: () => scene('stairs', 'ember', { a: [7, 10, 1.4, 0] }),
    when: (d) => has(d.time?.streak?.days),
    render(k) {
      const L = k.L, t = k.d.time, s = t.streak, days = list(t.daily);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(String(s.days), 260)}${line('unit', L.unit, 420)}<div class="viz fade" style="--d:600ms"></div>${line('note', L.note, 1900)}${line('foot', L.foot, 2200)}`));
      countUp(k, s.days, (v) => String(Math.round(v)), { dur: 1100 });
      const a = dayNumber(s.from), z = dayNumber(s.to);
      if (days.length > 1 && a != null && z != null) {
        const pal = RAMPS.ember.slice(1);
        const first = days.findIndex((x) => dayNumber(x.date) >= a);
        const grid = dayGrid(k, days, (x, i) => {
          const n = dayNumber(x.date);
          if (n >= a && n <= z) return [0.62 + 0.38 * ((i - first) / Math.max(1, s.days - 1)), pal];
          return x.requests > 0 ? [0.16, pal] : null;
        }, 120);
        k.el.querySelector('.viz').append(grid.el);
        k.tl.tween(650, 1200, (p) => grid.draw(p), ease.linear);
      }
    },
  },
  {
    id: 'projects', title: 'Projects', ramp: 'aurora', dur: 9500, align: 'top', more: 'projects',
    field: () => scene('contour', 'aurora', { a: [1.8, 2.6, 1, 0], seed: 4 }),
    when: (d) => list(d.projects).some((p) => str(p.name)) && has(d.projects[0].requests),
    render(k) {
      const L = k.L, top5 = k.d.projects.filter((p) => str(p.name)).slice(0, 5), max = Math.max(top5[0]?.share || 0, 1);
      k.el.append(frag(`${line('kick', L.kick, 80)}<ol class="ranks"></ol>${line('note', L.note, 500 + top5.length * 520 + 300)}${line('foot', L.foot, 500 + top5.length * 520 + 600)}`));
      const ol = k.el.querySelector('.ranks');
      const cols = Math.floor(k.cw / k.cell);
      top5.forEach((p, i) => {
        const li = document.createElement('li');
        li.className = 'rank' + (i === 0 ? ' rank--top' : '');
        // A long name takes a smaller letter pixel instead of being cut off.
        if (i === 0) li.style.setProperty('--rm', p.name.length > 15 ? '2' : p.name.length > 10 ? '3' : '4');
        li.innerHTML = `<span class="rank__n">${i + 1}</span><span class="rank__name">${esc(p.name)}</span><span class="rank__v">${pct(p.share)}</span><span class="rank__b"></span>`;
        const bar = makeBar(cols, i === 0 ? 5 : 3, RAMPS.aurora);
        li.querySelector('.rank__b').append(bar.el);
        ol.append(li);
        const at = 450 + (top5.length - 1 - i) * 520;
        bar.set(0);
        k.tl.at(at, () => { li.classList.add('is-in'); if (i === 0) { k.fx.sound('slam'); k.fx.pulse(0.5); k.fx.buzz('slam'); } else k.fx.sound('step'); });
        k.tl.tween(at + 80, 600, (v) => bar.set(((p.share || 0) / max) * v), ease.outCubic);
      });
    },
  },
  {
    id: 'tools', title: 'Tools', ramp: 'aurora', dur: 7000, align: 'top', more: 'tools',
    field: () => scene('bars', 'aurora', { a: [9, 0.26, 1.3, 0], seed: 3 }),
    when: (d) => list(d.tools).length > 0 && has(d.tools[0].calls),
    render(k) {
      const L = k.L, d = k.d, rows = d.tools.slice(0, 5), max = rows[0].calls;
      const total = has(d.totals?.tool_calls) ? d.totals.tool_calls : d.tools.reduce((s, t) => s + (t.calls || 0), 0);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(compact(total), 260)}${line('unit', L.unit, 420)}<div class="viz"></div>${line('note', L.note, 2000)}`));
      countUp(k, total, compact);
      const bars = barRows(k, rows.map((t) => ({ label: t.name, value: compact(t.calls), frac: t.calls / max })), { ramp: RAMPS.aurora, labelW: 111 });
      k.el.querySelector('.viz').append(bars.el);
      k.tl.tween(600, 1300, (p) => bars.draw(p), ease.linear);
    },
  },
  {
    id: 'files', title: 'Files', ramp: 'aurora', dur: 7000, align: 'bottom', more: 'files',
    field: () => scene('swirl', 'aurora', { c: [0.72, 0.15], a: [3, 16, 0.42, 1.2] }),
    when: (d) => list(d.files).length > 0 && has(d.files[0].edits),
    render(k) {
      const L = k.L, [top, ...rest] = k.d.files;
      const cut = top.path.lastIndexOf('/') + 1;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(full(top.edits), 260)}${line('unit', L.unit, 420)}
        <p class="path rise" style="--d:1500ms"><span><i>${esc(top.path.slice(0, cut))}</i>${esc(top.path.slice(cut))}</span></p>${line('note', L.note, 1900)}
        ${rest.length ? `<ul class="files fade" style="--d:2300ms">${rest.slice(0, 4).map((f) => `<li><b>${full(f.edits)}</b><span><bdo dir="ltr">${esc(f.path)}</bdo></span></li>`).join('')}</ul>` : ''}`));
      countUp(k, top.edits, (v) => full(Math.round(v)), { dur: 1100 });
    },
  },
  {
    id: 'records', title: 'Records', ramp: 'slick', dur: 9500, align: 'middle', more: 'records', quiet: 'none',
    field: () => scene('swirl', 'slick', { c: [0.5, 0.5], a: [5, 9, 1.2, 0.5], gain: 0.9 }),
    when: (d) => LINES.records(d).plates.length > 0,
    render(k) {
      const L = k.L;
      k.el.append(frag(`<div class="plate plate--title rise" style="--d:80ms"><span class="kick">${esc(L.kick)}</span></div>` + L.plates.map((p) => `
        <article class="plate"><p class="label">${esc(p.label)}</p><p class="plate__v${p.quote ? ' is-quote' : ''}">${esc(p.value)}</p>${p.detail ? `<p class="plate__d">${esc(p.detail)}</p>` : ''}</article>`).join('')));
      k.el.querySelectorAll('article.plate').forEach((p, i) => k.tl.at(500 + i * 900, () => { p.classList.add('is-in'); k.fx.sound('plate'); k.fx.pulse(0.25); }));
    },
  },
  {
    id: 'units', title: 'Other units', ramp: 'bloom', dur: 9500, align: 'middle',
    field: () => scene('blob', 'bloom', { c: [0.5, 0.5], a: [0.2, 0.46, 1, 0], gain: 0.85 }),
    when: (d) => LINES.units(d, '').rows.length > 0,
    render(k) {
      const L = LINES.units(k.d, k.used.comparison);
      k.el.append(frag(`${line('kick', L.kick, 80)}<ul class="units">${L.rows.map((r) => `<li class="unitrow"><p class="unitrow__n"><b>${esc(r.shown)}</b> ${esc(r.unit)}</p><p class="unitrow__t">${esc(r.text)}</p></li>`).join('')}</ul>`));
      k.el.querySelectorAll('.unitrow').forEach((li, i) => k.tl.at(450 + i * 1100, () => { li.classList.add('is-in'); k.fx.sound('step'); k.fx.pulse(0.25); }));
    },
  },
  {
    id: 'cache', title: 'Cache', ramp: 'ice', dur: 7500, align: 'bottom', more: 'cache',
    field: () => scene('ripple', 'ice', { c: [0.5, 0.1], a: [52, 1.8, 0.62, 0] }),
    when: (d) => has(d.cache?.hit_rate),
    render(k) {
      const L = k.L, rate = k.d.cache.hit_rate;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(pct(rate, 1), 260)}<div class="viz fade" style="--d:500ms"></div>${line('note', L.note, 1900)}${line('foot', L.foot, 2200)}`));
      countUp(k, rate, (v) => pct(v, 1), { dur: 1300 });
      const s = 5, px = new Px(10 * (s + 1) - 1, 10 * (s + 1) - 1), pal = RAMPS.ice.slice(1);
      k.el.querySelector('.viz').append(px.canvas);
      k.tl.tween(550, 1300, (p) => {
        px.clear();
        const lit = rate * p;
        for (let i = 0; i < 100; i++) {
          const x = (i % 10) * (s + 1), y = Math.floor(i / 10) * (s + 1);
          const f = clamp01(lit - i);
          if (f >= 1) px.dither(x, y, s, s, 0.55 + 0.45 * (i / 100), pal);
          else if (f > 0) px.dither(x, y, s, s, f, [null, pal[2]]);
          else px.outline(x, y, s, s, C.line);
        }
        px.flush();
      }, ease.outCubic);
    },
  },
  {
    id: 'value', title: 'Value', ramp: 'ember', dur: 9500, align: 'top', more: 'cost',
    field: () => scene('rays', 'ember', { c: [0.5, 0.62], a: [12, 0.3, 0.2, 0.6], gain: 1.5 }),
    when: (d) => has(d.cost?.total_usd),
    render(k) {
      const L = k.L, c = k.d.cost, plan = has(c.plan_usd);
      k.el.append(frag(`
        <div class="phase phase-a">
          ${line('kick', L.kick, 80)}${hero(usd(c.total_usd), 260)}
          ${plan ? `<div class="towers fade" style="--d:600ms"><div class="towers__px"></div><div class="towers__l"><p><span>${esc(L.paid)}</span><b>${usd(c.plan_usd)}</b></p><p><span>${esc(L.worth)}</span><b>${usd(c.total_usd)}</b></p></div></div>` : ''}
          ${line('note', L.foot, 2000)}${line('foot', L.priciest, 2300)}
        </div>
        ${L.mult ? `<div class="phase phase-b"><div class="hero"><span class="hero__n" data-fit data-max="18">${esc(L.mult)}</span></div><p class="say">${esc(L.multUnit)}</p><p class="note">${esc(L.multNote)}</p></div>` : ''}`));
      countUp(k, c.total_usd, usd);
      if (plan) {
        const rows = Math.max(24, Math.min(84, Math.floor((k.h - 500) / k.cell)));
        const px = new Px(k.cols, rows), tw = Math.floor(k.cols * 0.44), pal = RAMPS.ember.slice(1);
        k.el.querySelector('.towers__px').append(px.canvas);
        const small = Math.max(1, Math.round((c.plan_usd / c.total_usd) * (rows - 1)));
        k.tl.tween(700, 1300, (p) => {
          px.clear().rect(0, rows - 1, k.cols, 1, C.line);
          px.rect(0, rows - 1 - small, tw, small, C.bone);
          const hgt = Math.round((rows - 1) * p);
          if (hgt > 0) px.dither(k.cols - tw, rows - 1 - hgt, tw, hgt, (x, y) => 0.3 + 0.7 * (1 - y) * p, pal);
          px.flush();
        }, ease.outCubic);
      }
      if (L.mult && k.flags.phase !== 'a') {
        k.tl.at(4300, () => k.fx.flip(scene('rays', 'emberFlat', { c: [0.5, 0.36], a: [12, 0.3, 0.3, 0.66], gain: 1.7 }), { light: true, color: C.ember }, () => {
          k.el.classList.add('is-b'); k.fx.sound('reveal'); k.fx.pulse(0.6); k.fx.buzz('reveal');
        }));
      }
    },
  },
  {
    id: 'speed', title: 'Speed', ramp: 'ice', dur: 7500, align: 'middle', more: 'speed',
    field: () => scene('rain', 'ice', { a: [2, 1.5, 1.7, 1] }),
    when: (d) => has(d.speed?.ttft_p50_ms),
    render(k) {
      const L = k.L, s = k.d.speed;
      const rows = list(s.by_model).filter((m) => has(m.ttft_p50_ms)).sort((a, b) => a.ttft_p50_ms - b.ttft_p50_ms).slice(0, 5);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(ms(s.ttft_p50_ms), 260)}${line('unit', L.unit, 420)}<div class="viz"></div>${line('note', L.note, 1900)}${line('foot', L.foot, 2200)}`));
      countUp(k, s.ttft_p50_ms, ms, { dur: 1100 });
      if (rows.length > 1) {
        const max = rows[rows.length - 1].ttft_p50_ms;
        const bars = barRows(k, rows.map((m) => ({ label: modelLabel(m.model, k.d.models), value: ms(m.ttft_p50_ms), frac: m.ttft_p50_ms / max })), { ramp: RAMPS.ice, labelW: 96, valueW: 66 });
        k.el.querySelector('.viz').append(bars.el);
        k.tl.tween(600, 1300, (p) => bars.draw(p), ease.linear);
      }
    },
  },
  {
    id: 'limits', title: 'Close calls', ramp: 'ember', dur: 8000, align: 'bottom', more: 'limits',
    field: () => scene('ripple', 'ember', { c: [0.5, 0.06], a: [70, 3.2, 0.55, 0] }),
    when: (d) => isNum(LINES.limits(d).util) && LINES.limits(d).util > 0,
    render(k) {
      const L = k.L;
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(pct(L.util, 0), 260)}${line('unit', L.unit, 420)}<div class="viz fade" style="--d:500ms"></div>${statRow(L.stats, 1900)}${line('note', L.note, 2300)}`));
      countUp(k, L.util, (v) => pct(v, 0), { dur: 1500 });
      const px = new Px(k.cols, 7), pal = RAMPS.ember.slice(1);
      k.el.querySelector('.viz').append(px.canvas);
      k.tl.tween(350, 1500, (p) => {
        px.clear().outline(0, 0, k.cols, 7, C.line);
        const len = Math.round((k.cols - 2) * clamp01(L.util / 100) * p);
        if (len > 0) px.dither(1, 1, len, 5, (x) => 0.35 + (0.65 * x * len) / k.cols, pal);
        px.rect(k.cols - 1, 0, 1, 7, C.bone).flush();
      }, ease.outExpo);
    },
  },
  {
    id: 'github', title: 'GitHub', ramp: 'aurora', dur: 8000, align: 'top', more: 'github',
    field: () => scene('bars', 'aurora', { a: [20, 0.24, 0.8, 0], seed: 8 }),
    when: (d) => has(d.github?.commits),
    render(k) {
      const L = k.L, d = k.d, g = d.github, days = list(d.time?.daily);
      const diff = has(g.lines_added) || has(g.lines_deleted);
      k.el.append(frag(`${line('kick', L.kick, 80)}${hero(full(g.commits), 260)}${line('unit', L.unit, 420)}<div class="viz grid fade" style="--d:600ms"></div>
        ${diff ? `<div class="diff fade" style="--d:1500ms"><div class="diff__px"></div><p><b class="plus">+${compact(g.lines_added || 0)}</b><b class="minus">−${compact(g.lines_deleted || 0)}</b><span>lines</span></p></div>` : ''}
        ${statRow(L.stats, 1900)}${line('note', L.note, 2300)}`));
      countUp(k, g.commits, (v) => full(Math.round(v)), { dur: 1200 });
      const max = Math.max(...days.map((x) => x.commits || 0), 0);
      if (days.length > 1 && max > 0) {
        const pal = RAMPS.aurora.slice(1);
        const grid = dayGrid(k, days, (x) => (x.commits > 0 ? [0.3 + 0.7 * (x.commits / max), pal] : null), 96);
        k.el.querySelector('.grid').append(grid.el);
        k.tl.tween(650, 1000, (p) => grid.draw(p), ease.linear);
      }
      if (diff) {
        const px = new Px(k.cols, 5), total = (g.lines_added || 0) + (g.lines_deleted || 0);
        k.el.querySelector('.diff__px').append(px.canvas);
        k.tl.tween(1500, 700, (p) => {
          const a = Math.round((k.cols - 1) * ((g.lines_added || 0) / total));
          px.clear();
          px.rect(0, 0, Math.round(a * p), 5, C.lime);
          px.dither(a + 1, 0, Math.round((k.cols - 1 - a) * p), 5, 0.75, [C.void, C.bloom]);
          px.flush();
        }, ease.outCubic);
      }
    },
  },
  {
    id: 'months', title: 'Months', ramp: 'bloom', dur: 8000, align: 'middle', more: 'months',
    field: () => scene('stairs', 'bloom', { a: [6, 6, 1, 0] }),
    when: (d) => list(d.months).filter((m) => has(m.requests)).length > 0,
    render(k) {
      const L = k.L, d = k.d, rows = d.months.filter((m) => has(m.requests)).slice(-12);
      const max = Math.max(...rows.map((m) => m.requests));
      const roomy = rows.length <= 6;
      k.el.append(frag(`${line('kick', L.kick, 80)}<div class="viz"></div>${line('note', L.note, 2000)}`));
      const bars = barRows(k, rows.map((m) => ({
        label: roomy ? m.label : m.label.slice(0, 3), value: compact(m.requests), frac: m.requests / max,
        sub: roomy ? [str(m.top_project), modelLabel(m.top_model, d.models)].filter(Boolean).join(', ') : '',
      })), { ramp: RAMPS.bloom, labelW: roomy ? 102 : 42, valueW: 54, barRows: roomy ? 6 : 4, cls: roomy ? 'bars--roomy' : '' });
      k.el.querySelector('.viz').append(bars.el);
      k.tl.tween(500, 1500, (p) => bars.draw(p), ease.linear);
      rows.forEach((_, i) => k.tl.at(500 + (1500 * i * 0.35) / (1 + (rows.length - 1) * 0.35), () => k.fx.sound('step'))); // as each bar starts
    },
  },
  {
    id: 'firsts', title: 'Firsts', ramp: 'ice', dur: 8500, align: 'middle', more: 'firsts',
    field: () => scene('contour', 'ice', { a: [3, 2, 1, 0], seed: 9, gain: 0.8 }),
    when: (d) => list(d.firsts).filter((f) => str(f.what)).length > 0,
    render(k) {
      // Short stages (360x740 phones) fit five milestones with details; taller ones fit six.
      const L = k.L, rows = k.d.firsts.filter((f) => str(f.what)).slice(0, k.h < 760 ? 5 : 6);
      k.el.append(frag(`${line('say', L.kick, 80)}<ol class="firsts">${rows.map((f) => `<li><span class="label">${esc(dateTime(f.at))}</span><b>${esc(f.what)}</b>${str(f.detail) ? `<span class="firsts__d">${esc(f.detail)}</span>` : ''}</li>`).join('')}</ol>`));
      k.el.querySelectorAll('.firsts li').forEach((li, i) => k.tl.at(700 + i * 520, () => { li.classList.add('is-in'); k.fx.sound('node'); }));
    },
  },
  {
    id: 'type', title: 'Your type', ramp: 'slick', dur: 12000, align: 'middle', more: 'type',
    field: (d) => typeScene(d.personality),
    when: (d) => /^[DN][QP][TB][SF]$/i.test(str(d.personality?.code)),
    render(k) { renderType(k); },
  },
  {
    id: 'share', title: 'Share', ramp: 'slick', dur: 14000, align: 'middle', quiet: 'none',
    field: () => scene('contour', 'slick', { a: [2, 3, 1, 0], gain: 0.5 }),
    when: (d) => !!d.share && (has(d.share.tokens) || has(d.totals?.tokens)),
    render(k) { renderShare(k); },
  },
  {
    id: 'door', title: 'Dashboard', ramp: 'slick', dur: 0, align: 'bottom',
    field: () => scene('door', 'slick', { c: [0.5, 0.34], a: [0.1, 0.17, 7, 60] }),
    when: () => true,
    render(k) {
      const L = k.L;
      k.el.append(frag(`${line('say', L.kick, 120)}<div class="actions fade" style="--d:600ms" data-nonav data-nosave><button class="btn btn--main" type="button" data-go="dashboard">${esc(L.open)}</button><button class="btn" type="button" data-go="replay">${esc(L.replay)}</button></div>`));
      k.el.querySelector('[data-go="dashboard"]').addEventListener('click', () => k.nav.dashboard());
      k.el.querySelector('[data-go="replay"]').addEventListener('click', () => k.nav.replay());
    },
  },
];

export function cardsFor(data) {
  return CARDS.filter((c) => { try { return !!c.when(data); } catch { return false; } });
}
