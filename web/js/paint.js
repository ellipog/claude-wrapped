// Paints laid-out DOM onto a canvas, for saving a card or a dashboard panel as a picture.
// Boxes and glyph positions are read back from the browser's own layout and redrawn, so the
// picture is the screen, not a second layout. It knows the CSS this app uses and no more: flat
// backgrounds, solid borders and outlines, the stepped clip-path, overflow clips, opacity, scale
// and translate transforms, text with ellipsis and line clamps, canvases, and the charts' SVG.

const px = (s) => parseFloat(s) || 0;
const shown = (c) => !!c && c !== 'transparent' && c !== 'rgba(0, 0, 0, 0)' && c !== 'none';
const isSpace = (ch) => ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r';
const round3 = (v) => Math.round(v * 1000) / 1000;

// ---- font metrics --------------------------------------------------------------------------
// How far the baseline sits below the top of a glyph's box, per font, measured in the page so it
// is whatever this browser's layout uses.

const ascents = new Map();
function ascent(font) {
  let v = ascents.get(font);
  if (v !== undefined) return v;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none';
  probe.style.font = font;
  probe.innerHTML = 'Hg<i style="display:inline-block;width:0;height:0"></i>';
  document.body.append(probe);
  const range = document.createRange();
  range.selectNodeContents(probe.firstChild);
  v = probe.lastChild.getBoundingClientRect().bottom - range.getBoundingClientRect().top;
  probe.remove();
  ascents.set(font, v);
  return v;
}

// ---- layers for group opacity ---------------------------------------------------------------

const pool = [];
function layer(P) {
  const c = pool.pop() || document.createElement('canvas');
  if (c.width !== P.w || c.height !== P.h) { c.width = P.w; c.height = P.h; }
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, P.w, P.h);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  return ctx;
}

// ---- drawing --------------------------------------------------------------------------------

const X = (P, v) => Math.round((v - P.ox) * P.S);
const Y = (P, v) => Math.round((v - P.oy) * P.S);

// The stepped corner: one square of `s` px cut from each corner.
function stepped(ctx, x0, y0, x1, y1, s) {
  ctx.beginPath();
  ctx.moveTo(x0 + s, y0); ctx.lineTo(x1 - s, y0); ctx.lineTo(x1 - s, y0 + s); ctx.lineTo(x1, y0 + s);
  ctx.lineTo(x1, y1 - s); ctx.lineTo(x1 - s, y1 - s); ctx.lineTo(x1 - s, y1); ctx.lineTo(x0 + s, y1);
  ctx.lineTo(x0 + s, y1 - s); ctx.lineTo(x0, y1 - s); ctx.lineTo(x0, y0 + s); ctx.lineTo(x0 + s, y0 + s);
  ctx.closePath();
}

const edge = (cs, side, k) => {
  if (cs[`border${side}Style`] === 'none' || cs[`border${side}Style`] === 'hidden') return 0;
  const w = px(cs[`border${side}Width`]);
  return w > 0 ? Math.max(1, Math.round(w * k)) : 0;
};

function borders(ctx, cs, x0, y0, x1, y1, k) {
  const t = edge(cs, 'Top', k), r = edge(cs, 'Right', k), b = edge(cs, 'Bottom', k), l = edge(cs, 'Left', k);
  if (t && shown(cs.borderTopColor)) { ctx.fillStyle = cs.borderTopColor; ctx.fillRect(x0, y0, x1 - x0, t); }
  if (b && shown(cs.borderBottomColor)) { ctx.fillStyle = cs.borderBottomColor; ctx.fillRect(x0, y1 - b, x1 - x0, b); }
  if (l && shown(cs.borderLeftColor)) { ctx.fillStyle = cs.borderLeftColor; ctx.fillRect(x0, y0, l, y1 - y0); }
  if (r && shown(cs.borderRightColor)) { ctx.fillStyle = cs.borderRightColor; ctx.fillRect(x1 - r, y0, r, y1 - y0); }
  return [t, r, b, l];
}

