# Techniques: dithering in the browser in real time

Code below is sketches, not tested in this session. GLSL is written for WebGL2 (`#version 300 es`); where it matters, a WebGL1 note is given.

## 1. Choosing a method

| Method | Runs on | Look | Cost | Use here |
|---|---|---|---|---|
| Ordered, Bayer 2/4/8 | GPU or CPU | Regular graphic pattern, deliberate, "retro" | One arithmetic lookup per pixel, no texture | Main look: backgrounds, gradients, transitions |
| Ordered, blue noise texture | GPU or CPU | Organic, like film grain, no visible grid | One texture fetch per pixel, tileable texture to ship | Photos or avatars, optional |
| Interleaved gradient noise (IGN) | GPU | Smooth, slight diagonal hatching | One line of math, no texture | Subtle de-banding; looks noisy with only 2 to 3 output levels |
| Error diffusion (Floyd–Steinberg, Atkinson) | CPU only (sequential) | Organic, detailed; Atkinson is higher contrast, loses detail in highlights and shadows | O(pixels) in JS, fine for one-off static images | Bake images once (user avatars, top-artist covers) |
| Riemersma (Hilbert walk) | CPU only | Very organic | Sequential | Not needed |

Sources: [Surma, Ditherpunk](https://surma.dev/things/ditherpunk/) for the method comparison, [Bart Wronski on IGN vs Bayer](https://bartwronski.com/2016/10/30/dithering-part-three-real-world-2d-quantization-dithering/) (IGN has almost no low frequencies but hatches; Bayer shows visible patterns), and the 2017 blog result linked from the IGN search that IGN looked "all over the place" with a 4-stop gradient while Bayer looked clean.

Trade-offs that matter for us:
- Ordered dithering is **stable under animation** if the threshold map stays screen-locked: the pattern does not crawl, only the underlying value changes. Error diffusion re-flows the whole image whenever one pixel changes, so it flickers if animated. That alone rules it out for moving content.
- Ordered dither has fixed, cheap cost and is trivially parallel, so it is the right default on phones.
- Blue noise needs a texture (Christoph Peters' set is CC0 and tileable: https://momentsingraphics.de/BlueNoise.html, mirror https://github.com/Calinou/free-blue-noise-textures). Use a 64x64 or 128x128 single channel PNG, `NEAREST` filter, `REPEAT` wrap. Note: Bayer 8x8 has only 64 distinct levels, blue noise 128x128 has 16k, so blue noise gives smoother tone steps.

## 2. Gamma and colour mixing

- Surma: dithering in sRGB makes gradients look too bright because the pattern's coverage averages in linear light. If you want a dither to look like the smooth gradient it replaces, compute the coverage `t` in the space where the average is correct, which is linear.
- For a two-colour brand gradient, the practical rule: pick the ramp value `t` (0 to 1) however you like, and compare against the threshold directly. The perceived midpoint will be a bit different from a smooth sRGB blend. Tune `t` with a `pow(t, 1.0 / 2.2)` or `pow(t, 2.2)` curve by eye. Do not spend time on this before the palette is final.
- dither.dance blends colours in OKLab so mid-tones do not go grey. If you do any smooth colour mixing before quantising (for example a coloured field made of three brand colours), do that mixing in OKLab or at least avoid RGB mixing between complementary colours.

## 3. Rendering setup (canvas at low resolution, scaled up)

Principle used by dither.dance (from its README): draw at cell resolution, one fragment per dither cell, scale up with `image-rendering: pixelated`, snap the cell to whole device pixels.

```js
// cellCss = desired dither cell in CSS px (3 or 4 on phones)
function sizeCanvas(canvas, cellCss) {
  const dpr = window.devicePixelRatio || 1;
  // Make one cell an integer number of DEVICE pixels, never a fraction.
  const cellDev = Math.max(1, Math.round(cellCss * dpr));
  const wDev = Math.round(canvas.clientWidth * dpr);
  const hDev = Math.round(canvas.clientHeight * dpr);
  canvas.width  = Math.ceil(wDev / cellDev);   // backing store in cells
  canvas.height = Math.ceil(hDev / cellDev);
  // CSS size is set by layout (100% x 100%). Scaled with:
  //   canvas { image-rendering: pixelated; width:100%; height:100%; }
  // Set the CSS size to cells * cellDev / dpr so that scaling is an exact integer
  // number of device pixels:
  canvas.style.width  = (canvas.width  * cellDev / dpr) + 'px';
  canvas.style.height = (canvas.height * cellDev / dpr) + 'px';
}
```

```css
canvas.dither {
  image-rendering: pixelated;      /* Chromium, Safari, Firefox */
  image-rendering: crisp-edges;    /* fallback ordering is browser dependent */
}
```

Caveats (MDN, https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look):
- At a non-integer `devicePixelRatio` (browser zoom, some Android phones, Windows scaling) some source pixels render larger than others. MDN says there is no easy fix. Rounding the cell to whole device pixels (above) is the mitigation, and it means cells get slightly different CSS sizes on some screens. That is acceptable.
- Canvas has two scaling layers (image to canvas, canvas to CSS). The first must be integer multiples or it blurs. With WebGL you draw directly into the backing store, so that layer is 1:1.
- `image-rendering` is a hint, engines differ at fractional sizes (PR discussion at https://github.com/katerberg/pac-rogue/pull/417).
- `ResizeObserver` with `devicePixelContentBoxSize` can report the exact device pixel size of an element. The search did not cover it and I have not verified browser support, so test before relying on it. A fallback of `Math.round(clientWidth * dpr)` is shown above.
- Reset `ctx.imageSmoothingEnabled = false` after every canvas resize on 2D canvases.

## 4. GLSL: Bayer ordered dither

### 4a. Bayer threshold functions

WebGL2 (integer ops available). Bayer index from bit interleave of `x ^ y` and `y`:

```glsl
// returns threshold in (0,1), p = integer cell coordinates
float bayer8(ivec2 p) {
  int x = p.x & 7, y = p.y & 7;
  int a = x ^ y;
  int v = ((a & 1) << 5) | ((y & 1) << 4)
        | ((a & 2) << 2) | ((y & 2) << 1)
        | ((a & 4) >> 1) | ((y & 4) >> 2);
  return (float(v) + 0.5) / 64.0;
}
float bayer4(ivec2 p) {
  int x = p.x & 3, y = p.y & 3;
  int a = x ^ y;
  int v = ((a & 1) << 3) | ((y & 1) << 2) | ((a & 2) >> 0) | ((y & 2) >> 1);
  return (float(v) + 0.5) / 16.0;
}
```

I checked the 2x2 case by hand against Bayer(0) = `[[0,2],[3,1]]` (Surma's base case) and the 8x8 bit layout by derivation. The 4x4 function follows the same pattern; verify both visually or against a known 4x4 matrix when implementing.

WebGL1 / GLSL ES 1.00 float-only version (known recursive trick, a few ALU ops, no arrays):

```glsl
float bayer2(vec2 a) { a = floor(mod(a, 2.0)); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
```

The recursion follows the standard construction: `B4(a) = B2(a mod 2) + 0.25 * B2(a div 2)` in normalised units, and `B8(a) = B2(a mod 2) + 0.25 * B4(a div 2)`. The `0.5 * a` arguments do the "div 2" because `bayer2` floors its input. I derived this by hand and did not run it, so compare the float and integer versions on screen once.

### 4b. Two-colour dither of a field (gradient, noise, image luminance)

```glsl
#version 300 es
precision highp float;

uniform vec2  uRes;        // backing-store size in cells
uniform float uTime;
uniform vec3  uColA;       // dark colour (linear or sRGB, your choice, be consistent)
uniform vec3  uColB;       // light colour
out vec4 outColor;

// field(): 0..1 value to be dithered. Replace with any animated field.
float field(vec2 uv) {
  float g = uv.y;                                         // vertical ramp
  g += 0.12 * sin(uv.x * 6.0 + uTime * 0.8);              // slow wave
  return clamp(g, 0.0, 1.0);
}

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);                    // 1 fragment = 1 dither cell
  vec2  uv   = gl_FragCoord.xy / uRes;
  float t    = field(uv);
  float th   = bayer8(cell);
  outColor   = vec4(t > th ? uColB : uColA, 1.0);
}
```

Note `gl_FragCoord` is already in the low-res backing store, so no separate pixelation pass is needed. That also keeps fragment count low.

### 4c. N-colour palette (ramp) dither

For a ramp palette sorted dark to light (this is what makes colour dithering look designed, see palettes.md). Dither between the two neighbouring palette entries only:

```glsl
#define N 5
uniform vec3 uPal[N];     // sorted by intended brightness, dark to light

vec3 ditherRamp(float t, float th) {
  float s  = clamp(t, 0.0, 1.0) * float(N - 1);
  int   i  = min(int(floor(s)), N - 2);
  float f  = s - float(i);
  return f > th ? uPal[i + 1] : uPal[i];
}
```

Works for any scalar field, including luminance of an image. It is not a general "nearest palette colour" quantiser (that needs error diffusion or a per-channel approach and gives colour noise); with a ramp it never leaves the palette and keeps clean bands. In WebGL1, indexing a uniform array with a non-constant is not allowed in fragment shaders on some GPUs, so loop and compare against the loop index instead.

### 4d. Dither dissolve transition (threshold map animated by a uniform)

Idea: a pixel switches from card A to card B when `progress` passes its threshold. Because thresholds are Bayer values, pixels turn on in the classic dither order. Mixing the threshold with a spatial sweep makes the front move across the screen instead of fading uniformly.

```glsl
uniform float uProgress;     // 0 = card A fully visible, 1 = card B fully visible
uniform sampler2D uA, uB;    // card renders (low-res textures, NEAREST)
uniform vec2  uRes;

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec2  uv   = gl_FragCoord.xy / uRes;

  float sweep = uv.x;                       // or uv.y, or length(uv - 0.5) * 1.4142
  float th    = mix(bayer8(cell), sweep, 0.6); // 0 = pure dither, 1 = hard wipe
  // Remap so progress 0 shows none and progress 1 shows all:
  float p     = uProgress * (1.0 + 1e-3);
  bool  showB = th < p;
  outColor = texelFetch(showB ? uB : uA, cell, 0);
}
```

Variants:
- **Pure dither dissolve:** `th = bayer8(cell)`.
- **Radial iris from the tap point:** `sweep = distance(uv, uTap) / maxDist`. Feels responsive since it starts where the finger is.
- **Block mosaic out:** quantise `uv` to a larger cell that shrinks or grows with progress (pixelate transition), then dither on top.
- **Two-step reveal:** first B appears as the dither-coloured solid (use the palette colour for that card), then the content fades in. This hides any mismatch between the textures.

Driving it: animate `uProgress` with a JS tween or `requestAnimationFrame` and an easing like `easeInOutCubic` over 300 to 450 ms. To keep the pixel feel, quantise progress to 12 to 20 steps (`floor(p * 16.0) / 16.0`) so it advances in visible jumps.

If cards are DOM, not textures, skip the texture and use the dither as a **mask** in a canvas on top: draw a solid colour for the new card's background with the shader producing alpha 1 where `th < p`, then reveal the DOM card underneath. Or use the transition canvas as an overlay colour wipe between two DOM cards, which needs no texture capture at all and is the simplest and cheapest approach.

### 4e. Palette cycling (dither stays still, colours move)

```glsl
// t above is the ramp coordinate. Shifting it by time cycles through the ramp.
float s = fract(t + uTime * 0.05);     // looped ramp, make palette first = last for seamless loop
```

Ferrari-style cycling (https://www.the-pixel.art/articles/color-cycling/): the pixel pattern is static, only the palette moves. In a shader that costs nothing.

## 5. Canvas 2D fallback (no WebGL, or reduced motion static render)

```js
const BAYER4 = [ 0, 8, 2,10,
                12, 4,14, 6,
                 3,11, 1, 9,
                15, 7,13, 5 ].map(v => (v + 0.5) / 16);

function ditherGradient(ctx, w, h, colA, colB, field) {
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t  = field(x / w, y / h);
      const th = BAYER4[(y & 3) * 4 + (x & 3)];
      const c  = t > th ? colB : colA;          // colA/colB = [r,g,b]
      const i  = (y * w + x) * 4;
      d[i] = c[0]; d[i+1] = c[1]; d[i+2] = c[2]; d[i+3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
```

- Run it at the low-res backing size (for example 135x240 for a 405x720 CSS-px card at 3 px cells). That is about 32k pixels per frame, trivial on a phone CPU for a static or 10 to 15 fps animation.
- Do not use this fallback for full-resolution frames at 60 fps.
- For static images, do the dithering once, then cache with `canvas.toBlob` or keep the canvas.
- Error diffusion in JS for images: Floyd–Steinberg weights `[7, 3, 5, 1] / 16`, Atkinson sends 1/8 of the error to six neighbours (6/8 total, so it raises contrast). Both described in Surma's article. ditherdance (Apache-2.0) already implements Floyd–Steinberg, Atkinson, Jarvis, Stucki, Burkes and Sierra on RGBA buffers in about 2 kB and can be used instead of writing it.

## 6. CSS-only options (no JS, no WebGL)

- Pre-baked dithered PNG gradients (tile or stretch with `image-rendering: pixelated`). Easy, tiny if low-res and indexed-colour. Do this as a first pass, and as a fallback behind the shader.
- A small repeating Bayer tile as `background-image` with `image-rendering: pixelated` gives a flat checker/halftone pattern, not a gradient. Useful for textures and for the two-tone "dotted" fills.
- `mask-image` with pre-baked dither sprite sheets can do a dissolve by stepping through frames with `steps()`. I have not tested this approach. It trades GPU work for asset size.
- I did not look for an SVG-filter way to do thresholding. Untested idea only.

## 7. Moving content and stability (Pope's lesson, scaled down)

- Screen-locked pattern + moving image = crawling dither. For gradient backgrounds that is the expected, pleasant "shimmer". For moving sprites or text it looks bad.
- So: dither only layers that are either static or slowly changing fields. Move pixel sprites and text as separate crisp layers in whole-cell steps.
- If a dithered layer must translate (a slide-in), translate in whole dither cells or the pattern will "flash" (the Playdate guide calls it dither flashing: https://help.play.date/developer/designing-for-playdate/).
- Supersampling like Pope's 2x downsample breaks strict two-colour output. We do not need it for 2D.

## 8. Performance on phones

1. **Low-res backing store.** One fragment per cell: a 390x844 CSS-px phone at 3 px cells is about 130x281 = 37k fragments. That is a fraction of a normal full-screen pass.
2. **One WebGL context.** Browsers cap live contexts (commonly around 8 to 16, varies). Use one canvas behind the whole story and change the uniforms per card, as dither.dance does with shared contexts and copied 2D canvases.
3. **Arithmetic Bayer, no texture, no branches.** Bit ops or the float trick above. Blue noise only where needed.
4. **Cap the frame rate.** Chunky dither animates well at 12 to 24 fps and it feels more "pixel". Skip rAF frames with a timestamp check. Draw only on demand for static cards (when nothing is changing, do not render).
5. **Pause when hidden.** Stop on `document.visibilitychange`, and stop the loop for off-screen cards (`IntersectionObserver`).
6. **Context creation:** `getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power' })`. `preserveDrawingBuffer` stays `false` unless you read pixels (needed only if you export a card to PNG by `toBlob` on the same frame, otherwise draw then export synchronously).
7. **Cap DPR for the backing store.** The cell size is defined in device pixels (see section 3), so DPR does not blow up fragment count. Do not size the canvas at `clientWidth * dpr`.
8. **Float precision.** `highp` in fragment shaders is nearly universal now, but if you fall back to `mediump` (fp16, integers exact only to about 2048), keep coordinates in the low-res cell space and use `mod` before the Bayer function. Backing stores here are small, so it is fine.
9. **Avoid per-frame allocations** in the JS loop. Reuse uniform locations and typed arrays.
10. **Respect `prefers-reduced-motion`.** Render one static dither frame and replace the dissolve with a short hard cut or a 150 ms fade.
11. **Textures for cards** (if you capture DOM to a texture) are the expensive part, not the dither. Prefer the overlay approach in 4d so no DOM capture is needed.
12. **Test on a low-end Android phone and an older iPhone**, using the browser's remote devtools. I did not measure anything here.

## 9. CRT / scanline and extras (use sparingly)

```glsl
// Scanline: darken every other cell row slightly. Cheap, no texture.
float scan = 1.0 - 0.08 * float(cell.y & 1);
color *= scan;
```
- Keep CRT effects subtle or off. The goal is playful and premium, and heavy CRT curvature, bloom and chromatic aberration push it into "retro skin".
- Noise grain, if wanted, can be a second threshold: add `(bayer4(cell + frame) - 0.5) * 0.1` to `t`, with the `frame` offset changing at 8 fps, for a living texture without a big look change.

## 10. Motion recipe for the story (punchy but smooth)

This is general motion practice, not from a single source:
- Enter: dissolve 300 to 400 ms with the sweep from the tap point. Number counts up in stepped increments (about 20 steps, 600 to 900 ms) with a final overshoot hold of 150 ms.
- Text and sprites: `transform: translate3d` in whole cell multiples, `steps()` or a custom `cubic-bezier(.2,.9,.1,1)` for the settle. Use hard stops, not springs, on pixel elements.
- Hold: gentle palette cycle or a 2 to 3 frame sprite loop, so the card is alive but not busy.
- Exit: reverse dissolve or a block mosaic wipe, 200 to 300 ms.
- Tap response: advance on `pointerdown`, not on `click`, to feel instant on phones.
