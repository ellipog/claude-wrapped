// Every line of story copy, and the 16 Claude types. The names and blurbs here win over the
// `name` and `blurb` in the JSON.
//
// Most lines come from a pool: several ways to say it, some only offered when the data earns them
// (a 4 a.m. latest request, one project taking most of it, a streak that broke). pick() takes one
// per seed, so a replay reads differently while the story and the exports of it stay the same.
//
// Writing a pool:
// - ln`...` blanks the whole line when a value in it is missing, so a line never prints a hole.
// - A condition goes in front: `score >= 70 && ln`...``. Numbers from the JSON go through num()
//   first, because null compares like 0.
// - The small lines (note, foot) get two lines of 29 characters, the column of a 360 px phone.
//   one() leaves out a line that this data makes longer, and tools/screens/copytest.html checks
//   every pool on the page itself.
import { compact, full, usd, pct, ms, date, clock, hourLabel, parts, weekday, dayNumber, DAY_NAMES, has, isNum, str, plural, modelLabel } from './js/format.js';
import { pick } from './js/rng.js';

// code = night (D/N) + depth (Q/P) + build (T/B) + fleet (S/F)
export const TYPES = {
  DQTS: { name: 'Google With Extra Steps', blurbs: [
    'In, question, out. Daylight hours, one thread, no small talk. Claude has never once seen you coming.',
    'You treat Claude like a well-read stranger at a bus stop: one question, a nod, and gone before lunch.',
  ] },
  DQTF: { name: 'The Answer Shopper', blurbs: [
    'Quick questions, office hours, several Claudes at once. Nobody is on hold for long, least of all you.',
    'Every line lit, every call short. You ask the same thing three ways and keep the answer you liked.',
  ] },
  DQBS: { name: 'The One-Line Wonder', blurbs: [
    'One thread, one small fix, shipped before the coffee goes cold. Your diffs would fit on a napkin.',
    'You fix one thing between other things and are gone by five. The backlog fears you in short bursts.',
  ] },
  DQBF: { name: 'The Micromanager', blurbs: [
    'Small jobs, handed out in parallel, all before sundown. No task is too small to hand to someone else.',
    'You don\'t write code so much as dispatch it. A dozen tidy tasks out the door before the day shift ends.',
  ] },
  DPTS: { name: 'All Talk, No Commits', blurbs: [
    'Long daytime talks with one Claude and no hurry to write anything down. The thinking is the product. Allegedly.',
    'You came to discuss the problem, at length, in daylight. The code can wait. It has been waiting a while.',
  ] },
  DPTF: { name: 'Death by Committee', blurbs: [
    'Hard questions, put to a row of Claudes in office hours. You collect five opinions and keep the one you came in with.',
    'Why ask one Claude when you can hold a hearing. Long sessions, many witnesses, a verdict by five.',
  ] },
  DPBS: { name: 'The Tunnel Visionary', blurbs: [
    'Long builds in daylight, one thread at a time. You stay on a problem until it gives up or the sun does.',
    'Same bench, same thread, all day. You don\'t multitask. You outlast.',
  ] },
  DPBF: { name: 'The Middle Manager', blurbs: [
    'Big builds, many hands, office hours. You hold the plans, the agents pour the concrete, and everyone is home for dinner.',
    'You run a whole crew of Claudes on one large build and still clock off on time. Suspiciously well organised.',
  ] },
  NQTS: { name: 'The "u up?" Texter', blurbs: [
    'Short questions at hours when nobody else would pick up. Asked, settled, back to bed. Usually.',
    'It was late, you had a thought, and Claude was up. One question. Then, inevitably, one more.',
  ] },
  NQTF: { name: 'The Group Chat Menace', blurbs: [
    'Quick questions to a whole room of Claudes after dark. It is loud in there and you like it.',
    'After dark you open six threads, ask each one a small thing, and read the answers in no particular order.',
  ] },
  NQBS: { name: 'The Hotfix Gremlin', blurbs: [
    'In after dark, one small change, out again. By morning the bug is gone and so are you.',
    'You strike at night: one thread, one small diff, no witnesses. The commit message just says fix.',
  ] },
  NQBF: { name: 'The Token Arsonist', blurbs: [
    'Many small jobs, many agents, all after dark. Commits by sunrise, and a usage graph that never recovers.',
    'You brief a squad of Claudes at midnight and they are done before the tea is. So you brief another.',
  ] },
  NPTS: { name: 'The Rabbit Hole Tenant', blurbs: [
    'One long conversation, deep into the night, about something that began as a simple question. It was not.',
    'One Claude, one thread, 3 a.m., forty tangents. You only came in to ask something quick.',
  ] },
  NPTF: { name: 'The Midnight Cult Leader', blurbs: [
    'A circle of Claudes gathers after midnight to hear your hard questions. They all agree with you. Funny, that.',
    'You convene several Claudes after midnight to argue it out. The motion carries. Nothing gets built.',
  ] },
  NPBS: { name: 'The Cave Dweller', blurbs: [
    'Alone, at night, keeping one long build going until it is done. Daylight is a rumour you heard once.',
    'One thread, one build, long past midnight. Seasons pass. You do not look up.',
  ] },
  NPBF: { name: 'The Sleepless Overlord', blurbs: [
    'You work late, think long and never build alone. A fleet of agents takes shape on your night shift, and something launches by morning.',
    'Late hours, long thoughts and an army of agents. You don\'t sleep on a problem. You launch it at dawn.',
  ] },
};

export function typeFor(personality) {
  const code = str(personality?.code).toUpperCase();
  const t = TYPES[code];
  if (t) return { code, name: t.name, blurb: pick(`type.${code}`, t.blurbs) };
  return { code, name: str(personality?.name) || 'The Unclassifiable', blurb: str(personality?.blurb) };
}

// What each letter means, for the evidence lines on the type card.
export const POLES = {
  D: 'Day', N: 'Night', Q: 'Quick', P: 'Deep', T: 'Talk', B: 'Build', S: 'Solo', F: 'Fleet',
};

const STATUS_NAMES = { 400: 'bad request', 401: 'unauthorized', 403: 'forbidden', 404: 'not found', 408: 'timed out', 413: 'too large', 429: 'rate limited', 500: 'server error', 502: 'bad gateway', 503: 'unavailable', 504: 'gateway timeout', 529: 'overloaded' };
export const statusName = (code) => STATUS_NAMES[code] || 'error';

const EFFORT_ORDER = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultrathink'];
export function effortSorted(list) {
  const rank = (e) => { const i = EFFORT_ORDER.indexOf(e); return i < 0 ? EFFORT_ORDER.length : i; };
  return [...(list || [])].sort((a, b) => rank(a.effort) - rank(b.effort));
}
export const isHardEffort = (e) => EFFORT_ORDER.indexOf(e) >= EFFORT_ORDER.indexOf('high');

const cmp = (d, id) => (d.comparisons || []).find((c) => c.id === id && has(c.value));
const windowName = (w) => { const m = /^(\d+)\s*([dh])/.exec(w || ''); return m ? `${m[1]}-${m[2] === 'd' ? 'day' : 'hour'}` : str(w); };
export const asPct = (v) => (isNum(v) ? (v <= 1.5 ? v * 100 : v) : null);
const round1 = (v) => (Math.round(v * 10) / 10).toString();

// ---- pools ----------------------------------------------------------------------------------

