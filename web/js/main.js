// Entry point: load the JSON, pick story or dashboard from the hash, and keep both in step.
import { Field } from './dither.js';
import { Story } from './story.js';
import { renderDashboard } from './dash.js';
import { drawShare } from './share.js';

const q = new URLSearchParams(location.search);
const flags = {
  sample: q.has('sample'),
  still: q.has('still'),
  nogl: q.has('nogl'),
  phase: q.get('phase'),
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};

async function getJson(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// Real data first; the sample when asked for or when the real file isn't there.
async function load() {
  const sampleUrl = new URL('../sample/wrapped.sample.json', location.href);
  if (!flags.sample) {
    try { return { data: await getJson(new URL('../api/wrapped.json', location.href)), sample: false }; } catch { /* fall through */ }
  }
  return { data: await getJson(sampleUrl), sample: true };
}

function route() {
  const h = location.hash;
  const dash = /^#\/dashboard(?:\/([\w-]+))?/.exec(h);
  if (dash) return { view: 'dashboard', section: dash[1] || '' };
  const card = /card=([\w-]+)/.exec(h) || (q.get('card') ? [null, q.get('card')] : null);
  return { view: 'story', card: card ? card[1] : '' };
}

async function main() {
  const app = document.getElementById('app');
  let loaded;
  try { loaded = await load(); } catch (err) {
    app.innerHTML = '<div class="boot"><div><b>No data</b>wrapped.json could not be loaded.</div></div>';
    console.error(err);
    return;
  }
  const { data } = loaded;
  const sample = loaded.sample || data?.meta?.synthetic === true;
  try { await Promise.all([document.fonts.load('37px "Jersey 10"'), document.fonts.load('11px "Departure Mono"')]); } catch { /* fall back to system fonts */ }
  if (data?.meta?.year) document.title = `Claude Wrapped ${data.meta.year}`;

  const storyRoot = document.createElement('div');
  const dashRoot = document.createElement('div');
  app.replaceChildren(storyRoot, dashRoot);

  const field = new Field(document.getElementById('bg'), { cpu: flags.nogl });
  const toDashboard = (section) => { location.hash = '#/dashboard' + (section ? '/' + section : ''); };
  const story = new Story({ root: storyRoot, data, field, flags, sample, onDashboard: toDashboard });
  let dashBuilt = false;

  const show = () => {
    const r = route();
    const dash = r.view === 'dashboard';
    document.body.classList.toggle('is-dashboard', dash);
    dashRoot.hidden = !dash;
    if (dash) {
      story.stop();
      if (!dashBuilt) { renderDashboard(dashRoot, data, { sample, flags }); dashBuilt = true; }
      const target = r.section && document.getElementById('s-' + r.section);
      if (target) target.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
      story.start(r.card ? story.find(r.card) : 0);
    }
  };
  window.addEventListener('hashchange', (e) => {
    // The story rewrites #card=N itself as it moves; only react to real navigation.
    const was = /#\/dashboard/.test(new URL(e.oldURL).hash), is = /#\/dashboard/.test(location.hash);
    if (was || is || !story.active) show();
  });
  show();

  // ?export draws the share card and leaves it in the DOM as a data URL, for scripted exports.
  if (q.has('export')) {
    const c = document.createElement('canvas');
    await drawShare(c, data, q.get('export') || 'void');
    document.documentElement.dataset.export = c.toDataURL('image/png');
  }
  window.wrapped = { story }; // a handle for the console and the test scripts
  document.documentElement.dataset.ready = '1';
}

main();
