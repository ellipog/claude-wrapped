# Dither and pixel-art styles: references and what to take

Research date: 2026-12-06. Sources are linked inline. Where a claim comes from a secondary blog or from my own knowledge instead of a primary source, it is marked.

## 1. Primary references on dithering itself

### Surma, "Ditherpunk"
https://surma.dev/things/ditherpunk/

- Explains dithering as adding noise before quantising, so the error averages out. Black stays black, white stays white, mid-grey flips about half the time.
- Ordered dithering = compare each pixel to a precomputed threshold map. Deterministic, per-pixel independent, so it maps straight onto a fragment shader. Error diffusion (Floyd–Steinberg, Atkinson, Jarvis, Riemersma) is sequential and fits CPU and static images, not shaders.
- Bayer matrix is built recursively from `[[0,2],[3,1]]`. A level n matrix is 2^(n+1) wide, so level 1 is 4x4 and level 3 is 16x16. Surma preferred levels 1 and 3.
- Blue noise: same cost to apply as white noise, expensive to generate, so precompute and tile it. Looks organic where Bayer looks structured.
- Dither in linear light, not raw sRGB. Dithering in sRGB makes gradients brighten too fast.
- Use `image-rendering: pixelated` when showing dithered output, and watch for artefacts at fractional device pixel ratios.
- Take: Bayer 4x4 or 8x8 for the live shader, Floyd–Steinberg or Atkinson only for baked static images, think about gamma on the colour ramps.

### Lucas Pope, Obra Dinn "Dithering Process" devlog (2017)
https://dukope.com/devlogs/obra-dinn/tig-32/

