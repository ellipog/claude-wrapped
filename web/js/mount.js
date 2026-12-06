// What a card needs to be put on a stage. The story mounts cards on the screen and the exporter
// mounts them off screen on a fixed 540 x 960 stage; both go through here so they lay out alike.
import { LINES } from '../copy.js';

export const PAD_TOP = 78, PAD_BOTTOM = 34, GUTTER = 24;

export function cardElement(card) {
  const el = document.createElement('section');
  el.className = `card card--${card.id} card--${card.align || 'middle'}`;
  el.dataset.ramp = card.ramp;
  return el;
}

// The layout half of what a card's render() is handed: the element, the data, the stage's size
// and the card's copy. Whoever mounts the card adds its clock (`now`), `nav` and `fx`.
// `L` hands in copy that was already picked: a saved card must say what the card on screen says.
export function context(card, el, tl, { data, flags, used, w, h, cell, L }) {
  return {
    el, d: data, tl, w, h, cell, cw: w - 2 * GUTTER, cols: Math.floor((w - 2 * GUTTER) / cell),
    padTop: PAD_TOP, padBottom: PAD_BOTTOM, flags, used,
    L: L || (LINES[card.id] ? LINES[card.id](data) : {}),
  };
}

// Sizes each fitted hero to the column of a stage `stageW` wide.
export function fit(cardEl, stageW) {
  const width = stageW - 2 * GUTTER;
  for (const n of cardEl.querySelectorAll('[data-fit]')) {
    if (!n.offsetParent) continue;
    const now = n.textContent, final = n.dataset.final;
    if (final) n.textContent = final;
    n.style.setProperty('--m', '10');
    const w = n.offsetWidth || 1; // the layout width: the hero may be mid-slam, scaled up
    if (final) n.textContent = now;
    const max = +n.dataset.max || 15;
    n.style.setProperty('--m', String(Math.max(3, Math.min(max, Math.floor((10 * width) / w)))));
  }
}

// Sets the band of the stage where the field goes flat: the box around the card's content.
export function quiet(card, cardEl, sc, h) {
  sc.top = 54 / h; // the header always sits on flat ground
  if (card.quiet === 'none') { sc.quiet = null; return; }
  // Layout boxes, not painted ones: an entrance that is still scaling in mustn't move the band.
  let top = Infinity, bottom = -Infinity;
  for (const e of cardEl.querySelectorAll(':scope > *, :scope > .phase > *')) {
    if (e.classList.contains('phase') || !e.offsetHeight || !e.offsetWidth) continue;
    top = Math.min(top, e.offsetTop); bottom = Math.max(bottom, e.offsetTop + e.offsetHeight);
  }
  if (top === Infinity) { sc.quiet = null; return; }
  // Content that nearly reaches an edge takes the whole strip up to that edge.
  sc.quiet = [top < 130 ? -1 : (top - 16) / h, h - bottom < 100 ? 2 : (bottom + 16) / h];
}
