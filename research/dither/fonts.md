# Pixel fonts for giant numerals and headlines

Licence info comes from search results and the font repos' READMEs, mostly via third-party roundups. Before shipping, open each font's `OFL.txt` (or CC0 notice) and copy it into the repo next to the font files. OFL allows web embedding with `@font-face`, requires keeping the copyright and licence notice with distributed files, and forbids selling the font on its own. Reserved Font Names matter only if you modify the font.

## Shortlist

| Font | Licence | Source | Best for |
|---|---|---|---|
| Geist Pixel (5 variants) | SIL OFL 1.1 | https://github.com/vercel/geist-pixel-font, npm `geist` (`geist/font/pixel`), https://vercel.com/font | Giant numerals and headlines, pairs by design with Geist Sans |
| Departure Mono | SIL OFL 1.1 (site code is MIT) | https://departuremono.com/, https://github.com/rektdeckard/departure-mono | Labels, captions, small numerals, tabular data |
| Jersey 10 / 15 / 20 / 25 | SIL OFL 1.1 | https://fonts.google.com/specimen/Jersey+10 and `+15`, `+20`, `+25` | Tall numerals and headlines, sporty |
| Pixelify Sans | SIL OFL 1.1 | https://fonts.google.com/specimen/Pixelify+Sans | Friendly headlines, variable weight |
| Silkscreen | SIL OFL 1.1 | https://fonts.google.com/specimen/Silkscreen | Small caps labels, tags |
| Tiny5 | SIL OFL 1.1 | https://fonts.google.com/specimen/Tiny5 | Small UI text, 5 px core height |
| Micro 5 | SIL OFL 1.1 | https://fonts.google.com/specimen/Micro+5 | Very small text, tiny captions |
| Handjet | SIL OFL 1.1 | https://fonts.google.com/specimen/Handjet | Variable display, dot-matrix to solid |
| Press Start 2P | SIL OFL 1.1 | https://fonts.google.com/specimen/Press+Start+2P | Game-arcade headlines, one-liners |
| VT323 | SIL OFL 1.1 | https://fonts.google.com/specimen/VT323 | Terminal-style text |
| monogram | CC0 | https://datagoblin.itch.io/monogram | Small UI text, no attribution needed |

## Notes per font

### Geist Pixel
- Vercel's pixel display family, part of the Geist set. Five variants: Square, Grid, Circle, Triangle, Line (CSS variables `--font-geist-pixel-square`, `-grid`, `-circle`, `-triangle`, `-line`). Made with Andrés Briganti.
- Release: `geist@1.7.0` on GitHub (6 Feb; the release page did not show the year, other sources say 2026). npm package `geist` covers Sans, Mono, Pixel and Serif.
- Licence: SIL OFL 1.1 (repo contains `OFL.txt`).
- README calls it a display typeface for headlines and logos, so it is meant for large sizes, not body text.
- Strengths: it is the one family here that is explicitly designed to sit next to a clean grotesk (Geist Sans). The circle and grid variants give a dot-matrix or LED look that fits big recap numbers and looks less "8-bit game" than Press Start 2P.
- Unknowns: file formats in the release assets, glyph coverage, numeral spacing. Check the releases page or the npm package files. One third-party site (fontpair.co) says it is on Google Fonts, I could not confirm that from an official source, so use npm or GitHub as the source.
- Note: not a Next.js project necessarily; the `geist/font/pixel` import is for Next. For plain web, copy the woff2 files out of the npm package and use `@font-face`.

### Departure Mono
- Monospaced pixel font by Helena Zhang, inspired by early command-line interfaces and late 90s/early 00s pixel fonts.
- Licence: SIL OFL (font), MIT (site code). Some aggregators list MIT for the font, that is a mix-up with the site.
- Pixel-perfect rendering at font sizes in multiples of 11 px (11, 22, 33, 44...), says the official site. It also suggests tweaking letter-spacing.
- Strengths: clean, modern, techy, not cartoonish. Monospace means numerals line up, good for counters that tick up. Good for captions and labels next to bigger numerals.
- Download: GitHub releases (file formats not stated on the page). No web-embedding instructions, so self-host files from the release.

