// The dashboard: everything in the JSON, as titles and values. Lists are ranked rows that open to
// show every field; chart marks and shortened numbers show their full value in a tooltip.
import { compact, full, usd, usdFull, pct, ms, date, dateYear, dateTime, clock, hourLabel, esc, has, isNum, str, modelLabel, DAY_SHORT, DAY_NAMES, hoursText, weekday, parts } from './format.js';
import { typeFor, effortSorted, statusName, asPct } from '../copy.js';
import { drawField, scene, cellCss } from './dither.js';
import { isType, lookFor, axesFor, paintType } from './type.js';

const CAT = ['#8A70FF', '#E8742F', '#2AA89A', '#C2941A', '#E85A98', '#4C8DFF'];
const HEAT = ['#231D52', '#3A2C8C', '#5D45D6', '#8A70FF', '#D9CFFF'];
const list = (v) => (Array.isArray(v) ? v : []);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// A number shown short, with the whole thing one hover or long-press away.
function num(v, digits = 0) {
  if (!isNum(v)) return '';
  const short = compact(v), long = full(v, digits);
  return short === long ? short : `<span class="n" tabindex="0" data-full="${long}">${short}</span>`;
}
function money(v) {
  if (!isNum(v)) return '';
  const short = usd(v), long = usdFull(v);
  return short === long ? short : `<span class="n" tabindex="0" data-full="${long}">${short}</span>`;
}
const share = (v) => (isNum(v) ? pct(v) : '');
const dur = (v) => (has(v) ? ms(v) : '');
const model = (id, d) => esc(modelLabel(id, d.models));
const daysText = (n) => (has(n) ? `${n} ${n === 1 ? 'day' : 'days'}` : '');
const span = (s) => (s ? daysText(s.days) : '');
const range = (a, b) => (parts(a) && parts(b) && a !== b ? `${date(a)} to ${date(b)}` : parts(a) ? date(a) : '');

function tiles(items, cls = '') {
  const rows = items.filter((it) => it && it[1] !== '' && it[1] != null);
  if (!rows.length) return '';
  return `<dl class="tiles ${cls}">${rows.map(([label, value, sub]) => `<div><dt>${esc(label)}</dt><dd>${value}${sub ? `<small>${sub}</small>` : ''}</dd></div>`).join('')}</dl>`;
}

const kv = (items) => {
  const rows = items.filter((it) => it && it[1] !== '' && it[1] != null);
  return rows.length ? `<dl class="kv">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>` : '';
};

// rows: { name (html), value (html), frac 0..1, details: [[label, html]] }
function rows(items, { ranked = true } = {}) {
  if (!items.length) return '';
  return `<ol class="rows${ranked ? '' : ' rows--plain'}">${items.map((r, i) => {
    const head = `${ranked ? `<span class="rows__n">${i + 1}</span>` : ''}<span class="rows__name">${r.name}</span><span class="rows__v">${r.value}</span>${isNum(r.frac) ? `<span class="rows__bar"><i style="width:${(clamp01(r.frac) * 100).toFixed(2)}%"></i></span>` : ''}`;
    const body = r.details ? kv(r.details) : '';
    return body ? `<li><details><summary>${head}</summary>${body}</details></li>` : `<li><div class="rows__static">${head}</div></li>`;
  }).join('')}</ol>`;
}

// parts: { label, value, shown (html), color, glyph }
function segbar(items) {
  const partsIn = items.filter((p) => has(p.value));
  const total = partsIn.reduce((s, p) => s + p.value, 0);
  if (!total) return '';
  return `<div class="seg" role="img" aria-label="${esc(partsIn.map((p) => `${p.label} ${pct((p.value / total) * 100, 1)}`).join(', '))}">${partsIn.map((p) => `<i style="flex-grow:${p.value};background:${p.color}" data-tip="${esc(p.label)}\n${esc(p.tip || '')}${pct((p.value / total) * 100, 1)}"></i>`).join('')}</div>
    <ul class="legend2">${partsIn.map((p) => `<li><i style="background:${p.color}"></i><span>${p.glyph ? `<b class="glyph">${p.glyph}</b>` : ''}${esc(p.label)}</span><span>${p.shown}</span><span>${pct((p.value / total) * 100, 1)}</span></li>`).join('')}</ul>`;
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (v <= m * p) return m * p;
  return 10 * p;
}