// A number to compare with: NaN when the JSON has none, so every comparison with it is false.
const num = (v) => (isNum(v) ? v : NaN);
// a as a percentage of b.
const part = (a, b) => (isNum(a) && has(b) ? (a / b) * 100 : NaN);
// A name short enough to sit inside a line, or '' (which blanks the lines that use it).
const brief = (s, max = 14) => { const v = str(s).trim(); return v.length <= max ? v : ''; };
const first = (...lines) => lines.find((l) => typeof l === 'string' && l) || '';
// "1 token", "1.72B tokens".
const many = (n, word) => (has(n) ? `${compact(n)} ${plural(n, word)}` : '');

// A line with a hole in it is no line: one missing value blanks the whole thing.
const hole = (v) => v == null || v === false || v === '' || (typeof v === 'number' && !Number.isFinite(v));
const ln = (text, ...values) => (values.some(hole) ? '' : text.reduce((out, s, i) => out + s + (i < values.length ? values[i] : ''), ''));

// The column of a 360 px phone holds 29 characters of the text face, and a small line gets two
// lines of it. The face is monospaced, so counting characters is how the page will wrap it.
const COLUMN = 29;
const PLATE = 39; // the smaller text inside a records plate
function wraps(text, width) {
  let lines = 1, used = 0;
  for (const word of text.split(' ')) {
    if (used && used + 1 + word.length > width) { lines++; used = word.length; } else used += (used ? 1 : 0) + word.length;
  }
  return lines;
}

// One line from a pool. Entries drop out when they are false or empty (a condition that failed,
// a value that was missing) or when this data makes them run past two lines. The `plain` lines
// only join in when fewer than three others are left.
function one(key, lines, plain = [], width = COLUMN) {
  const ok = (l) => typeof l === 'string' && l !== '';
  const fits = (l) => wraps(l, width) <= 2;
  let pool = lines.filter(ok).filter(fits);
  if (pool.length < 3) pool = [...pool, ...plain.filter(ok).filter(fits)];
  if (!pool.length) pool = [...lines, ...plain].filter(ok); // nothing fits: a long line beats none
  return pick(key, pool);
}

const TOOL_QUIPS = {
  shell: ['When in doubt, shell out.', 'It would rather run it than guess.', 'Nothing a pipe couldn\'t fix.'],
  read: ['Look first, then leap.', 'Somebody had to read the code.', 'It did the reading. All of it.'],
  edit: ['Straight to the point.', 'Measure once, cut often.', 'No file was safe.'],
  grep: ['It was looking for something.', 'It knew it was in there somewhere.', 'Lost things, mostly yours.'],
  glob: ['It likes to know what is there.', 'A look around before anything else.', 'It checks the room first.'],
  write: ['A blank page never lasted long.', 'New files, no hesitation.', 'It starts from nothing a lot.'],
  agent: ['Why do it yourself.', 'Claude hired Claude.', 'Delegation, all the way down.'],
  search: ['It did its own research.', 'It looked it up so you didn\'t.', 'Sources were consulted.'],
  fetch: ['Somebody had to read the docs.', 'It read the manual. Imagine.', 'The docs got read, for once.'],
  todo: ['It does love a list.', 'Planning counts as work.', 'Lists about lists.'],
  mcp: ['Your own tools, most of all.', 'It took to your tools quickly.', 'You built it, Claude used it.'],
};

// The family of a tool, whatever the agent that logged it calls it.
function toolKind(name) {
  const n = str(name).toLowerCase();
  if (/^mcp[_:.-]/.test(n)) return 'mcp';
  if (/web.?search/.test(n)) return 'search';
  if (/web.?fetch|^fetch|^browse/.test(n)) return 'fetch';
  if (/^(bash|shell|local_shell|exec|exec_command|run_command|terminal|powershell)/.test(n)) return 'shell';
  if (/todo|update_plan/.test(n)) return 'todo';
  if (/^(edit|multiedit|apply_patch|str_replace|notebookedit|replace)/.test(n)) return 'edit';
  if (/^(read|view|cat|read_file)/.test(n)) return 'read';
  if (/^(grep|search|rg|ripgrep)/.test(n)) return 'grep';
  if (/^(glob|ls|list)/.test(n)) return 'glob';
  if (/^(write|create)/.test(n)) return 'write';
  if (/^(agent|task|spawn|delegate)/.test(n)) return 'agent';
  return '';
}