### Jersey 10, 15, 20, 25
- By Sarah Cadigan-Fried, from the Soft Type Collection (originally made for knitters to chart text). Added to Google Fonts in April 2024. Jersey 10 has capitals ten pixels tall and is described as thin and tall. The number in the name looks like the capital height in pixels, so higher numbers should be finer grids; I did not confirm that for 15, 20 and 25.
- Licence: SIL OFL 1.1. Single weight (Regular 400). Latin and Latin Extended, no Cyrillic or Greek (stated for Jersey 25).
- Strengths: tall, narrow, sporty, great for giant numerals on a phone because it uses height rather than width. The higher numbers probably give smoother large text (unconfirmed, compare the specimens). Easy to load from Google Fonts or Fontsource.
- Same designer has Jacquard 12 and 24 and Micro 5 (pixel fonts on Google Fonts).

### Pixelify Sans
- Variable font, weight 400 to 700, by Stefie Justprince.
- A GitHub note from another project says its outlines are not on one strict pixel grid, so it is less strictly crisp when scaled than a true bitmap font. Fine for friendly headlines, less good for the "perfect pixels" look.
- Strengths: weight axis gives hierarchy (bold for headlines, regular for sub text) from one file. Rounded and friendly.

### Silkscreen
- By Jason Kottke, made for small web graphics. Regular and Bold. Has no real lowercase (lowercase shows as capitals).
- Strengths: strong small-cap labels like "TOP SONG" or card tags. Weak for sentences.

### Tiny5 and Micro 5
- Tiny5 by Stefan Schmidt, OFL 1.1, core letterforms five pixels tall, slightly looser spacing than Micro 5. Micro 5 by Sarah Cadigan-Fried, built to stay legible at extreme small sizes, a "Micro 5 Charted" variant exists.
- Strengths: tiny supporting text on cards at very small pixel heights; keep them at multiples of their pixel size.

### Handjet
- Variable font on Google Fonts, OFL 1.1. Axes allow it to move from a loose dot-matrix look to solid shapes (reported as 23 shape transitions).
- Strengths: animated weight/shape axes could drive a "type resolves from dots to solid" intro on a number. Variable-font animation on mobile has a cost, test it.

### Press Start 2P
- By CodeMan38, OFL 1.1, Reserved Font Name "Press Start 2P". Very wide, all-caps feel.
- Strengths: instantly reads as arcade. Weakness: it is the cliché, wide, hard to fit big numerals in a narrow phone card, and it looks "retro-cheap" rather than premium, which the brief wants to avoid. Use only as an easter egg.

### VT323
- Terminal-style font on Google Fonts, OFL 1.1. Thin strokes, lower contrast at small sizes. Suitable for terminal-flavoured copy such as "$ wrapped --year 2026". Not great for giant numerals.

### monogram
- CC0 pixel font by datagoblin. Public domain dedication, no attribution needed. Small, plain, readable. Good for UI text in a pixel layer; limited at big sizes since the bitmap grid is coarse.

## Pairing with a clean grotesk for body text

Opinions, not from sources:
- **Display: Geist Pixel (Square or Grid) + body: Geist Sans.** Designed as a family. Top pick if the app is happy to take the Geist package.
- **Display: Jersey 25 or Jersey 10 + body: Inter, DM Sans or Geist Sans.** All on Google Fonts, zero setup. Jersey's tall shape contrasts well with a wide neutral grotesk.
- **Display: Pixelify Sans (bold) + body: DM Sans.** Friendlier, more rounded and toy-like.
- **Labels: Departure Mono** next to either of the above for small caps and counters.
- Keep to **two** type voices on a card: one pixel font, one grotesk. Add Departure Mono only for tiny labels.

## Rendering pixel type well

- Set sizes to a multiple of the font's native pixel height (Departure Mono: 11 px steps, per its site). For the others, check by eye on a phone: pick the sizes that look crisp and snap to them. I did not find native grid sizes in the sources for Geist Pixel, Jersey or Tiny5.
- Use `-webkit-font-smoothing: antialiased` consistently and test. Browsers anti-alias pixel fonts anyway, and at fractional DPR the edges can blur. If crispness matters for the big numbers, render them to the same low-res canvas as the dither (draw the text with `fillText` at cell resolution, with `imageSmoothingEnabled = false`, scale up with `image-rendering: pixelated`). That makes type and dither share one pixel grid.
- Fit giant numerals to the card width with a JS measure-and-scale step, then round the font size to a valid grid step.
- Preload the one or two font files used on the first card (`<link rel="preload" as="font" type="font/woff2" crossorigin>`), `font-display: swap` is wrong here because a fallback flash of a smooth font looks bad on a pixel layout; prefer `font-display: block` with a short timeout.
- Subset to digits, a few punctuation marks and Latin letters if file size matters (OFL allows subsetting; if you modify a font with a Reserved Font Name, you may need to rename it, check each OFL.txt).