// A plain bar chart. values[i] with tips[i]; ticks: [[index, label]].
function barChart(values, tips, { width, height = 120, ticks = [], fmt = compact, mark = -1, left = 42 }) {
  const n = values.length, top = 8, bottom = 20;
  const plotW = width - left - 2, plotH = height - top - bottom;
  const step = plotW / n, bw = Math.max(1, Math.floor(step) - (step >= 6 ? 2 : step >= 3 ? 1 : 0));
  const max = niceMax(Math.max(...values, 0));
  const y = (v) => top + plotH - (v / max) * plotH;
  let s = `<svg class="chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges" role="img">`;
  for (const g of [0, 0.5, 1]) {
    const yy = Math.round(y(max * g)) + 0.5;
    s += `<line class="grid" x1="${left}" x2="${width}" y1="${yy}" y2="${yy}"/><text class="tick" x="${left - 6}" y="${yy + 4}" text-anchor="end">${fmt(max * g)}</text>`;
  }
  values.forEach((v, i) => {
    const x = Math.round(left + i * step), h = v > 0 ? Math.max(1, Math.round((v / max) * plotH)) : 0;
    s += `<g class="mark${i === mark ? ' is-peak' : ''}" data-tip="${esc(tips[i])}"><rect class="hit" x="${x}" y="${top}" width="${Math.max(1, Math.ceil(step))}" height="${plotH}"/><rect class="bar" x="${x}" y="${top + plotH - h}" width="${bw}" height="${h}"/></g>`;
  });
  for (const [i, label] of ticks) s += `<text class="tick" x="${Math.round(left + i * step)}" y="${height - 5}">${esc(label)}</text>`;
  return s + '</svg>';
}