function outline(ctx, cs, x0, y0, x1, y1, k) {
  if (cs.outlineStyle === 'none' || !shown(cs.outlineColor)) return;
  const w0 = px(cs.outlineWidth);
  if (w0 <= 0) return;
  const w = Math.max(1, Math.round(w0 * k)), o = Math.round(px(cs.outlineOffset) * k);
  const a = x0 - o - w, b = y0 - o - w, c = x1 + o + w, d = y1 + o + w;
  ctx.fillStyle = cs.outlineColor;
  ctx.fillRect(a, b, c - a, w); ctx.fillRect(a, d - w, c - a, w);
  ctx.fillRect(a, b + w, w, d - b - 2 * w); ctx.fillRect(c - w, b + w, w, d - b - 2 * w);
}

const fontOf = (cs, size) => `${cs.fontStyle} ${cs.fontWeight} ${round3(size)}px ${cs.fontFamily}`;

// Draws a text node glyph by glyph where layout put each one. Inside an element that cuts its
// text (`hold`), the glyphs are collected instead and drawn by flush() once the cut is known.
function text(P, node, cs, scale, hold, color = cs.color) {
  const data = node.data;
  if (!/\S/.test(data)) return;
  const size = px(cs.fontSize);
  const asc = ascent(fontOf(cs, size)) * scale;
  const font = fontOf(cs, size * scale * P.S);
  const ctx = P.ctx, range = P.range;
  if (!hold) { ctx.font = font; ctx.fillStyle = color; }
  let i = 0;
  for (const ch of data) {
    const at = i;
    i += ch.length;
    const space = isSpace(ch);
    if (space && !hold) continue;
    range.setStart(node, at); range.setEnd(node, i);
    const box = range.getClientRects()[0];
    if (!box || (space && box.width <= 0)) continue;
    if (hold) hold.glyphs.push({ ch, space, l: box.left, r: box.right, base: box.top + asc, font, color });
    else ctx.fillText(ch, X(P, box.left), Y(P, box.top + asc));
  }
}

// Draws the glyphs an element held back, cut the way the browser cuts them: an ellipsis where a
// single line overflows, or at the end of the last line a clamp allows.
function flush(P, hold) {
  const all = hold.glyphs;
  if (!all.length) return;
  const ctx = P.ctx;
  ctx.font = hold.font;
  const ew = ctx.measureText('…').width / P.S;
  let keep = all, dots = null;
  if (hold.lines) {
    const lines = [];
    for (const g of all) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(last[0].base - g.base) < 1) last.push(g); else lines.push([g]);
    }
    if (lines.length > hold.lines) {
      const end = lines[hold.lines - 1];
      while (end.length && (end[end.length - 1].space || end[end.length - 1].r + ew > hold.x1 + 0.05)) end.pop();
      keep = lines.slice(0, hold.lines).flat();
      if (end.length) dots = { x: end[end.length - 1].r, base: end[0].base };
    }
  } else if (all.some((g) => g.r > hold.x1 + 0.5 || g.l < hold.x0 - 0.5)) {
    if (hold.rtl) {
      keep = all.filter((g) => g.l >= hold.x0 + ew - 0.05 && g.r <= hold.x1 + 0.5);
      dots = { x: (keep.length ? Math.min(...keep.map((g) => g.l)) : hold.x1) - ew, base: all[0].base };
    } else {
      keep = all.filter((g) => g.r <= hold.x1 - ew + 0.05 && g.l >= hold.x0 - 0.5);
      dots = { x: keep.length ? Math.max(...keep.map((g) => g.r)) : hold.x0, base: all[0].base };
    }
  }
  let font = '';
  for (const g of keep) {
    if (g.space) continue;
    if (g.font !== font) { font = g.font; ctx.font = font; }
    ctx.fillStyle = g.color;
    ctx.fillText(g.ch, X(P, g.l), Y(P, g.base));
  }
  if (dots) { ctx.font = hold.font; ctx.fillStyle = hold.color; ctx.fillText('…', X(P, dots.x), Y(P, dots.base)); }
}