- Renders in 8-bit grey, converts to 1-bit in a post pass by comparing each pixel to a tiling pattern. Uses an 8x8 Bayer matrix for smooth shade steps and a 128x128 blue noise field for a less ordered look.
- Main problem was a screen-locked pattern on moving 3D: it "wiggles" and causes eye strain. He tried texel-space, motion warping, screen offset by camera rotation, cube map and sphere map. Final answer: pattern pinned to world orientation via a sphere map, supersample 2x then downsample.
- Take for this app: our content is flat 2D cards, so the simple screen-locked Bayer is fine and has no swimming problem. The lesson that matters is that the dither grid should map 1:1 to real device pixels, otherwise it shimmers and moirés. Pope's dot size close to pixel size caused moiré.
- Obra Dinn also shows a style rule: Bayer reads as deliberate and graphic, blue noise reads as grain. Surma notes Obra Dinn uses blue noise for environments and Bayer for people and objects.
- Related write-ups: [Game Developer: Lucas Pope and the rise of the 1-bit dither-punk aesthetic](https://www.gamedeveloper.com/design/lucas-pope-and-the-rise-of-the-1-bit-dither-punk-aesthetic), [PlayStation Blog by Pope](https://blog.playstation.com/archive/2019/10/17/lucas-pope-on-return-of-the-obra-dinns-art-style), [Alan Zucconi shader showcase](https://www.alanzucconi.com/2018/10/24/shader-showcase-saturday-11/). Zucconi's claim (secondary, not checked against Pope) is that Pope moved to blue noise because it survives scaling and video compression better than Bayer. That matters if users record the story as video.

### Playdate
- Official guidance: https://help.play.date/developer/designing-for-playdate/
- 400x240 1-bit screen. Panic says auto-converted dithered art is often noisy and should be cleaned by hand. A 2x2 checker scrolled one pixel at a time flips every pixel ("dither flashing"). SDK offers Bayer2x2 and Bayer8x8 among dither types.
- Website analysis (third party): https://pageproofer.com/inspiration/old-school-vintage/playdate/. Describes play.date as a saturated yellow full-bleed section, heavy sans headlines, cut-out product shots and a dense wall of strictly two-tone pixel tiles. Colour is carried by the chrome around the pixel art, the pixel art itself stays 2-tone.
- Take: keep the dithered areas strictly limited (2 or 3 colours) and put big flat colour around them. Avoid scrolling or sliding a dither pattern by odd offsets, since it flashes. When a dithered layer moves, move it in whole dither cells.

### Obra Dinn style settings
https://kott.io/journal/obra-dinn-dither-style (not read in full, search snippet only): practical settings to reproduce the look. Low priority.

## 2. Web examples and libraries

### dither.dance (Christoph Biering)
https://dither.dance/ and https://github.com/biering/ditherdance (Apache-2.0)

- One small WebGL shader: soft colour field, pixelate, threshold through a Bayer matrix. About 8 kB gzipped for gradients, 2 kB for image dithering.
- Details worth copying (from the README): each dither cell is one fragment, the canvas is drawn at cell resolution then upscaled with `image-rendering: pixelated`, cells snap to whole device pixels so the grid does not alternate 3px and 4px. Default `pixelSize` 3 CSS px. Blends colours in OKLab so midpoints do not go grey. Quantises to an explicit palette, two colours gives 1-bit. All gradients on a page share one WebGL context and copy into 2D canvases. CPU fallback if WebGL is missing.
- Take: the shared-context trick and the "snap to whole device pixels" rule. Mixing in OKLab is a good idea for two-brand-colour gradients.

### Paper Shaders (paper.design)
https://shaders.paper.design/image-dithering (Apache-2.0 per a ported repo)

- `Dithering` component: animated two-colour dither over seven sources (simplex noise, warp, dots, sine wave, ripple, swirl, 3D sphere), matrix choice random / 2x2 / 4x4 / 8x8, and a pixel size prop. `ImageDithering` supports 2, 3 and multi-colour palettes. (Details from a docs mirror and a field guide, not from the source repo.)
- Take: the source list is a good menu of animated fields to feed into the threshold: sine wave, ripple and swirl suit story backgrounds.

### Codrops: Building a Real-Time Dithering Shader (June 2025)
https://tympanus.net/codrops/2025/06/04/building-a-real-time-dithering-shader/ (page returned 403 to my fetch, summary below is from the search result only)

- Three.js post-processing, 4x4 Bayer, optional pixelation pass.

### Other repos seen in search
- https://github.com/niccolofanton/dithering-shader (React Three Fiber, 4x4 Bayer post effect)
- https://github.com/yunjay/Return-of-the-One-Bit (Bayer 2/4/8, halftone, random, threshold)
- https://github.com/tsbehlman/bayer-dithering (regl demo with a Bayer texture)
- https://github.com/anthonyhardman/webgpu-bayer-ordered-dithering

### The 2024–2026 "dither" web trend
- https://www.fairdevs.com/blog/dithering-renaissance-retro-graphics-modern-design (Oct 2025, opinion piece): puts the comeback down to retro-computing nostalgia and the contrast with smooth photoreal design.
- https://abduzeedo.com/web-shaders-next-big-trend-ui-design: web shaders as a UI trend, dither as one layer in a shader stack.
- https://www.ai.joaoqueiros.com/blog/viral-dithered-website-effect-claude-code-nano-banana-seedance: a different technique, take a short generated video, sample around 11 fps, convert to a limited palette of dithered frames, use as a background. Recommends two to five strong colours. Note: this is baked video, heavier than a live shader.
- https://webdev.teknium.io/ lists stylistically unusual web libraries including the Paper dither shader.
- I did not find specific Figma, Linear or Vercel dither campaigns. I did find that Vercel released **Geist Pixel** (see fonts.md), so Vercel is using pixel type in its brand. I did not verify any Vercel page that uses dithering.

### Teenage Engineering
- Site uses proprietary bitmap-style fonts (names vary by source: te-20 / te-40, "Univers Te"), flat, almost no colour, no gradients or shadows, colour only in product photos (third-party design-system extractions such as https://emblematic.dev/sites/teenage.engineering, https://sitepeel.dev/design-md/teenage.engineering/). Fonts are not available to use.
- Take: restraint. Big pixel numerals plus lots of empty space looks premium. Do not add dither everywhere.

### Poolsuite
- Poolside FM relaunch as a Mac OS 9 style desktop, designed by Niek Dekker, built by Lewis King. Dekker said the team worked on typography and pixel rendering so it feels period-accurate (https://creativeboom.com/inspiration/poolside-fm-gets-a-refresh-with-a-90s-operating-system-in-your-browser-with-super-summer-music-and-vhs-visuals, https://en.wikipedia.org/wiki/Poolsuite).
- Take: commitment to one coherent pixel language (type, icons, window chrome, mouse cursor). For us that is a whole-app style, not a filter. I did not find details on its fonts or code.

### Palette cycling and demoscene
- Mark Ferrari, GDC 2016 "8 Bit & '8 Bitish' Graphics": https://www.gdcvault.com/play/1023586/8-Bit-8-Bitish-Graphics and https://archive.org/details/GDC2016Ferrari. Animate by rotating palette entries, not redrawing pixels. Demo: https://effectgames.com/demos/canvascycle/ and explainer https://the-pixel.art/articles/color-cycling/.
- Take: a dithered gradient background can "flow" by cycling its palette or by shifting a threshold offset, with zero per-pixel work on the CPU. In a shader this is just a time uniform added to the ramp coordinate.
- I did not research other demoscene sources beyond this.

## 3. How recap stories are built (motion and layout reference)

- Spotify Wrapped write-ups: [It's Nice That 2024](https://www.itsnicethat.com/features/spotify-wrapped-2024-graphic-design-041224), [It's Nice That 2022](https://www.itsnicethat.com/features/spotify-wrapped-campaign-identity-2022-graphic-design-301122), [Active Theory 2018 case study](https://medium.com/active-theory/spotify-wrapped-2018-technical-case-study-5b7cfb7e9d3a), [Spotify Selects on 2025](https://spotifyselects.substack.com/p/designing-2025-wrapped-turning-a).
- Patterns, from those: one big idea per card, type scaled to fit the screen exactly (2018), 9:16 frame (2024), flat loud colour, short bursts of motion, type used like a movie title sequence. A third-party guide summarises it as "two or three loud colours, one big number per slide and a short burst of motion" (https://designers-choice.net/spotify-wrapped-template/; interpretation, not Spotify's rules).
- Take: pixel/dither is a different skin on the same structure. Each card = one flat background colour or dithered gradient, one giant numeral in a pixel font, one short supporting line, a dither dissolve in and out.

## 4. What to take, as a style direction

1. **Dither the big areas, keep text crisp.** Backgrounds and transitions in a WebGL canvas, text as DOM or a separate canvas on top. Giant pixel numerals read as part of the same system without being dithered themselves.
2. **Two or three colours per dithered field.** Dither between neighbouring colours of a designed ramp (for example deep violet to coral), not black to white. That is what makes it read as playful and premium and not as 1990s Mac.
3. **Bayer, not blue noise, for the main look.** It gives the graphic, deliberate grid pattern. Blue noise looks like film grain and is better for photos. Optionally use blue noise for small photographic elements.
4. **Chunky cell size.** 3 to 4 CSS px per dither cell on a phone. Finer cells turn to grey mush on compression and screenshots.
5. **Snap everything to the cell grid.** Dither cells, type baselines, element positions and animation steps. Motion in whole cells (use stepped easing) is what makes pixel art feel crisp rather than blurry.
6. **Punchy timing:** dissolves 250 to 450 ms, count-ups in discrete steps, hold on the key number, a single hit of motion on enter. See techniques.md.
7. **Restraint (Teenage Engineering, Playdate site).** Flat colour blocks around the dithered areas, plenty of space, one accent.
8. **Export-friendly.** Shareable cards should be saved as PNG at an integer scale. Dithered output saved as JPEG or recompressed as video loses the pattern.