function heatmap(hm, width) {
  const left = 36, top = 16, gap = 2;
  const cw = Math.max(6, Math.floor((width - left) / 24)), ch = Math.min(28, Math.max(20, cw));
  const max = Math.max(...hm.flat(), 1);
  const level = (v) => (v <= 0 ? -1 : Math.min(4, Math.floor((v / max) * 5)));
  let s = `<svg class="chart heatmap" viewBox="0 0 ${left + 24 * cw} ${top + 7 * ch}" width="${left + 24 * cw}" height="${top + 7 * ch}" shape-rendering="crispEdges" role="img" aria-label="Requests by weekday and hour">`;
  for (const h of [0, 6, 12, 18]) s += `<text class="tick" x="${left + h * cw}" y="11">${String(h).padStart(2, '0')}</text>`;
  hm.forEach((row, wd) => {
    s += `<text class="tick" x="0" y="${top + wd * ch + ch / 2 + 4}">${DAY_SHORT[wd]}</text>`;
    row.forEach((v, h) => {
      const l = level(v);
      s += `<rect class="cell" x="${left + h * cw}" y="${top + wd * ch}" width="${cw - gap}" height="${ch - gap}" fill="${l < 0 ? 'var(--line)' : HEAT[l]}" data-tip="${DAY_NAMES[wd]} ${hourLabel(h)}\n${full(v)} requests"/>`;
    });
  });
  s += '</svg>';
  const key = `<p class="key"><span>${full(0)}</span>${HEAT.map((c) => `<i style="background:${c}"></i>`).join('')}<span>${num(max)}</span></p>`;
  const table = `<details class="tbl"><summary>Table</summary><div class="scroll"><table><thead><tr><th></th>${Array.from({ length: 24 }, (_, h) => `<th>${String(h).padStart(2, '0')}</th>`).join('')}</tr></thead><tbody>${hm.map((row, wd) => `<tr><th>${DAY_SHORT[wd]}</th>${row.map((v) => `<td>${full(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  return s + key + table;
}

const DAILY = [
  ['requests', 'Requests', (v) => full(v), compact],
  ['tokens', 'Tokens', (v) => full(v), compact],
  ['usd', 'Cost', (v) => usdFull(v), usd],
  ['threads', 'Threads', (v) => full(v), compact],
  ['commits', 'Commits', (v) => full(v), compact],
];

function dailyChart(days, key, width) {
  const [, label, long, short] = DAILY.find((m) => m[0] === key);
  const values = days.map((x) => x[key] || 0);
  const tips = days.map((x, i) => `${DAY_SHORT[weekday(x.date)] || ''} ${date(x.date)}\n${long(values[i])} ${key === 'usd' ? '' : label.toLowerCase()}`.trim());
  const ticks = [];
  days.forEach((x, i) => { const p = parts(x.date); if (p && (i === 0 || p.d === 1)) ticks.push([i, date(x.date)]); });
  if (ticks.length > 1 && ticks[1][0] - ticks[0][0] < 5) ticks.shift();
  const peak = values.indexOf(Math.max(...values));
  return barChart(values, tips, { width, height: width < 520 ? 170 : 220, ticks, fmt: short, mark: peak });
}

function dailyTable(days) {
  return `<details class="tbl"><summary>Table</summary><div class="scroll"><table><thead><tr><th>Day</th>${DAILY.map((m) => `<th>${m[1]}</th>`).join('')}</tr></thead><tbody>${days.map((x) => `<tr><th>${date(x.date)}</th>${DAILY.map((m) => `<td>${m[2](x[m[0]] || 0)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

const STATUS = {
  good: { color: 'var(--good)', glyph: '+' },
  warn: { color: 'var(--warn)', glyph: '!' },
  bad: { color: 'var(--bad)', glyph: '×' },
};

function sections(d, width) {
  const t = d.totals || {}, c = d.cost || {}, tm = d.time || {}, g = d.github || {}, th = d.threads || {}, r = d.records || {}, m = d.meta || {};
  const out = [];
  const add = (id, title, tone, wide, body) => { const html = body.filter(Boolean).join(''); if (html) out.push({ id, title, tone, wide, html }); };

  add('totals', 'Totals', 'lime', 12, [
    tiles([
      ['Tokens', num(t.tokens)], ['Requests', num(t.requests)], ['API cost', money(c.total_usd)],
      ['Active days', has(t.active_days) ? full(t.active_days) + (has(m.days) ? `<small>of ${m.days}</small>` : '') : ''],
      ['Threads', num(t.threads)], ['Sessions', num(t.sessions)], ['Projects', num(t.projects)], ['Tool calls', num(t.tool_calls)],
      ['Your turns', num(t.user_turns)], ['Subagents', num(t.subagents)], ['Active hours', has(t.active_hours) ? hoursText(t.active_hours) : ''], ['Failures', num(t.failures)],
    ], 'tiles--big'),
    segbar([
      { label: 'Cache read', value: t.cache_read, shown: num(t.cache_read), color: CAT[0] },
      { label: 'Cache write', value: t.cache_write, shown: num(t.cache_write), color: CAT[1] },
      { label: 'Output', value: t.output, shown: num(t.output), color: CAT[2] },
      { label: 'Input', value: t.input, shown: num(t.input), color: CAT[3] },
    ]),
    tiles([['Reasoning tokens', num(t.reasoning)]]),
  ]);

  add('cost', 'Cost', 'ember', 6, [
    tiles([
      ['At API prices', money(c.total_usd)], ['Per day', money(c.per_day_usd)], ['Plans', money(c.plan_usd)],
      ['Value', has(c.value_multiple) ? `${(Math.round(c.value_multiple * 10) / 10).toString()}×` : ''],
      ['Priciest day', c.most_expensive_day && has(c.most_expensive_day.usd) ? money(c.most_expensive_day.usd) : '', c.most_expensive_day ? date(c.most_expensive_day.date) : ''],
    ]),
    c.by_kind ? segbar([
      { label: 'Cache read', value: c.by_kind.cache_read, shown: money(c.by_kind.cache_read), color: CAT[0] },
      { label: 'Cache write', value: c.by_kind.cache_write, shown: money(c.by_kind.cache_write), color: CAT[1] },
      { label: 'Output', value: c.by_kind.output, shown: money(c.by_kind.output), color: CAT[2] },
      { label: 'Input', value: c.by_kind.input, shown: money(c.by_kind.input), color: CAT[3] },
    ]) : '',
    rows(list(c.by_model).filter((x) => has(x.usd)).map((x, i, a) => ({ name: model(x.model, d), value: money(x.usd), frac: x.usd / a[0].usd }))),
  ]);

  add('models', 'Models', 'bloom', 6, [
    rows(list(d.models).filter((x) => has(x.requests)).map((x) => ({
      name: esc(x.label || modelLabel(x.model)), value: num(x.requests), frac: (x.share || 0) / 100,
      details: [['Share', share(x.share)], ['Tokens', num(x.tokens)], ['Output', num(x.output)], ['Cost', money(x.usd)], ['First used', esc(dateTime(x.first))], ['Model', esc(x.model)]],
    }))),
  ]);

  const hm = list(tm.heatmap);
  const hmOk = hm.length === 7 && hm.every((row) => list(row).length === 24);
  const owl = tm.night_owl || {};
  add('time', 'Time', 'ice', 8, [
    hmOk ? heatmap(hm, Math.min(width, 760)) : '',
    tiles([
      ['Peak hour', isNum(tm.peak_hour) ? hourLabel(tm.peak_hour) : ''], ['Peak day', DAY_NAMES[tm.peak_weekday] || ''],
      ['Night owl score', has(owl.score) ? String(owl.score) : '', esc(str(owl.label))], ['After 22:00', has(owl.late_share) ? share(owl.late_share) : ''],
      ['Latest', esc(str(owl.latest))], ['Earliest', esc(str(tm.early_bird?.earliest))],
      ['Longest streak', span(tm.streak), range(tm.streak?.from, tm.streak?.to)], ['Current streak', span(tm.current_streak), range(tm.current_streak?.from, tm.current_streak?.to)],
    ]),
  ]);

  const eff = effortSorted(d.effort).filter((e) => has(e.requests));
  add('effort', 'Effort', 'bloom', 4, [
    rows(eff.map((e) => ({ name: esc(e.effort), value: num(e.requests), frac: (e.share || 0) / Math.max(...eff.map((x) => x.share || 0), 1), details: [['Share', share(e.share)]] })), { ranked: false }),
  ]);

  const days = list(tm.daily);
  if (days.length > 1) {
    const w = Math.min(width, 1160);
    add('days', 'Days', 'ice', 12, [
      `<div class="switch" role="radiogroup" aria-label="Measure">${DAILY.map((mm, i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-metric="${mm[0]}">${mm[1]}</button>`).join('')}</div>`,
      `<div class="daily" data-w="${w}">${dailyChart(days, 'requests', w)}</div>`,
      dailyTable(days),
    ]);
  }

  const hours = list(tm.hours), wds = list(tm.weekdays);
  if (hours.length === 24 || wds.length === 7) {
    const w = Math.min(width, 560);
    add('hours', 'Hours and weekdays', 'ice', 12, [
      '<div class="pair">',
      hours.length === 24 ? `<figure>${barChart(hours, hours.map((v, h) => `${hourLabel(h)}\n${full(v)} requests`), { width: w, ticks: [0, 6, 12, 18].map((h) => [h, String(h).padStart(2, '0')]), mark: hours.indexOf(Math.max(...hours)) })}</figure>` : '',
      wds.length === 7 ? `<figure>${barChart(wds, wds.map((v, i) => `${DAY_NAMES[i]}\n${full(v)} requests`), { width: w, ticks: DAY_SHORT.map((n, i) => [i, n]), mark: wds.indexOf(Math.max(...wds)) })}</figure>` : '',
      '</div>',
    ]);
  }

  const months = list(d.months).filter((x) => has(x.requests));
  add('months', 'Months', 'ice', 4, [
    rows(months.map((x) => ({
      name: esc(x.label || x.month), value: num(x.requests), frac: x.requests / Math.max(...months.map((y) => y.requests)),
      details: [['Tokens', num(x.tokens)], ['Cost', money(x.usd)], ['Threads', num(x.threads)], ['Commits', num(x.commits)], ['Active days', num(x.active_days)], ['Top project', esc(str(x.top_project))], ['Top model', model(x.top_model, d)]],
    })), { ranked: false }),
  ]);

  add('apps', 'Apps', 'lime', 4, [rows(list(d.apps).filter((x) => has(x.requests)).map((x, i, a) => ({ name: esc(x.app), value: num(x.requests), frac: x.requests / a[0].requests, details: [['Share', share(x.share)]] })))]);
  add('machines', 'Machines', 'lime', 4, [rows(list(d.machines).filter((x) => has(x.requests)).map((x, i, a) => ({ name: esc(x.label || x.machine), value: num(x.requests), frac: x.requests / a[0].requests, details: [['Share', share(x.share)]] })))]);

  add('projects', 'Projects', 'lime', 6, [
    rows(list(d.projects).filter((x) => has(x.requests)).map((x, i, a) => ({
      name: esc(x.name), value: num(x.requests), frac: x.requests / a[0].requests,
      details: [['Share', share(x.share)], ['Tokens', num(x.tokens)], ['Cost', money(x.usd)], ['Threads', num(x.threads)], ['Commits', num(x.commits)], ['First', esc(date(x.first))], ['Last', esc(date(x.last))], ['Top model', model(x.top_model, d)]],
    }))),
  ]);

  add('tools', 'Tools', 'lime', 6, [rows(list(d.tools).filter((x) => has(x.calls)).map((x, i, a) => ({ name: esc(x.name), value: num(x.calls), frac: x.calls / a[0].calls, details: [['Share', share(x.share)]] })))]);

  add('files', 'Files', 'lime', 6, [
    rows(list(d.files).filter((x) => has(x.edits)).map((x, i, a) => {
      const cut = x.path.lastIndexOf('/') + 1;
      return { name: `<span class="dir">${esc(x.path.slice(0, cut))}</span>${esc(x.path.slice(cut))}`, value: `${full(x.edits)}`, frac: x.edits / a[0].edits };
    })),
  ]);

  add('threads', 'Threads', 'lime', 6, [
    tiles([['Threads', num(th.count)], ['Average turns', has(th.avg_turns) ? String(th.avg_turns) : ''], ['Median turns', has(th.median_turns) ? String(th.median_turns) : ''], ['Subagents', num(th.subagents)], ['Delegated', num(th.delegated)]]),
    segbar([
      { label: 'Completed', value: th.completed, shown: num(th.completed), ...STATUS.good },
      { label: 'Interrupted', value: th.interrupted, shown: num(th.interrupted), ...STATUS.warn },
      { label: 'Failed', value: th.failed, shown: num(th.failed), ...STATUS.bad },
    ]),
    rows(list(th.by_project).filter((x) => has(x.threads)).map((x, i, a) => ({ name: esc(x.project), value: num(x.threads), frac: x.threads / a[0].threads }))),
  ]);

  const rec = [];
  const push = (label, value, lines) => { if (value) rec.push(`<li><span class="label">${esc(label)}</span><b>${value}</b>${lines.filter(Boolean).map((l) => `<span>${l}</span>`).join('')}</li>`); };
  if (r.busiest_day && has(r.busiest_day.requests)) push('Busiest day', esc(dateYear(r.busiest_day.date)), [`${num(r.busiest_day.requests)} requests, ${num(r.busiest_day.tokens)} tokens, ${money(r.busiest_day.usd)}`, esc(str(r.busiest_day.top_project))]);
  if (r.busiest_hour && has(r.busiest_hour.requests)) push('Busiest hour', esc(dateTime(r.busiest_hour.at)), [`${num(r.busiest_hour.requests)} requests`]);
  const thread = (x) => [[has(x.turns) ? `${full(x.turns)} turns` : '', has(x.messages) ? `${num(x.messages)} messages` : '', has(x.hours) ? `${x.hours} hours` : ''].filter(Boolean).join(', '), [has(x.tokens) ? `${num(x.tokens)} tokens` : '', has(x.usd) ? money(x.usd) : '', esc(str(x.project))].filter(Boolean).join(', ')];
  if (r.longest_thread && has(r.longest_thread.turns)) push('Longest thread', esc(str(r.longest_thread.title)) || `${full(r.longest_thread.turns)} turns`, thread(r.longest_thread));
  if (r.most_expensive_thread && has(r.most_expensive_thread.usd)) push('Most expensive thread', esc(str(r.most_expensive_thread.title)) || money(r.most_expensive_thread.usd), thread(r.most_expensive_thread));
  const req = (x) => [[esc(dateTime(x.at)), model(x.model, d), esc(str(x.project))].filter(Boolean).join(', ')];
  if (r.biggest_request && has(r.biggest_request.context)) push('Biggest request', `${num(r.biggest_request.context)} tokens in`, [has(r.biggest_request.output) ? `${num(r.biggest_request.output)} tokens out` : '', ...req(r.biggest_request)]);
  if (r.longest_output && has(r.longest_output.output)) push('Longest reply', `${num(r.longest_output.output)} tokens out`, [has(r.longest_output.context) ? `${num(r.longest_output.context)} tokens in` : '', ...req(r.longest_output)]);
  if (r.longest_turn && has(r.longest_turn.minutes)) push('Longest turn', ms(r.longest_turn.minutes * 60000), [esc(str(r.longest_turn.title)), esc(str(r.longest_turn.project))]);
  if (r.most_tools_in_turn && has(r.most_tools_in_turn.calls)) push('Most tool calls in a turn', full(r.most_tools_in_turn.calls), [esc(str(r.most_tools_in_turn.title)), esc(str(r.most_tools_in_turn.project))]);
  add('records', 'Records', 'lime', 6, [rec.length ? `<ul class="records">${rec.join('')}</ul>` : '']);

  if (has(g.commits) || has(g.prs_opened)) {
    add('github', 'GitHub', 'lime', 6, [
      tiles([
        ['Commits', num(g.commits)], ['PRs opened', num(g.prs_opened)], ['PRs merged', num(g.prs_merged)], ['Lines added', num(g.lines_added)], ['Lines deleted', num(g.lines_deleted)],
        ['Repos', num(g.repos_touched)], ['Commit streak', span(g.streak), range(g.streak?.from, g.streak?.to)], ['Commits per thread', has(g.commits_per_thread) ? String(g.commits_per_thread) : ''],
        ['Threads with commits', num(g.threads_with_commits)], ['Busiest day', g.busiest_day && has(g.busiest_day.commits) ? `${full(g.busiest_day.commits)}` : '', g.busiest_day ? date(g.busiest_day.date) : ''],
        ['First commit', g.first_commit && str(g.first_commit.at) ? esc(date(g.first_commit.at)) : '', g.first_commit ? esc([clock(g.first_commit.at), str(g.first_commit.repo)].filter(Boolean).join(', ')) : ''],
      ]),
      g.first_commit && str(g.first_commit.subject) ? kv([['First commit message', esc(g.first_commit.subject)]]) : '',
      rows(list(g.repos).filter((x) => has(x.commits)).map((x, i, a) => ({ name: esc(x.repo), value: num(x.commits), frac: x.commits / a[0].commits, details: [['Lines added', num(x.added)], ['Lines deleted', num(x.deleted)]] }))),
    ]);
  }

  const ca = d.cache || {};
  add('cache', 'Cache', 'ember', 4, [tiles([['Hit rate', has(ca.hit_rate) ? share(ca.hit_rate) : ''], ['Read', num(ca.read)], ['Written', num(ca.write)], ['Saved', money(ca.saved_usd)]])]);

  const sp = d.speed || {};
  const bySpeed = list(sp.by_model).filter((x) => has(x.ttft_p50_ms));
  add('speed', 'Speed', 'ice', 4, [
    tiles([['First token, median', dur(sp.ttft_p50_ms)], ['First token, p90', dur(sp.ttft_p90_ms)], ['Full reply, median', dur(sp.latency_p50_ms)], ['Full reply, p90', dur(sp.latency_p90_ms)], ['Slowest', dur(sp.slowest_ms)], ['Tokens per second', has(sp.tokens_per_sec_p50) ? String(sp.tokens_per_sec_p50) : '']]),
    rows(bySpeed.map((x) => ({ name: model(x.model, d), value: dur(x.ttft_p50_ms), frac: x.ttft_p50_ms / Math.max(...bySpeed.map((y) => y.ttft_p50_ms)), details: [['Full reply, median', dur(x.latency_p50_ms)], ['Tokens per second', has(x.tokens_per_sec_p50) ? String(x.tokens_per_sec_p50) : '']] })), { ranked: false }),
  ]);

  const f = d.failures || {};
  add('failures', 'Failures', 'ember', 4, [
    tiles([['Failed', num(f.count)], ['Rate', has(f.rate) ? pct(f.rate, 2) : ''], ['Worst day', f.worst_day && has(f.worst_day.count) ? full(f.worst_day.count) : '', f.worst_day ? date(f.worst_day.date) : '']]),
    rows(list(f.by_status).filter((x) => has(x.count)).map((x, i, a) => ({ name: `${esc(x.status)} <span class="dir">${esc(statusName(x.status))}</span>`, value: num(x.count), frac: x.count / a[0].count })), { ranked: false }),
  ]);

  const l = d.limits || {};
  const call = l.closest_call || {};
  add('limits', 'Limits', 'ember', 6, [
    tiles([
      ['Near misses', num(l.near_misses)], ['Peak use', isNum(asPct(l.max_utilization)) && l.max_utilization > 0 ? pct(asPct(l.max_utilization), 0) : ''], ['Windows maxed', num(l.windows_maxed)],
      ['Resets claimed', num(l.resets_claimed)], ['Resets available', num(l.resets_available)], ['Accounts', num(l.accounts)], ['Readings', num(l.readings)],
      ['Closest call', isNum(asPct(call.utilization)) && call.utilization > 0 ? pct(asPct(call.utilization), 0) : '', esc([str(call.window), dateTime(call.at)].filter(Boolean).join(', '))],
    ]),
  ]);

  const firsts = list(d.firsts).filter((x) => str(x.what));
  add('firsts', 'Firsts', 'ice', 6, [firsts.length ? `<ol class="timeline">${firsts.map((x) => `<li><span class="label">${esc(dateTime(x.at))}</span><b>${esc(x.what)}</b>${str(x.detail) ? `<span>${esc(x.detail)}</span>` : ''}</li>`).join('')}</ol>` : '']);

  const cmp = list(d.comparisons).filter((x) => has(x.value) && str(x.unit));
  add('units', 'In other units', 'bloom', 6, [cmp.length ? `<ul class="records">${cmp.map((x) => `<li><b>${num(Math.round(x.value * 100) / 100, 2)} ${esc(x.unit)}</b><span>${esc(str(x.text))}</span></li>`).join('')}</ul>` : '']);

  const p = d.personality, ty = typeFor(p);
  const typeLook = p && isType(ty.code) ? lookFor(ty.code) : null;
  if (typeLook) {
    // The code and the axis bars are canvases, drawn once the panel has a width (paintType below).
    const pole = (a, side) => `<span${a.win === side ? ' class="is-win"' : ''}><b>${esc(a.poles[side])}</b></span>`;
    add('type', 'Type', typeLook.name, 6, [
      `<div class="type"><div class="type__code" data-code role="img" aria-label="${esc(ty.code)}"></div><p class="type__name">${esc(ty.name)}</p></div>`,
      ty.blurb ? `<p class="prose">${esc(ty.blurb)}</p>` : '',
      `<ul class="axes">${axesFor(p, ty.code).map((a, i) => `<li>${pole(a, 0)}<i data-axis="${i}"></i>${pole(a, 1)}<em>${a.known ? a.share + '%' : ''}</em></li>`).join('')}</ul>`,
    ]);
  }

  const src = list(m.sources);
  const mt = m.matching || {};
  add('sources', 'Sources', 'bone', 12, [
    src.length ? `<ol class="srcs">${src.map((x) => {
      const ok = x.status === 'ok';
      return `<li><b>${esc(x.label || x.id)}</b><span class="status status--${ok ? 'good' : 'warn'}"><b class="glyph">${ok ? '+' : '!'}</b>${esc(ok ? 'OK' : x.status || 'unknown')}</span><span class="srcs__rows">${num(x.rows) || '0'} rows</span><span class="srcs__range">${esc(range(x.from, x.to))}</span><span class="srcs__note">${esc(str(x.note))}</span></li>`;
    }).join('')}</ol>` : '',
    tiles([['Proxy events', num(mt.proxy_events)], ['Matched', num(mt.matched)], ['Matched share', has(mt.matched_pct) ? share(mt.matched_pct) : ''], ['Unattributed requests', num(mt.unattributed_requests)], ['Attributed share', has(mt.attributed_pct) ? share(mt.attributed_pct) : '']]),
    rows(list(mt.by_source).filter((x) => has(x.records)).map((x) => ({ name: esc(src.find((s) => s.id === x.source)?.label || x.source), value: pct((x.matched / x.records) * 100, 1), frac: x.matched / x.records, details: [['Matched', num(x.matched)], ['Records', num(x.records)]] })), { ranked: false }),
    kv([
      ['Built', esc([dateTime(m.generated_at), parts(m.generated_at) ? String(parts(m.generated_at).y) : ''].filter(Boolean).join(' '))],
      ['Period', esc([range(m.from, m.to), daysText(m.days)].filter(Boolean).join(', '))],
      ['Timezone', esc(str(m.tz))],
    ]),
  ]);
  return out;
}

function tooltips(root) {
  const tip = document.getElementById('tip');
  let timer = 0;
  const place = (x, y) => {
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(window.innerWidth - r.width - 8, x - r.width / 2)) + 'px';
    tip.style.top = (y - r.height - 12 < 8 ? y + 18 : y - r.height - 12) + 'px';
  };
  const show = (el, x, y) => {
    const text = el.dataset.tip, fullV = el.dataset.full;
    if (text) { const [head, ...rest] = text.split('\n'); tip.innerHTML = `${esc(head)}${rest.length ? `<b>${esc(rest.join(' '))}</b>` : ''}`; }
    else if (fullV) tip.innerHTML = `<b>${esc(fullV)}</b>`;
    else return;
    tip.hidden = false;
    if (x == null) { const r = el.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top; }
    place(x, y);
  };
  const hide = () => { tip.hidden = true; };
  const target = (e) => e.target.closest?.('[data-tip], [data-full]');
  root.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const el = target(e); if (el) show(el, e.clientX, e.clientY); else hide(); });
  root.addEventListener('pointerleave', hide);
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const el = target(e);
    clearTimeout(timer);
    if (!el) return hide();
    // Chart marks answer a tap; shortened numbers answer a long press.
    timer = setTimeout(() => { show(el, e.clientX, e.clientY); timer = setTimeout(hide, 2600); }, el.dataset.tip ? 0 : 350);
  });
  root.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && tip.hidden) clearTimeout(timer); });
  root.addEventListener('focusin', (e) => { const el = target(e); if (el) show(el); });
  root.addEventListener('focusout', hide);
  window.addEventListener('scroll', hide, { passive: true });
}

// A pixel arrow onto a line: save.
const SAVE = `<svg viewBox="0 0 9 9" width="18" height="18" shape-rendering="crispEdges" aria-hidden="true">${[[4, 1, 1, 4], [2, 4, 5, 1], [3, 5, 3, 1], [4, 6, 1, 1], [1, 8, 7, 1]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join('')}</svg>`;

// Saves one panel as a picture, or every panel as a zip of pictures. On a touch screen that can
// share files they go to the share sheet instead.
async function savePanels(root, d, button) {
  if (root.dataset.saving) return;
  root.dataset.saving = '1';
  const all = button.dataset.save === 'all', label = button.innerHTML;
  const base = `claude-wrapped${d.meta?.year ? `-${d.meta.year}` : ''}`;
  try {
    const ex = await import('./export.js');
    const panels = all ? [...root.querySelectorAll('.panel')] : [button.closest('.panel')];
    const files = [];
    for (const [i, p] of panels.entries()) {
      if (all) button.textContent = `${i + 1} of ${panels.length}`;
      files.push(await ex.exportPanel(p, all ? `${base}-${String(i + 1).padStart(2, '0')}-${p.id.slice(2)}.png` : `${base}-${p.id.slice(2)}.png`));
      await new Promise((r) => setTimeout(r, 0));
    }
    const touch = window.matchMedia('(pointer: coarse)').matches && ex.canShare(files);
    if (!touch || (await ex.share(files)) !== 'shared') ex.download(files.length > 1 ? await ex.bundle(files, `${base}-dashboard.zip`) : files[0]);
  } catch (err) { console.error(err); }
  button.innerHTML = label;
  delete root.dataset.saving;
}

export function renderDashboard(root, d, { sample }) {
  const m = d.meta || {};
  const inner = () => Math.min(root.clientWidth || window.innerWidth, 1280) - 32 - (window.innerWidth >= 1100 ? 204 : 0);
  const secs = sections(d, inner());
  const year = m.year ? ` ${m.year}` : '';
  root.className = 'dash';
  root.innerHTML = `
    <header class="banner">
      <canvas class="px banner__field" aria-hidden="true"></canvas>
      <div class="banner__in">
        <div class="banner__text"><h1>Claude Wrapped${esc(year)}</h1><p>${[range(m.from, m.to), daysText(m.days)].filter(Boolean).join(', ')}${sample ? ' <em class="badge">Sample data</em>' : ''}</p></div>
        <div class="banner__acts"><a class="btn btn--main" href="#card=1">Play the story</a><button class="btn" type="button" data-save="all">Save all</button></div>
      </div>
    </header>
    <div class="dash__body">
      <nav class="jump" aria-label="Sections"><ul>${secs.map((s) => `<li><a href="#/dashboard/${s.id}" data-id="${s.id}">${esc(s.title)}</a></li>`).join('')}</ul></nav>
      <main class="panels">${secs.map((s) => `<section class="panel" id="s-${s.id}" data-tone="${s.tone}" style="--span:${s.wide}"><h2>${esc(s.title)}<button class="panel__save" type="button" data-save="${s.id}" data-nosave aria-label="Save ${esc(s.title)} as a picture">${SAVE}</button></h2>${s.html}</section>`).join('')}</main>
    </div>`;

  // The banner: one still frame of the field.
  const paint = () => {
    const c = root.querySelector('.banner__field'), cell = cellCss(), bw = root.querySelector('.banner').clientWidth, bh = root.querySelector('.banner').clientHeight;
    const cols = Math.ceil(bw / cell), rws = Math.ceil(bh / cell);
    c.width = cols; c.height = rws;
    c.style.width = cols * cell + 'px'; c.style.height = rws * cell + 'px';
    drawField(c.getContext('2d'), cols, rws, scene('contour', 'slick', { a: [0.9, 2.6, 1, 0], seed: 2, quiet: [0.42, 2], soft: 0.3 }), 4.2);
  };
  paint();

  paintType(root, d.personality);

  const daily = root.querySelector('.daily');
  if (daily) {
    let metric = 'requests';
    const days = list(d.time?.daily);
    root.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => {
      metric = b.dataset.metric;
      root.querySelectorAll('[data-metric]').forEach((o) => o.setAttribute('aria-checked', String(o === b)));
      daily.innerHTML = dailyChart(days, metric, +daily.dataset.w);
    }));
  }

  // Jump links scroll instead of changing the route's meaning; the hash still records the section.
  root.querySelector('.jump').addEventListener('click', (e) => {
    const a = e.target.closest('a[data-id]');
    if (!a) return;
    e.preventDefault();
    document.getElementById('s-' + a.dataset.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { history.replaceState(null, '', a.getAttribute('href')); } catch { /* file: URLs */ }
  });
  const links = new Map([...root.querySelectorAll('.jump a')].map((a) => [a.dataset.id, a]));
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        links.forEach((a) => a.classList.remove('is-on'));
        const a = links.get(en.target.id.slice(2));
        a?.classList.add('is-on');
        if (window.innerWidth < 1100) a?.scrollIntoView({ block: 'nearest', inline: 'center' });
      }
    }, { rootMargin: '-20% 0px -70% 0px' });
    root.querySelectorAll('.panel').forEach((p) => seen.observe(p));
  }

  // Everything above is rebuilt when the width changes; these two are bound once.
  if (root.dataset.bound) return;
  root.dataset.bound = '1';
  tooltips(root);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-save]'); if (b) savePanels(root, d, b); });
  let timer = 0, lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (root.hidden || window.innerWidth === lastW) return; lastW = window.innerWidth; renderDashboard(root, d, { sample }); }, 200);
  });
}