function fileKind(path) {
  const p = path.toLowerCase(), base = p.slice(p.lastIndexOf('/') + 1);
  if (/^(claude|agents|gemini)\.md$/.test(base) || base === '.cursorrules') return 'rules';
  if (/\.(mdx?|rst|txt|adoc)$/.test(base) || base.startsWith('readme')) return 'docs';
  if (/(^|[._-])(tests?|spec)([._-]|$)/.test(base) || /(^|\/)(__tests__|tests?|spec)\//.test(p)) return 'test';
  if (/\.(css|scss|sass|less)$/.test(base)) return 'css';
  if (/\.(json|ya?ml|toml|ini|lock)$/.test(base) || /^(dockerfile|makefile|\.env)/.test(base) || /\.config\.[a-z]+$/.test(base)) return 'config';
  if (/^(index|main|app|server|mod|lib|core)\.[a-z0-9]+$/.test(base)) return 'entry';
  return '';
}

// Saturdays and Sundays from one date to another, both included.
function weekendDays(from, to) {
  const a = dayNumber(from), z = dayNumber(to);
  if (a == null || z == null || z < a || z - a > 400) return 0;
  let n = 0;
  for (let i = a; i <= z; i++) if ((i + 3) % 7 >= 5) n++; // day 0 was a Thursday
  return n;
}

// A remark after a comparison's own text, when there is room for it on the second line.
const UNIT_ASIDES = {
  books: ['None have been published.', 'Reviews are pending.', 'No sequel is planned.'],
  read: ['Short memory.', 'It forgets.', 'Goldfish.'],
  wikipedia: ['Citations not included.', 'Fewer edit wars.', 'No citations needed.'],
  waiting: ['Or slept.', 'Or made tea.', 'Mostly waited.'],
};

const SCRATCH = /^(scratch|tmp|temp|test|tests|testing|playground|sandbox|untitled|demo|experiments?)$/i;

export const LINES = {
  intro(d) {
    const m = d.meta || {};
    const a = date(m.from), z = date(m.to);
    const span = a && z ? (a === z ? a : `${a} to ${z}`) : '';
    const n = has(m.days) && m.days < 330 ? m.days : 0;
    const days = n ? `${n} ${plural(n, 'day')}` : '';
    const line = n
      ? one('intro.line', [
        ln`${days} of you and Claude, ${span}.`,
        ln`${span}: ${days} of you and Claude.`,
        n > 1 && ln`${days}, ${span}. Claude kept the receipts.`,
        n > 1 && ln`${span}. ${days}, and the logs saw it all.`,
      ], [`${days} of you and Claude.`, n > 1 && `${days} of you and Claude. The logs saw it all.`])
      : one('intro.line', [
        'A year of you and Claude.',
        'A year of you and Claude, receipts included.',
        'A whole year of you and Claude. It is all in here.',
        'Twelve months of you and Claude, on the record.',
      ]);
    return { hero: String(m.year || ''), title: 'Claude Wrapped', line, hint: 'Tap to go on. Hold to pause.' };
  },

  tokens(d) {
    const T = d.totals || {}, tok = T.tokens, days = num(d.meta?.days);
    const wiki = cmp(d, 'wikipedia');
    const books = cmp(d, 'read') || cmp(d, 'books');
    let note = '', used = '';
    if (wiki) {
      const x = wiki.value >= 100 ? full(Math.round(wiki.value)) : round1(wiki.value), p = pct(wiki.value * 100);
      used = 'wikipedia';
      note = x === '1'
        ? one('tokens.note', ['About one English Wikipedia.', 'One English Wikipedia, give or take.', 'That is English Wikipedia, once through.'])
        : wiki.value >= 1 ? one('tokens.note', [
          `English Wikipedia, ${x} times over.`,
          `That is English Wikipedia, ${x} times.`,
          `Enough text to fill English Wikipedia ${x} times.`,
          `${x} English Wikipedias. Fewer citations, though.`,
        ])
        : one('tokens.note', [
          `${p} of English Wikipedia.`,
          `${p} of English Wikipedia. A solid start.`,
          `About ${p} of English Wikipedia, in tokens.`,
        ]);
    } else if (books) {
      const n = compact(books.value);
      used = books.id;
      note = one('tokens.note', [
        `About ${n} novels' worth of text.`,
        `That is about ${n} novels of text.`,
        `${n} novels' worth of text. Nobody proofread them.`,
      ]);
    } else if (has(T.output)) {
      note = one('tokens.note', [
        `${compact(T.output)} of them were Claude's own words.`,
        `${compact(T.output)} of them came back as answers.`,
      ]);
    }
    const perDay = days > 1 ? tok / days : NaN, A = compact(perDay);
    const cached = part(T.cache_read, tok), spoken = part(T.output, tok), thought = part(T.reasoning, T.output);
    const perReq = has(T.requests) ? tok / T.requests : NaN;
    const foot = one('tokens.foot', [
      perDay >= 1e6 && ln`${A} a day. Somewhere a GPU knows your name.`,
      perDay >= 1e8 && ln`${A} a day. A data centre felt that.`,
      perDay < 1e5 && ln`${A} a day. The servers barely noticed.`,
      cached >= 50 && cached <= 100 && ln`${pct(cached, 0)} of it was Claude re-reading its notes.`,
      spoken > 0 && spoken < 10 && ln`Only ${pct(spoken, 1)} of it was Claude talking. Good listener.`,
      thought >= 20 && thought <= 100 && ln`${pct(thought, 0)} of what Claude wrote, it wrote to itself.`,
      perReq >= 5e4 && ln`${compact(perReq)} tokens a request. You don't travel light.`,
      perReq >= 1 && perReq < 3e3 && ln`${many(Math.round(perReq), 'token')} a request. Short and to the point.`,
    ], [ln`${A} on an average day.`]);
    return { kick: one('tokens.kick', ['Together you pushed', 'You two went through', 'Between you, that makes']), unit: 'tokens', note, foot, usedComparison: used };
  },

  requests(d) {
    const T = d.totals || {}, req = T.requests, act = T.active_days, days = d.meta?.days;
    let note = '';
    if (has(act) && has(days) && days >= act) {
      const off = days - act, gone = off / days;
      note = off === 0
        ? one('requests.note', days > 1 ? [
          `On all ${days} days. Not one day off.`,
          `${days} days out of ${days}. Not one day off.`,
          `Every one of the ${days} days. Claude noticed.`,
        ] : ['Across 1 day.'])
        : one('requests.note', [
          `On ${act} of ${days} days. You took ${off} off.`,
          off > 1 && `${act} of ${days} days. The other ${off} remain unexplained.`,
          off === 1 && `On ${act} of ${days} days. One day is unaccounted for.`,
          gone <= 0.15 && `You missed ${off} ${plural(off, 'day')} out of ${days}. Claude kept count.`,
          gone <= 0.15 && `${act} of ${days} days. Near-perfect attendance.`,
          gone > 0.15 && gone < 0.5 && `On ${act} of ${days} days. A healthy distance.`,
          gone >= 0.5 && `On ${act} of ${days} days. You have other hobbies.`,
          gone >= 0.5 && `${act} of ${days} days. The rest, you managed alone.`,
        ]);
    } else if (has(act)) note = `Across ${act} ${plural(act, 'day')}.`;
    const per = has(act) ? req / act : NaN, P = full(Math.round(per));
    const perTurn = has(T.user_turns) ? Math.round(req / T.user_turns) : NaN;
    const perThread = has(T.threads) ? Math.round(req / T.threads) : NaN;
    const foot = one('requests.foot', [
      per >= 1440 && ln`${P} a day. About ${full(Math.round(per / 1440))} a minute, asleep or not.`,
      per >= 500 && ln`${P} a day. Nobody types that fast. You had help.`,
      per >= 30 && per < 500 && ln`${P} a day when you showed up. A civil amount.`,
      per >= 1 && per < 30 && ln`${P} a day. Claude had time for other people.`,
      perTurn >= 3 && `You say one thing. Claude makes ${full(perTurn)} calls about it.`,
      num(T.sessions) >= 10 && `${full(T.sessions)} sessions. You kept coming back.`,
      perThread >= 50 && `${full(perThread)} requests a thread. You don't do quick chats.`,
      perThread >= 1 && perThread <= 5 && `${perThread} ${plural(perThread, 'request')} a thread. In and out.`,
    ], [ln`${P} a day when you showed up.`]);
    return { kick: one('requests.kick', ['Claude picked up', 'Claude answered', 'You sent Claude']), unit: 'requests', note, foot };
  },

  model(d) {
    const [top, ...rest] = d.models;
    const n = rest.length, second = rest[0];
    const s = num(top.share), s2 = num(second?.share);
    const name2 = second ? brief(second.label || modelLabel(second.model), 12) : '';
    const id = str(top.model).toLowerCase(), claude = id.startsWith('claude-');
    const family = str(top.family).toLowerCase() || (/opus|sonnet|haiku/.exec(id) || [''])[0];
    const ahead = s < 50 && n > 0; // came first without a majority
    const note = n === 0
      ? one('model.note', ['No competition.', 'One model, start to finish. Loyal.', 'You never even looked at another one.', 'Nobody else got a turn.'])
      : one('model.note', [
        s >= 60 && n > 1 && `The other ${n} shared what was left.`,
        s >= 60 && n === 1 && 'The other one got what was left.',
        s >= 90 && s < 100 && `Everything else got ${pct(100 - s)}. Crumbs.`,
        s >= 60 && s >= 2.5 * s2 && ln`${name2} came second with ${pct(s2)}. A distant second.`,
        s < 60 && 'It was closer than it looks.',
        s < 60 && s2 > 0 && ln`${name2} was right behind with ${pct(s2)}.`,
        s < 45 && n >= 2 && 'No clear favourite. You play the field.',
        s - s2 > 0 && s - s2 < 5 && ln`Only ${round1(s - s2)} points ahead of ${name2}. Photo finish.`,
        s >= 50 && n >= 3 && `You tried ${n + 1} models and kept coming back to this one.`,
        claude && family === 'opus' && s >= 50 && 'You order from the top shelf. Noted.',
        claude && family === 'opus' && s >= 50 && 'The big one, naturally.',
        claude && family === 'haiku' && s >= 50 && 'Fast and cheap. You know what you like.',
        claude && family === 'sonnet' && s >= 50 && 'The sensible middle. Very grown-up.',
        id && !claude && 'Claude Wrapped. Winner: not Claude. Awkward.',
      ], ['The others shared what was left.']);
    return {
      kick: one('model.kick', ahead
        ? ['One model came out on top.', 'You had a favourite. Just.', 'One model edged out the rest.']
        : ['One model did most of the talking.', 'You had a favourite.', 'One model got most of the calls.']),
      ask: one('model.ask', ['Guess which.', 'Go on, guess.', 'Which one?']),
      label: 'Your top model',
      share: has(top.share) ? `${pct(top.share)} of all requests` : '',
      right: one('model.right', ['Called it.', 'You know yourself.', 'Right first time.', 'Correct. You were there.']),
      wrong: one('model.wrong', ['Not this time.', 'Wrong one.', 'Nope. You\'d think you\'d know.', 'No. It was this one.']),
      note,
    };
  },

  effort(d) {
    const list = effortSorted(d.effort);
    const at = (name) => num(list.find((e) => e.effort === name)?.share);
    const hard = list.filter((e) => isHardEffort(e.effort)).reduce((s, e) => s + (e.share || 0), 0);
    const lead = str([...list].sort((a, b) => (b.share || 0) - (a.share || 0))[0]?.effort);
    const low = at('low'), max = at('max'), ultra = at('ultrathink'), medium = at('medium'), high = at('high');
    const heavy = ['xhigh', 'max', 'ultrathink'].includes(lead), light = ['minimal', 'low'].includes(lead);
    const note = one('effort.note', [
      low > 0 && low < 15 && `Low got ${pct(low)}. You don't ask small questions.`,
      low > 0 && low < 15 && `Low got ${pct(low)}. Nothing you ask is ever simple.`,
      low >= 15 && low < 40 && `Low got ${pct(low)}. A fair share of quick ones.`,
      high > 0 && high < 25 && `High got ${pct(high)}. You save it for the hard ones.`,
      low >= 40 && `Low got ${pct(low)}. Quick questions count too.`,
      low >= 40 && `${pct(low)} on low. You know when not to overthink it.`,
      heavy && `Most of it ran on ${lead}. Every ask is the big one.`,
      lead === 'high' && 'Most of it ran on high. Thorough is your default.',
      lead === 'medium' && 'Most of it ran on medium. Sensible to a fault.',
      light && `Most of it ran on ${lead}. Brisk.`,
      lead === 'none' && 'Most of it ran with thinking off. Brisk.',
      max > 0 && max < 25 && `Max got ${pct(max)}. For when it had to be right.`,
      max >= 25 && `${pct(max)} ran on max. You don't do "good enough".`,
      ultra > 0 && `Ultrathink got ${pct(ultra)}. Saved for the bad days.`,
      hard >= 50 && medium >= 15 && `Medium got ${pct(medium)}. The rest, you weren't taking chances.`,
      hard > 0 && hard <= 25 && 'Mostly light thinking. You trust the first answer.',
      hard >= 90 && 'Almost nothing got the quick treatment.',
    ], [lead === 'none' ? 'Most of it ran with thinking off.' : ln`Most of it ran on ${lead}.`]);
    return { kick: one('effort.kick', ['How hard you made it think', 'How hard Claude had to think', 'The effort you asked for']), hard, unit: 'ran on high effort or more', note };
  },

  week(d) {
    const t = d.time, ph = num(t.peak_hour), pd = num(t.peak_weekday);
    const H = hourLabel(ph), D = DAY_NAMES[pd];
    const note = one('week.note', [
      ln`Loudest hour: ${H}. Loudest day: ${D}.`,
      ln`Peak hour: ${H}. Peak day: ${D}.`,
      ln`Busiest hour: ${H}. Busiest day: ${D}.`,
      ln`${D}s at ${H}. That's when it gets loud.`,
    ], [first(ln`Loudest hour: ${H}.`, ln`Loudest day: ${D}.`)]);
    const hours = Array.isArray(t.hours) && t.hours.length === 24 && t.hours.every(isNum) && Math.max(...t.hours) > 0 ? t.hours : null;
    const q = hours ? hours.indexOf(Math.min(...hours)) : NaN, Q = hourLabel(q);
    const week = Array.isArray(t.weekdays) && t.weekdays.length === 7 && t.weekdays.every(isNum) ? t.weekdays : null;
    const weekend = week ? part(week[5] + week[6], week.reduce((s, v) => s + v, 0)) : NaN;
    const foot = one('week.foot', [
      q >= 2 && q <= 8 && ln`Quietest at ${Q}. Presumably you were asleep.`,
      q >= 9 && q <= 17 && ln`Quietest at ${Q}. Lunch, or a meeting.`,
      (q >= 18 || q <= 1) && ln`Quietest at ${Q}. You do have an evening.`,
      ln`${Q} is the quiet hour. Even you stop sometimes.`,
      (ph >= 22 || ph <= 4) && 'Loudest after dark. Daylight is for other people.',
      ph >= 5 && ph <= 8 && 'Loudest before breakfast. The kettle can wait.',
      ph >= 9 && ph <= 17 && 'Loudest in office hours. Suspiciously well behaved.',
      ph >= 18 && ph <= 21 && 'Loudest in the evening. Dinner can wait, apparently.',
      weekend >= 33 && `${pct(weekend, 0)} of it landed on weekends. Rest is a rumour.`,
      weekend >= 12 && weekend < 33 && `Weekends took ${pct(weekend, 0)}. You do rest. A bit.`,
      weekend > 0 && weekend < 12 && `Weekends took ${pct(weekend, 0)}. Strictly a weekday thing.`,
      weekend === 0 && 'Nothing on weekends at all. Boundaries.',
      pd >= 5 && 'Your loudest day is on the weekend. Of course it is.',
      pd === 0 && 'The week starts loud. Weekend ideas, clearly.',
      pd === 4 && 'The week ends loud. Nothing risky about that.',
      pd >= 1 && pd <= 3 && 'Loudest midweek. Mondays are for warming up.',
    ], [ln`Nothing much happens at ${Q}.`]);
    return { kick: one('week.kick', ['Your week, hour by hour', 'When you show up', 'A week of you, by the hour']), note, foot };
  },

  night(d) {
    const n = d.time.night_owl, s = num(n.score), late = num(n.late_share);
    const latest = str(n.latest), early = str(d.time.early_bird?.earliest);
    const lh = latest ? parseInt(latest, 10) : NaN, eh = early ? parseInt(early, 10) : NaN;
    const P = late > 0 ? pct(late) : '';
    const note = one('night.note', [
      ln`${P} of requests landed between 22:00 and 05:00.`,
      ln`${P} of it happened between 22:00 and 05:00.`,
      ln`Between 22:00 and 05:00: ${P} of everything.`,
      ln`${P} of your requests came in between 22:00 and 05:00.`,
    ]);
    const foot = one('night.foot', [
      lh < 6 && eh >= 4 && eh <= 8 && ln`Latest ${latest}, earliest ${early}. Possibly one shift.`,
      lh >= 3 && lh <= 5 && ln`Latest: ${latest}. The birds had already started.`,
      lh <= 2 && ln`Latest: ${latest}. "One more prompt," you said.`,
      s >= 70 && ln`Latest: ${latest}. Your pillow stopped waiting up.`,
      s >= 70 && ln`Latest: ${latest}. The moon has seen a lot of you.`,
      s >= 40 && s < 70 && ln`Latest: ${latest}. Not nocturnal, just committed.`,
      s >= 40 && s < 70 && ln`Earliest ${early}, latest ${latest}. Flexible hours.`,
      s < 40 && lh >= 18 && ln`Latest: ${latest}. You have a bedtime and you use it.`,
      s < 40 && lh < 6 && ln`Latest: ${latest}. A rare lapse, by the look of it.`,
      s < 40 && eh <= 7 && ln`Earliest: ${early}. Morning people are real.`,
      late >= 50 && 'More of this happened in the dark than not.',
    ], [first(ln`Latest: ${latest}. Earliest: ${early}.`, ln`Latest: ${latest}.`)]);
    return { kick: str(n.label) ? `${n.label} score` : 'Night owl score', unit: 'of 100', note, foot };
  },

  day(d) {
    const b = d.records.busiest_day, T = d.totals || {};
    const wd = weekday(b.date), w = wd == null ? NaN : wd, D = DAY_NAMES[w];
    const N = full(b.requests), secs = 86400 / b.requests, whole = Math.max(1, Math.round(secs));
    const every = secs < 90 ? `${whole} ${plural(whole, 'second')}` : secs < 3600 ? `${Math.round(secs / 60)} minutes` : '';
    const usual = has(T.requests) && has(T.active_days) ? b.requests / (T.requests / T.active_days) : NaN;
    const slice = part(b.requests, T.requests);
    const note = one('day.note', [
      ln`${N} requests. One every ${every}, around the clock.`,
      ln`${N} requests. That's one every ${every}, all day.`,
      usual >= 1.5 && `${N} requests, ${round1(usual)}× a normal day.`,
      slice >= 3 && slice < 100 && `${N} requests: ${pct(slice, 1)} of everything, in one day.`,
      b.requests < 50 && `${N} ${plural(b.requests, 'request')}. Big is relative.`,
    ], [`${N} ${plural(b.requests, 'request')}.`]);
    const U = has(b.usd) ? usd(b.usd) : '', proj = brief(b.top_project), tok = many(b.tokens, 'token');
    const foot = one('day.foot', [
      ln`${U} at API prices. ${proj} had it coming.`,
      ln`${U} at API prices. ${proj} was hungry.`,
      ln`${tok} that day, mostly on ${proj}.`,
      w >= 5 && ln`A ${D}, no less. ${U} at API prices.`,
      w === 0 && ln`A Monday. ${U} at API prices. Strong start.`,
      w === 4 && ln`A Friday. ${U} of API and, one hopes, no deploy.`,
      w >= 1 && w <= 3 && ln`An ordinary ${D}, apart from the ${U}.`,
      ln`${U} at API prices. Quite a ${D}.`,
      !proj && ln`${U} at API prices. Something had it coming.`,
      !proj && ln`${tok} that day. ${U} at API prices.`,
    ], [first(ln`${U} at API prices, mostly on ${proj}.`, ln`${U} at API prices.`)]);
    return { kick: one('day.kick', ['Your biggest day', 'One day stood out', 'The big one']), hero: date(b.date), sub: D || '', note, foot };
  },

  streak(d) {
    const s = d.time.streak, cur = d.time.current_streak, n = s.days;
    const F = date(s.from), Z = date(s.to);
    const note = n === 1
      ? one('streak.note', ['One day at a time. Literally.', ln`Just ${F}. A streak of one still counts.`])
      : one('streak.note', [
        ln`${F} to ${Z} without a day off.`,
        ln`${F} to ${Z}. Not one day skipped.`,
        ln`Every single day from ${F} to ${Z}.`,
        n >= 7 && ln`${F} to ${Z}, weekends and all.`,
      ]);
    const live = num(cur?.days), going = live >= 2 && !!str(s.from) && cur.from === s.from;
    const ended = !!str(s.to) && str(d.meta?.to) > s.to; // the data runs on after the streak
    const weekends = weekendDays(s.from, s.to);
    const foot = going
      ? one('streak.foot', ['And it is still going.', 'Still going. Don\'t look down.', `Still going. Day ${full(n + 1)} is waiting.`, 'It has not ended yet. No pressure.'])
      : one('streak.foot', [
        live >= 2 && `Then it broke. You're ${full(live)} days into the next one.`,
        weekends >= 2 && weekends <= n && `${full(weekends)} weekend days went into it. They weren't asked.`,
        n >= 14 && `${full(Math.floor(n / 7))} weeks without a break. Even Claude gets resets.`,
        n >= 5 && `By day ${full(n)} Claude was expecting you.`,
        n >= 4 && n < 14 && `${n} days straight. Then, presumably, a life.`,
        n >= 4 && ended && !(live >= 2) && 'Then one day you didn\'t show. Claude coped.',
        n > 1 && n <= 3 && 'You like your days off. Reasonable.',
        n > 1 && n <= 3 && `${n} days. Commitment comes in many sizes.`,
      ], [live >= 2 && `Current streak: ${full(live)} days and counting.`]);
    return { kick: one('streak.kick', ['Longest streak', 'Your longest run', 'Longest unbroken run']), unit: `${plural(n, 'day')} in a row`, note, foot };
  },

  projects(d) {
    const list = d.projects, top = list[0], total = num(d.totals?.projects);
    const name = brief(top.name), s = num(top.share), P = s > 0 ? pct(s) : '';
    const TH = has(top.threads) ? `${full(top.threads)} ${plural(top.threads, 'thread')}` : '';
    const solo = list.length === 1;
    const note = solo
      ? one('projects.note', [
        ln`All of it went to ${name}: ${TH}.`,
        ln`${name}, and nothing but ${name}.`,
        ln`${TH}, every one of them on ${name}.`,
        ln`${name} got everything. It has no rivals.`,
      ], ['One project got all of it.', 'One project, and nothing else.'])
      : one('projects.note', [
        ln`${name} took ${P} of everything: ${TH}.`,
        ln`${P} of everything went to ${name}. ${TH}.`,
        ln`${TH} on ${name} alone. ${P} of everything.`,
        s >= 60 && ln`${name} took ${P}. The rest were side quests.`,
        SCRATCH.test(name) && ln`${name} took ${P}. So much for throwaway.`,
        s >= 25 && s < 60 && ln`${name} took ${P}. A favourite, not an obsession.`,
        s < 25 && list.length >= 4 && ln`${name} led with just ${P}. You spread it around.`,
        !name && ln`Number one took ${P} of everything: ${TH}.`,
        !name && ln`${TH} on the top project alone.`,
        !name && s >= 60 && ln`${P} went to one project. The rest were side quests.`,
        !name && s < 60 && ln`The top project took ${P}. A favourite, not an obsession.`,
      ], [first(ln`${name} took ${P} of everything.`, ln`Number one took ${P} of everything.`, ln`${name} came first.`, 'One project came first.')]);
    const top3 = list.slice(0, 3).reduce((sum, p) => sum + (num(p.share) || 0), 0);
    const junk = list.slice(1).find((p) => SCRATCH.test(str(p.name).trim()) && has(p.share));
    const foot = one('projects.foot', [
      total >= 20 && `${full(total)} projects in total. Some of them are even finished.`,
      total >= 10 && `${full(total)} projects. Finishing them is a separate statistic.`,
      total >= 6 && total < 10 && `${total} projects in total. A manageable number of tabs.`,
      total >= 2 && total <= 3 && `${total} projects in total. Focused.`,
      total === 1 && 'One project. No side quests at all.',
      total >= 6 && top3 > 0 && top3 < 100 && `The top three took ${pct(top3, 0)}. The other ${full(total - 3)} got scraps.`,
      junk && `Even ${junk.name.trim()} got ${pct(junk.share)}. So much for throwaway.`,
      has(top.usd) && ln`${name} alone ran up ${usd(top.usd)} at API prices.`,
      has(top.commits) && ln`${full(top.commits)} ${plural(top.commits, 'commit')} landed in ${name}. It can take it.`,
    ], [total > list.length && `${full(total)} projects in total.`]);
    return { kick: one('projects.kick', ['Where it all went', 'What you worked on', 'What got your attention']), note, foot };
  },

  tools(d) {
    const top = d.tools[0], name = brief(top.name), s = num(top.share), P = s > 0 ? pct(s) : '';
    const total = has(d.totals?.tool_calls) ? d.totals.tool_calls : d.tools.reduce((sum, t) => sum + (num(t.calls) || 0), 0);
    const perTurn = has(d.totals?.user_turns) ? Math.round(total / d.totals.user_turns) : NaN;
    const lead = first(ln`${P} were ${name}.`, ln`${name} came first.`, ln`Your top tool took ${P}.`, 'One tool came first.');
    const note = one('tools.note', [
      ...(TOOL_QUIPS[toolKind(top.name)] || []).map((quip) => `${lead} ${quip}`),
      s >= 50 && ln`${P} were ${name}. A one-tool band.`,
      perTurn >= 5 && `${full(perTurn)} tool calls per message. You talk, Claude does.`,
      d.tools.length >= 8 && ln`${d.tools.length} different tools, and ${name} still took ${P}.`,
    ], [`${lead} Every toolbox has a favourite.`]);
    return { kick: one('tools.kick', ['What Claude reached for', 'Claude didn\'t just talk', 'Claude got its hands dirty']), unit: 'tool calls', note };
  },

  files(d) {
    const [top, second] = d.files, T = d.totals || {}, days = num(d.meta?.days);
    const per = top.edits / days, n = full(Math.round(per));
    const path = str(top.path), base = brief(path.slice(path.lastIndexOf('/') + 1)), kind = fileKind(path);
    const regular = num(T.active_days) / days >= 0.8; // nearly no days off
    const gap = second && has(second.edits) ? top.edits - second.edits : NaN;
    const ratio = second && has(second.edits) ? top.edits / second.edits : NaN;
    const note = one('files.note', [
      per >= 2 && regular && `${n} a day. It never got a day off either.`,
      per >= 2 && `${n} a day. Surely it is finished by now.`,
      per >= 2 && `${n} edits a day. It has seen things.`,
      per >= 5 && `${n} a day. A rewrite would have been quicker.`,
      per < 2 && 'More than any other file. It knows what it did.',
      kind === 'rules' && 'You edited the instructions more than the code.',
      kind === 'docs' && 'Your most edited file is documentation. Unheard of.',
      kind === 'test' && 'Your most edited file is a test. Well raised.',
      kind === 'css' && 'It is CSS. It is always CSS.',
      kind === 'config' && 'Your most edited file is config. Of course it is.',
      kind === 'entry' && ln`Everything goes through ${base}, apparently.`,
      ratio >= 2 && `${round1(ratio)}× the runner-up. It wasn't close.`,
      gap > 0 && ratio < 2 && `${full(gap)} edits clear of second place.`,
    ], ['More than any other file.']);
    return { kick: one('files.kick', ['One file took the most edits', 'One file got it worst', 'The file that never rested']), unit: plural(top.edits, 'edit'), note };
  },

  records(d) {
    const r = d.records || {};
    const out = [];
    const t = r.longest_thread;
    if (t && has(t.turns)) {
      const TU = `${full(t.turns)} ${plural(t.turns, 'turn')}`, hours = num(t.hours);
      const H = hours > 0 ? round1(hours) : '', M = has(t.messages) ? full(t.messages) : '';
      const bits = [TU];
      if (H) bits.push(`${H} ${plural(hours, 'hour')}`);
      if (M) bits.push(`${M} ${plural(t.messages, 'message')}`);
      const detail = one('records.thread', [
        hours >= 24 && `${TU} over ${H} hours. It outlasted a day.`,
        hours >= 6 && hours < 24 && `${TU} over ${H} hours. A full shift, one thread.`,
        t.turns >= 50 && `${TU}. A new thread was right there.`,
        t.turns >= 50 && ln`${TU} and ${M} messages. Nobody wanted to start over.`,
        t.turns < 10 && `${TU}. You keep it short.`,
      ], [bits.join(', ')], PLATE);
      out.push({ label: 'Longest thread', value: str(t.title) || TU, detail, quote: !!str(t.title) });
    }
    const q = r.biggest_request;
    if (q && has(q.context)) {
      const when = [date(q.at), clock(q.at)].filter(Boolean).join(', '), proj = str(q.project);
      const where = [when, proj].filter(Boolean).join(', ');
      const hh = parts(q.at)?.hh, pages = Math.round((q.context * 0.75) / 300);
      const detail = one('records.request', [
        pages >= 20 && ln`${when}. About ${full(pages)} pages of reading at once.`,
        hh != null && hh < 5 && ln`${where}. At that hour, of course.`,
        proj && q.context >= 5e5 && ln`${where}. The whole repo, by the look of it.`,
        q.context >= 1e5 && ln`${where}. You packed for a long trip.`,
      ], [where], PLATE);
      out.push({ label: 'Biggest request', value: `${compact(q.context)} tokens in`, detail });
    }
    const o = r.longest_output;
    if (o && has(o.output)) {
      const pages = Math.round((o.output * 0.75) / 300), P = pages >= 2 ? full(pages) : '';
      const detail = one('records.reply', [
        ln`About ${P} pages in one go. You did ask.`,
        ln`About ${P} pages without stopping for breath.`,
        pages >= 10 && ln`About ${P} pages. Brevity was not requested.`,
        pages >= 50 && ln`About ${P} pages in one go. You read all of it, surely.`,
      ], [ln`About ${P} pages in one go.`], PLATE);
      out.push({ label: 'Longest reply', value: `${compact(o.output)} tokens out`, detail });
    }
    const turn = r.longest_turn;
    if (out.length < 3 && turn && has(turn.minutes)) out.push({ label: 'Longest turn', value: ms(turn.minutes * 60000), detail: str(turn.title) });
    const tools = r.most_tools_in_turn;
    if (out.length < 3 && tools && has(tools.calls)) out.push({ label: 'Most tool calls in a turn', value: full(tools.calls), detail: str(tools.title) });
    return { kick: one('records.kick', ['Records', 'For the record', 'Personal bests']), plates: out.slice(0, 3) };
  },

  units(d, skipId) {
    const rows = [];
    for (const c of d.comparisons || []) {
      if (!has(c.value) || !str(c.unit) || c.id === skipId) continue;
      let text = str(c.text);
      if (c.id === 'typing' && c.value >= 730) text += ` (${Math.round(c.value / 365)} years)`;
      // The remark only goes after plain words, and only where the two still fit two lines.
      const asides = /[a-z0-9]$/i.test(text) ? (UNIT_ASIDES[c.id] || []).filter((a) => text.length + a.length <= 50) : [];
      if (asides.length) text = one(`units.${c.id}`, asides.map((a) => `${text}. ${a}`), [text]);
      rows.push({ id: c.id, value: c.value, shown: c.value >= 1e5 ? compact(c.value) : c.value >= 100 ? full(c.value) : round1(c.value), unit: c.unit, text });
    }
    return { kick: one('units.kick', ['In other units', 'Put another way', 'For scale']), rows: rows.slice(0, 4) };
  },

  cache(d) {
    const c = d.cache, rate = num(c.hit_rate), R = has(c.read) ? compact(c.read) : '';
    const note = one('cache.note', [
      ln`Claude re-read ${R} tokens it already had.`,
      ln`${R} tokens were things Claude had seen before.`,
      ln`${R} tokens came from the cache, not from scratch.`,
      rate >= 80 && ln`Claude re-read ${R} tokens. It knows this part by heart.`,
      rate < 40 && ln`Only ${R} tokens were repeats. Mostly fresh starts.`,
    ]);
    const S = has(c.saved_usd) ? usd(c.saved_usd) : '', total = d.cost?.total_usd;
    const times = S && has(total) ? (total + c.saved_usd) / total : NaN, x = times >= 1.2 ? round1(times) : '';
    const again = has(c.read) && has(c.write) ? Math.round(c.read / c.write) : NaN;
    const foot = one('cache.foot', [
      ln`Saved ${S}. Uncached, the bill is ${x}× the size.`,
      ln`Without it the bill is ${x}× the size. Stay on topic.`,
      rate >= 60 && ln`That saved ${S}. Repeating yourself pays.`,
      rate >= 80 && ln`${S} saved by never changing the subject.`,
      again >= 2 && `Each cached token got re-read ${full(again)} times. Worn smooth.`,
      rate < 40 && ln`Saved ${S}. Longer threads would have saved more.`,
    ], [ln`That saved ${S}.`]);
    return { kick: one('cache.kick', ['Cache hit rate', 'Served from cache']), note, foot };
  },

  value(d) {
    const c = d.cost, mult = num(c.value_multiple), plan = has(c.plan_usd) ? c.plan_usd : NaN;
    const day = c.most_expensive_day, perDay = num(c.per_day_usd), PD = perDay > 0 ? usd(perDay) : '';
    const foot = one('value.day', [
      perDay >= 1500 && ln`${PD} a day. A used car, daily.`,
      perDay >= 500 && plan > 0 && ln`${PD} a day. The bank would have called.`,
      perDay >= 150 && perDay < 1500 && ln`${PD} a day. A nice hotel, every night.`,
      perDay >= 100 && ln`${PD} a day. Meter running the whole time.`,
      perDay >= 20 && perDay < 150 && ln`${PD} a day. A good dinner, every day.`,
      perDay >= 3 && perDay < 20 && ln`${PD} a day. A coffee habit, roughly.`,
      perDay < 3 && ln`${PD} a day. Cheaper than the coffee.`,
      perDay < 3 && ln`${PD} a day. Loose change.`,
      perDay < 3 && ln`${PD} a day. The meter barely moved.`,
      perDay >= 3 && ln`${PD} a day, weekends included.`,
      c.total_usd > plan && ln`${PD} a day, if anyone were billing you.`,
    ], [ln`${PD} a day.`]);
    const DU = day && has(day.usd) ? usd(day.usd) : '', DD = day ? date(day.date) : '';
    const peak = day && perDay > 0 ? num(day.usd) / perDay : NaN;
    const priciest = one('value.priciest', [
      ln`Priciest day: ${DD}, ${DU}. You know what you did.`,
      ln`${DD} alone came to ${DU}. Hope it worked.`,
      num(day?.usd) > plan && ln`${DD} alone cost ${DU}. More than the whole plan.`,
      peak >= 2 && ln`Priciest day: ${DD}, ${DU}. ${round1(peak)}× the usual.`,
    ], [ln`Priciest day: ${DD}, ${DU}.`]);
    // "of Claude" only when every model in the data is one.
    const who = (d.models || []).every((m) => str(m.model).startsWith('claude-')) ? 'Claude' : 'AI';
    const TOT = usd(c.total_usd), PLAN = plan > 0 ? usd(plan) : '';
    const multNote = one('value.mult', [
      mult >= 20 && ln`${TOT} of ${who} for ${PLAN}. Finance has noticed.`,
      mult >= 20 && ln`${TOT} of ${who} for ${PLAN}. Nobody tell them.`,
      mult >= 20 && ln`${TOT} of ${who} for ${PLAN}. Read that again.`,
      mult >= 20 && ln`${TOT} for ${PLAN}. All you can eat, and you did.`,
      mult >= 5 && mult < 20 && ln`${TOT} of ${who} for ${PLAN}. A good deal, well used.`,
      mult >= 5 && mult < 20 && ln`${TOT} of ${who} for ${PLAN}. Somebody read the fine print.`,
      mult >= 5 && mult < 20 && ln`${TOT} for ${PLAN}. The plan is earning its keep.`,
      mult >= 1 && mult < 5 && ln`${TOT} of ${who} for ${PLAN}. About fair, really.`,
      mult >= 1 && mult < 5 && ln`${TOT} of ${who} for ${PLAN}. As advertised.`,
      mult >= 1 && mult < 5 && ln`${TOT} for ${PLAN}. You could push it harder.`,
      mult < 1 && ln`${TOT} of ${who} for ${PLAN}. A generous patron.`,
      mult < 1 && ln`${TOT} of ${who} for ${PLAN}. The plan had it easy.`,
      mult < 1 && ln`${PLAN} for ${TOT} of use. The plan thanks you.`,
    ], [mult > 0 && ln`${TOT} of ${who} for ${PLAN}.`]);
    return {
      kick: one('value.kick', ['At API prices this was worth', 'Billed by the token, this was', 'On the API this would have cost']),
      paid: 'You paid', worth: 'API price',
      mult: mult > 0 ? (mult >= 10 ? Math.round(mult) : round1(mult)) + '×' : '',
      multUnit: one('value.unit', ['your money\'s worth', 'what you paid', 'the price of the plan']),
      multNote, foot, priciest,
    };
  },

  speed(d) {
    const s = d.speed, ttft = num(s.ttft_p50_ms), rate = num(s.tokens_per_sec_p50);
    const LAT = has(s.latency_p50_ms) ? ms(s.latency_p50_ms) : '', SL = has(s.slowest_ms) ? ms(s.slowest_ms) : '';
    const note = one('speed.note', [
      ln`A full reply takes ${LAT}. The slowest took ${SL}.`,
      ln`Median reply: ${LAT}. Slowest: ${SL}.`,
      ln`Typical reply: ${LAT}. The long one: ${SL}.`,
      num(s.slowest_ms) >= 120000 && ln`Median reply: ${LAT}. One took ${SL}. You waited.`,
    ], [first(ln`A full reply takes ${LAT}.`, ln`The slowest reply took ${SL}.`)]);
    const by = (Array.isArray(s.by_model) ? s.by_model : []).filter((m) => has(m.ttft_p50_ms)).sort((a, b) => a.ttft_p50_ms - b.ttft_p50_ms);
    const quick = by[0], slow = by[by.length - 1];
    const label = (m) => brief(modelLabel(m.model, d.models), 12);
    const foot = one('speed.foot', [
      rate >= 15 && `${round1(rate)} tokens a second. You read about 5.`,
      rate > 0 && rate < 15 && `${round1(rate)} tokens a second. You could keep up.`,
      by.length === 1 && ln`Only ${label(quick)} was timed. It set the pace.`,
      ttft < 1000 && 'Under a second to start. You still tabbed away.',
      ttft >= 1000 && ttft < 3000 && `${ms(ttft)}: just long enough to doubt the prompt.`,
      ttft >= 3000 && `${ms(ttft)} to start. Long enough to check your phone.`,
      by.length >= 2 && ln`${label(quick)} was quickest off the mark: ${ms(quick.ttft_p50_ms)}.`,
      by.length >= 2 && slow.ttft_p50_ms >= 2 * quick.ttft_p50_ms && ln`${label(slow)} took its time: ${ms(slow.ttft_p50_ms)} to start.`,
    ], [rate > 0 && `${round1(rate)} tokens a second.`]);
    return { kick: one('speed.kick', ['Claude starts answering in', 'The first word arrives in', 'First word on screen in']), unit: 'median time to first token', note, foot };
  },

  limits(d) {
    const l = d.limits || {};
    const f = d.failures || {};
    const call = l.closest_call || {};
    const util = asPct(call.utilization) ?? asPct(l.max_utilization);
    const p = parts(call.at);
    let unit = str(call.window) ? `of your ${windowName(call.window)} limit` : 'of a rate limit';
    if (p) unit += `, ${date(call.at)}` + (p.hh == null ? '' : ` at ${clock(call.at)}`);
    const stats = [];
    if (has(l.near_misses)) stats.push([full(l.near_misses), plural(l.near_misses, 'near miss', 'near misses')]);
    if (has(l.windows_maxed)) stats.push([full(l.windows_maxed), plural(l.windows_maxed, 'window maxed', 'windows maxed')]);
    if (has(l.resets_claimed)) stats.push([full(l.resets_claimed), plural(l.resets_claimed, 'reset claimed', 'resets claimed')]);
    const count = num(f.count), rate = num(f.rate), N = count > 0 ? full(count) : '', u = num(util);
    const worst = Array.isArray(f.by_status) && f.by_status[0] && has(f.by_status[0].count) ? f.by_status[0].status : null;
    const bad = f.worst_day, maxed = num(l.windows_maxed);
    const note = one('limits.note', [
      rate > 0 && rate < 50 && ln`${N} ${plural(count, 'request')} failed. The other ${pct(100 - rate, 2)} just worked.`,
      worst === 429 && ln`${N} failed. Mostly 429s: you, asking too fast.`,
      worst !== 429 && STATUS_NAMES[worst] && ln`${N} failed. Top excuse: ${STATUS_NAMES[worst]} (${worst}).`,
      bad && has(bad.count) && count > bad.count && ln`${full(bad.count)} failed on ${date(bad.date)} alone. You kept at it.`,
      num(l.near_misses) >= 2 && u >= 95 && u < 100 && 'One of those near misses left paint.',
      maxed >= 1 && `Maxed out ${maxed === 1 ? 'once' : `${full(maxed)} times`}. The limit didn't blink.`,
      num(l.resets_claimed) >= 1 && 'You know where the reset button is.',
      u > 0 && u < 60 && `Never past ${pct(u, 0)}. The limit barely knows you.`,
      u >= 60 && u < 95 && `${pct(u, 0)} at the worst. Close enough to feel it.`,
      rate >= 5 && rate < 100 && `${pct(rate, 1)} of requests failed. A lot of retrying.`,
    ], [ln`${N} ${plural(count, 'request')} failed.`]);
    return { kick: one('limits.kick', ['Closest call', 'Nearest miss', 'The closest you cut it']), util, unit, stats, note };
  },

  github(d) {
    const g = d.github;
    const stats = [];
    if (has(g.prs_opened)) stats.push([has(g.prs_merged) ? `${full(g.prs_merged)} of ${full(g.prs_opened)}` : full(g.prs_opened), has(g.prs_merged) ? 'PRs merged' : 'PRs opened']);
    if (has(g.repos_touched)) stats.push([full(g.repos_touched), plural(g.repos_touched, 'repo')]);
    if (has(g.streak?.days)) stats.push([full(g.streak.days), 'days in a row']);
    const r = num(g.commits_per_thread), ten = Math.max(1, Math.round(r * 10));
    const added = num(g.lines_added), deleted = num(g.lines_deleted);
    const opened = num(g.prs_opened), merged = num(g.prs_merged), repos = num(g.repos_touched);
    const peak = g.busiest_day, each = added > 0 ? Math.round(added / g.commits) : NaN;
    const note = one('github.note', [
      r >= 1 && `${round1(r)} commits per thread. Early and often.`,
      r > 0 && r < 1 && `About ${ten} commits per 10 threads. The rest was talk.`,
      added >= 1e4 && `+${compact(added)} lines. You'll be maintaining those.`,
      deleted > added && 'You deleted more than you added. Rare, and admirable.',
      deleted >= 0.3 * added && deleted <= added && `${compact(deleted)} lines deleted. Some were yesterday's.`,
      opened >= 5 && merged === opened && `All ${full(opened)} PRs merged. Suspiciously clean.`,
      opened >= 5 && merged > 0 && merged < opened && `${pct((merged / opened) * 100, 0)} of your PRs got merged. The rest know why.`,
      peak && num(peak.commits) >= 20 && ln`${full(peak.commits)} commits on ${date(peak.date)}. Squash was an option.`,
      repos >= 10 && `${full(repos)} repos. You commit, just not to one thing.`,
      each >= 500 && `About ${full(each)} lines a commit. Reviewers love that.`,
      g.commits < 10 && 'Few commits. Each one counts, presumably.',
    ], [r >= 1 ? `${round1(r)} commits per thread.` : r > 0 ? `About ${ten} commits for every 10 threads.` : '']);
    return { kick: one('github.kick', ['Meanwhile on GitHub', 'What made it to GitHub', 'And some of it shipped']), unit: plural(g.commits, 'commit'), stats, note };
  },

  months(d) {
    const rows = d.months.filter((m) => has(m.requests)), n = rows.length;
    const total = rows.reduce((s, m) => s + m.requests, 0);
    const top = [...rows].sort((a, b) => b.requests - a.requests)[0] || {};
    const label = str(top.label), s = part(top.requests, total), P = pct(s, 0);
    const up = n >= 3 && rows.every((m, i) => i === 0 || m.requests > rows[i - 1].requests);
    const down = n >= 3 && rows.every((m, i) => i === 0 || m.requests < rows[i - 1].requests);
    const quiet = n >= 3 ? [...rows].sort((a, b) => a.requests - b.requests)[0] : null;
    const leads = rows.map((m) => str(m.top_project));
    const fickle = n >= 3 && leads.every(Boolean) && new Set(leads).size === n;
    const loyal = n >= 2 && leads.every((name) => name && name === leads[0]);
    const note = n <= 1
      ? one('months.note', [
        ln`All of it in ${label}. One busy month.`,
        ln`Only ${label} on the board so far.`,
        has(top.active_days) && ln`${label} did all of it: ${top.active_days} active ${plural(top.active_days, 'day')}.`,
      ])
      : one('months.note', [
        s >= 50 && ln`${label} carried ${P} of it. The others watched.`,
        s >= 50 && ln`${P} landed in ${label}. Something got into you.`,
        s < 50 && s > 140 / n && ln`${label} led with ${P}. No runaway winner.`,
        n >= 3 && s <= 140 / n && 'No month ran away with it. Steady hands.',
        up && 'Every month bigger than the last. A habit forms.',
        down && 'Every month smaller than the last. Winding down?',
        quiet && ln`${str(quiet.label)} was the quiet one: ${compact(quiet.requests)} requests.`,
        fickle && 'A new favourite project every month. Fickle.',
        loyal && ln`${brief(leads[0])} led every single month. Loyal.`,
      ], [ln`${label} carried ${P} of it.`]);
    return { kick: one('months.kick', ['Month by month', 'How the months went']), note };
  },

  firsts(d) {
    const f = d.firsts[0];
    const p = parts(f.at), day = date(f.at, true), time = clock(f.at);
    const kick = !p
      ? one('firsts.kick', ['Where it started', 'How it started'])
      : p.hh == null
        ? one('firsts.kick', [`It started on ${day}`, `It all began on ${day}`, `Day one: ${day}`])
        : one('firsts.kick', [`It started at ${time} on ${day}`, `It all began at ${time} on ${day}`, `First contact: ${time}, ${day}`]);
    return { kick };
  },

  type() {
    return { kick: 'You have a type.' };
  },

  share() {
    return { names: 'Project name' };
  },

  door() {
    return { kick: one('door.kick', ['Every number, unrounded', 'All of it, to the last digit', 'The numbers, in full']), open: 'Open the dashboard', replay: 'Replay' };
  },
};