// An absolutely placed ::before or ::after box with a flat background (the timeline markers).
const pseudos = new WeakMap();
function pseudo(P, el, which, r, cs, scale) {
  let known = pseudos.get(el);
  if (!known) { known = {}; pseudos.set(el, known); }
  if (known[which] === false) return;
  const ps = getComputedStyle(el, which);
  const content = ps.content;
  if (!content || content === 'none' || content === 'normal') { known[which] = false; return; }
  if (ps.display === 'none' || ps.position !== 'absolute' || cs.position === 'static' || !shown(ps.backgroundColor)) return;
  const left = r.left + (px(cs.borderLeftWidth) + px(ps.left)) * scale, top = r.top + (px(cs.borderTopWidth) + px(ps.top)) * scale;
  const x0 = X(P, left), y0 = Y(P, top), x1 = X(P, left + px(ps.width) * scale), y1 = Y(P, top + px(ps.height) * scale);
  const ctx = P.ctx;
  ctx.fillStyle = ps.backgroundColor;
  if (ps.clipPath && ps.clipPath !== 'none') {
    stepped(ctx, x0, y0, x1, y1, Math.round(px(ps.getPropertyValue('--s')) * scale * P.S));
    ctx.fill();
  } else ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

// The charts: rects, hairlines and tick labels.
function svg(P, root, scale) {
  const ctx = P.ctx;
  // A chart narrower than its viewBox is scaled down by the page; the labels shrink with it.
  const vb = root.viewBox?.baseVal;
  const k = vb && vb.width ? root.getBoundingClientRect().width / vb.width : scale;
  for (const n of root.querySelectorAll('rect, line, text')) {
    const cs = getComputedStyle(n);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = n.getBoundingClientRect();
    const tag = n.tagName.toLowerCase();
    if (tag === 'rect') {
      if (!shown(cs.fill)) continue;
      const x0 = X(P, r.left), y0 = Y(P, r.top);
      ctx.fillStyle = cs.fill;
      ctx.fillRect(x0, y0, X(P, r.right) - x0, Y(P, r.bottom) - y0);
    } else if (tag === 'line') {
      if (!shown(cs.stroke)) continue;
      const w = (px(cs.strokeWidth) || 1) * k;
      ctx.fillStyle = cs.stroke;
      if (r.height < r.width) { const y0 = Y(P, r.top - w / 2); ctx.fillRect(X(P, r.left), y0, X(P, r.right) - X(P, r.left), Math.max(1, Y(P, r.top + w / 2) - y0)); }
      else { const x0 = X(P, r.left - w / 2); ctx.fillRect(x0, Y(P, r.top), Math.max(1, X(P, r.left + w / 2) - x0), Y(P, r.bottom) - Y(P, r.top)); }
    } else {
      for (let t = n.firstChild; t; t = t.nextSibling) if (t.nodeType === 3) text(P, t, cs, k, null, shown(cs.fill) ? cs.fill : cs.color);
    }
  }
}

function element(P, el, scale, hold) {
  if (el.hasAttribute('data-nosave')) return;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return;
  const opacity = parseFloat(cs.opacity);
  if (!(opacity > 0)) return;
  const tf = cs.transform;
  if (tf && tf !== 'none') scale *= parseFloat(tf.slice(tf.indexOf('(') + 1)) || 1;
  const k = scale * P.S;
  const tag = el.tagName;
  const contents = cs.display === 'contents', inline = cs.display === 'inline';
  const bg = shown(cs.backgroundColor);

  // Opacity applies to the element and its children as one picture.
  let under = null, alphaWas = 1;
  if (opacity < 1) {
    const plain = !el.firstElementChild && !bg && tag !== 'CANVAS' && tag !== 'svg' && cs.borderTopStyle === 'none' && cs.borderLeftStyle === 'none';
    if (plain) { alphaWas = P.ctx.globalAlpha; P.ctx.globalAlpha = alphaWas * opacity; }
    else { under = P.ctx; P.ctx = layer(P); }
  }
  const ctx = P.ctx;
  let saved = false;
  const save = () => { if (!saved) { ctx.save(); saved = true; } };

  let own = null;
  const r = contents ? null : el.getBoundingClientRect();
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
  const clipped = r && cs.clipPath && cs.clipPath !== 'none';
  if (r) {
    x0 = X(P, r.left); y0 = Y(P, r.top); x1 = X(P, r.right); y1 = Y(P, r.bottom);
    if (clipped) { save(); stepped(ctx, x0, y0, x1, y1, Math.round(px(cs.getPropertyValue('--s')) * k)); ctx.clip(); }
    if (tag === 'svg') {
      svg(P, el, scale);
    } else if (inline) {
      if (bg) { ctx.fillStyle = cs.backgroundColor; for (const b of el.getClientRects()) { const bx = X(P, b.left), by = Y(P, b.top); ctx.fillRect(bx, by, X(P, b.right) - bx, Y(P, b.bottom) - by); } }
    } else {
      if (bg) { ctx.fillStyle = cs.backgroundColor; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
      const [bt, br, bb, bl] = borders(ctx, cs, x0, y0, x1, y1, k);
      const pl = x0 + bl, pt = y0 + bt, pr = x1 - br, pb = y1 - bb; // the padding box
      if (tag === 'CANVAS') {
        if (el.width && el.height) {
          const cl = pl + Math.round(px(cs.paddingLeft) * k), ct = pt + Math.round(px(cs.paddingTop) * k);
          const cr = pr - Math.round(px(cs.paddingRight) * k), cb = pb - Math.round(px(cs.paddingBottom) * k);
          ctx.imageSmoothingEnabled = !/pixelated|crisp-edges/.test(cs.imageRendering);
          ctx.drawImage(el, cl, ct, cr - cl, cb - ct);
        }
      } else if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        save(); ctx.beginPath(); ctx.rect(pl, pt, pr - pl, pb - pt); ctx.clip();
        // Text this box cuts short is held until all of it is in, then drawn with its ellipsis.
        const cx0 = r.left + bl / P.S + px(cs.paddingLeft) * scale, cx1 = r.right - br / P.S - px(cs.paddingRight) * scale;
        const clamp = parseInt(cs.webkitLineClamp, 10);
        if (clamp > 0) own = { lines: clamp, x0: cx0, x1: cx1, glyphs: [], font: fontOf(cs, px(cs.fontSize) * k), color: cs.color };
        else if (cs.textOverflow === 'ellipsis') own = { lines: 0, x0: cx0, x1: cx1, rtl: cs.direction === 'rtl', glyphs: [], font: fontOf(cs, px(cs.fontSize) * k), color: cs.color };
      }
    }
  }

  if (tag !== 'CANVAS' && tag !== 'svg') {
    const inner = own || hold;
    if (tag === 'DETAILS' && !el.open) {
      const summary = el.querySelector(':scope > summary');
      if (summary) element(P, summary, scale, inner);
    } else {
      if (r) pseudo(P, el, '::before', r, cs, scale);
      for (let n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) text(P, n, cs, scale, inner);
        else if (n.nodeType === 1) element(P, n, scale, inner);
      }
      if (r) pseudo(P, el, '::after', r, cs, scale);
    }
    if (own) flush(P, own);
  }

  if (saved) ctx.restore();
  if (r && !inline && !clipped) outline(ctx, cs, x0, y0, x1, y1, k);
  if (under) {
    under.globalAlpha = opacity;
    under.drawImage(ctx.canvas, 0, 0);
    under.globalAlpha = 1;
    pool.push(ctx.canvas);
    P.ctx = under;
  } else if (opacity < 1) ctx.globalAlpha = alphaWas;
}

// Paints `root` and everything in it. (x, y) is the viewport point that lands on the canvas's
// top left; `scale` is canvas pixels per CSS px. Elements marked data-nosave are left out.
export function paintDom(ctx, root, { x = 0, y = 0, scale = 1 } = {}) {
  const P = { ctx, ox: x, oy: y, S: scale, w: ctx.canvas.width, h: ctx.canvas.height, range: document.createRange() };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  element(P, root, 1, null);
  ctx.restore();
}
