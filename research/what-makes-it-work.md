# What makes it work

Principles taken from Spotify Wrapped 2018 to 2026, with techniques for a web build. Each principle says where it comes from. Numbers marked **proposal** are my starting values, not Spotify's. Spotify does not publish timings or easing.

## 1. Structure and pacing

**Observed**
- One idea per card: one number or one list, one visual. (2025 coverage, Seen in 2024 images.)
- Arc across years: intro, a total (minutes), a run of top lists, one or two "personal" cards that interpret the data (personality, age, place, status, twin), a finale that is a summary share card plus replay. Interactive guesses come before reveals (2020 quizzes, 2025 Top Song Quiz, 2026 Listening Age guess).
- Rhythm alternates between dense, loud cards and calm, spacious ones (2025, reviewer calls it "breathing").
- Within a topic: animated intro panel, plain text slide, share layout (2024, Jimenez). Two or three looks per theme, not twenty.
- Roughly 12 to 17 moments per Wrapped (2025: 16; 2026: about 17 listed).
- Controls: tap right = next, tap left = back, hold = pause, segmented progress bar on top, pause / sound / close buttons top right, "Share this story" pill at the bottom of shareable cards. 2025 added speed control and jumping back to a specific moment.
- Detail on demand: 2026 receipts sheet opens from a corner icon on top-list cards. The story stays short, the detail sits one tap away.

**Techniques**
- Card list as data: `[{id, kind, duration, render}]`. Drive the progress bar and the auto-advance from one timer so pause and resume stay in sync.
- Duration per card (proposal): 5 s for number or statement cards, 7 s for lists, 9 s for interactive cards. Pause the timer on pointerdown held over 200 ms, resume on release. A short tap under 200 ms navigates.
- Tap zones (proposal): left 30% back, right 70% forward, ignore taps on buttons and the receipts handle.
- Segmented progress bar: one `<div>` per card; the active one animates `transform: scaleX(0 -> 1)` with `transform-origin: left` and `animation-duration` equal to the card duration; set `animation-play-state: paused` on hold. Done segments are `scaleX(1)`.
- Keyboard: Left / Right / Space. `prefers-reduced-motion`: no auto-advance by default, instant transitions.
- Guess-first cards (Listening-Age style): show a slider or three choices, lock the answer, then reveal the real value with a ticker that starts from the user's guess.
- Skip cards with too little data instead of showing an empty one (Spotify hides Listening Place, Clubs and others when data is weak).

## 2. Reveal moments

**Observed**
- Hide the answer, then show it: quiz first (2020, 2025, 2026), sprint race that ends on a winner (2025), crate you flip through for the top album (2026), map that zooms until it lands on a city (2023), "Where do you find the time?" after a number (2024).
- Big number as the payoff, small context line under it ("That puts you in the top 1% of listeners worldwide").
- Haptic: the phone vibrates when the 2025 sprint starts (Rosie's Growth Dives).

**Techniques**
- Two-step reveal per stat card: line 1 sets up ("You listened for"), the number counts up, line 2 lands after the count finishes (about 400 ms delay).
- Number ticker: animate with `requestAnimationFrame` over 1.2 to 1.8 s with `easeOutExpo` (`t === 1 ? 1 : 1 - 2 ** (-10 * t)`), format with `Intl.NumberFormat`, and set `font-variant-numeric: tabular-nums` so digits do not jitter. Keep the final value in the DOM from the start (`aria-label` or visually hidden text) for screen readers and screenshots.
- Race / rank-shuffle: absolutely positioned rows, move by `transform: translateY()`, step through monthly rankings every 600 to 900 ms with `transition: transform 500ms cubic-bezier(.3,.7,.2,1)`. Hold the last frame for 1 s.
- Haptics where available: `navigator.vibrate?.(15)` on the reveal beat. It silently does nothing on iOS Safari and desktop.
- Reveal-by-drag or flip for one card per Wrapped, not every card (crate, card flip). Scarcity keeps it special.

## 3. Motion and transitions

**Observed**
- Shapes are the motion layer, text stays simple. 2024: stepped, looping ribbons; 2022: layered monograms, each layer with its own behaviour; 2023: pixel and noise stickers; 2025: trim-path line drawing, concentric rings, parallax layers; 2026: contour lines and blobs that pulse with the BPM.
- Motion is parameterised by data: Audio Aura colour intensity from genre share (2021), Sound Town landing coordinates (2023), genre sandwich ratios (2023). Spotify kept data-driven animation native and used Lottie only for fixed brand loops (Spotify Engineering). Rive in 2025 so design and engineering ship the same file.
- Text length and language change must not break the animation (2025 Rive post, 2026 localisation notes, 2018 legibility lesson).

**Techniques**
- Card enter / exit: enter 450 to 600 ms, exit 250 to 350 ms (exits faster than enters). Enter: `opacity 0 -> 1`, `translateY(16px) -> 0`, `cubic-bezier(.2,.8,.2,1)`. Exit: `opacity 1 -> 0`, `translateY(0) -> -8px`, `cubic-bezier(.4,0,1,1)`. Or use the View Transitions API (`document.startViewTransition`) with `view-transition-name` on the shared elements.
- Text stagger: split headline into lines (not letters for long text), each line `animation-delay: calc(var(--i) * 80ms)`. Words for kinetic emphasis, letters only for one hero word. Use `overflow: clip` wrappers and `translateY(110%) -> 0` for a mask reveal.
- Kinetic type loop (2024 style, own letterform): repeat a large word or numeral 6 to 12 times in a column, offset each copy's `animation-delay` by 120 ms, scroll with `transform: translateY` in a 6 to 10 s linear loop.
- Stepped ribbon (own shape): stack 20 to 40 absolutely positioned copies of one SVG path, each offset by a small `translate` and rotated by `i * 1.5deg`, colour interpolated along a gradient. Animate a single CSS variable (`--phase`) that every copy reads in `transform: translate(calc(var(--i) * 4px), calc(sin(var(--phase)) * ...))`. Cheap because only one value changes per frame.
- SVG blob morph: two paths with identical command structure, animate `d` with SMIL `<animate attributeName="d" dur="9s" repeatCount="indefinite">` or GSAP MorphSVG / Flubber for mismatched paths. Alternative: one `<path>` built from N points on a circle with radius `r + noise(angle, t)` recomputed per frame, smoothed with Catmull-Rom to Bezier.
- Contour lines (topographic idea, own implementation): sample a 2D noise field on a grid, run marching squares for 8 to 14 thresholds, draw each as an `<path>` with `stroke-dasharray` equal to its length and animate `stroke-dashoffset` to draw them in (the trim-path look). Slowly shift the noise `z` for drift. Use a canvas or `OffscreenCanvas` if more than a few thousand segments.
- Path drawing (2025 trim paths): `pathLength="1"`, `stroke-dasharray: 1`, animate `stroke-dashoffset: 1 -> 0` over 600 to 900 ms.
- Audio-reactive visuals (2026 idea): Web Audio `AnalyserNode` (`fftSize = 256`, `getByteFrequencyData`) driving a CSS variable `--level` each frame; or, if no audio is played, a fake pulse from a known BPM using `performance.now()` modulo the beat length. Pulse with an ease-out on the downbeat: scale 1 -> 1.04 -> 1 over 120 ms rise, 380 ms fall.
- Parallax: 2 or 3 layers, translate at 0.2x, 0.5x, 1x of pointer or device tilt (`deviceorientation`, needs a permission prompt on iOS). Clamp to +/- 12 px.
- Use `transform` and `opacity` only, `will-change` on the animated layer only while it runs, `contain: paint` on cards, and cap canvas resolution to `devicePixelRatio <= 2`.
- Keep a static first frame for every animated card so screenshots, share images and reduced-motion users get a finished card.

## 4. Typography

**Observed**
- Spotify's own faces: Circular (2018 to 2023), Spotify Mix from 2024. Both are proprietary.
- Giant numerals as the hero. 2024 card: the number at about 4 to 5 times the body size, bold, white on black, with a small label above and a small context line below. Share card: "Minutes Listened" as the one large element.
- Titles are bold, tight leading (about 1.0 to 1.1), sentence case, centred in story cards and left-aligned in lists.
- Share screens switch to a condensed, heavier cut of the face (2024, Jimenez).
- Type as form: the digits of the year scaled up, gradient-filled, repeated as pattern, with undistorted glyphs (2024). 2025 stacked and outlined the numerals.
- Failure case: 2021 stretched and squashed names until they were unreadable. Distortion must not cost legibility.
- Text always on flat colour, never directly on a gradient (2024).

**Techniques**
- Type scale (proposal, `clamp()` so it fits any phone): hero numeral `clamp(72px, 22vw, 160px)`, statement `clamp(30px, 9vw, 52px)`, body `clamp(16px, 4.4vw, 20px)`, label `12 to 13px` uppercase with `letter-spacing: .06em`.
- Tight display: `line-height: .95 to 1.05`, `letter-spacing: -0.02em to -0.04em` at large sizes, weight 700 to 900. Loosen on body.
- Always `font-variant-numeric: tabular-nums lining-nums` on tickers and lists. Use `text-wrap: balance` for headlines and `text-wrap: pretty` for body.
- Fit long names: reflow onto lines (`overflow-wrap: anywhere`), then shrink with `font-size: clamp()` or a small JS fit-text loop; never scaleX. Test with a 40 character name and with CJK, Arabic and accented text.
- Mixed type: pair one condensed or extended display face with one neutral text face. Use only an openly licensed or self-licensed font (candidates: Space Grotesk, Bricolage Grotesque, Familjen Grotesk, Instrument Sans, Anybody (variable width), Big Shoulders, Archivo (variable width), JetBrains Mono for data). Variable fonts let you animate `font-variation-settings: "wdth"` and `"wght"` for a stretch effect that stays legible.
- Outline type for secondary layers: `-webkit-text-stroke: 2px currentColor; color: transparent`.

## 5. Colour

**Observed**
- One strong ground colour per card, flat, with one accent family. Examples: coral and mint (2023), black with pink to red (2024), off-white or charcoal with mustard / lilac / red / green (2025), near-black with iridescent blobs (2026).
- Clashing pairs are deliberate (2021, 2022: vibrating gradients) but legibility is protected by putting text on flat areas (2024).
- Share card colour variants: the same content in 4 colour ways (2020 offered 4 colours, 2024 had cyan, red, yellow, black).
- Grain and noise appear in 2023 (digital noise) and 2026 (soft grain, tactile).
- Too many colours without a rule felt inconsistent (2020 critique, 12+ colours).

**Techniques**
- Define a small token set: 5 to 6 grounds, 1 text-on-dark, 1 text-on-light, and per-card accent pair. Assign each card a ground by position so neighbours always contrast.
- Check contrast: 4.5:1 for body, 3:1 for large text. Compute in code when palettes are generated from user data.
- Duotone images: SVG filter (`feColorMatrix` plus `feComponentTransfer` table) or `mix-blend-mode: multiply` over a colour layer on a grayscale image.
- Gradient meshes: 3 to 5 large `radial-gradient` layers on one element, animate `background-position` or use blurred blobs (`filter: blur(60px)`), slowly drifting.
- Grain overlay: an inline SVG `<feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2">` as a `background-image` data URI, `opacity: .08 to .15`, `mix-blend-mode: overlay` or `soft-light`, `pointer-events: none`, fixed to the card. Keep it static or re-seed at 8 to 12 fps; do not animate per frame.
- Data-driven colour: derive hues from the data (share of a category maps to saturation or lightness), as with the 2021 aura and the 2018 colour matching (convert to Lab and compare with a perceptual distance before snapping to the palette).
- Dark mode is default for the data cards; light cards for contrast moments.

## 6. Copy

**Observed**
- Second person, present, short. "You listened for 72,876 minutes this year." then a context line. "Your biggest day was June 4 with 183 minutes." then "Where do you find the time?"
- Numbers are framed with a comparison: top percent of listeners, rank among fans, "far more likely to be fans of ..." (2023).
- Labels borrowed from other domains: dating (Single, Love Triangle), book titles, real-world places, Myers-Briggs codes, clubs and roles.
- Playful failure copy ("failure builds character"), hedged claims for fuzzy outputs ("hypothesize"), and eligibility rules stated in plain language (Spotify's explainer pages).
- Spotify's stated aims for stories: accurate, fair, reflective, "mystery and magic" (2025 post).

**Techniques**
- Template: `[setup line] [big number] [comparison line]`. Keep each line under about 6 words on the setup, under 12 on the comparison.
- Comparison honesty: only claim a percentile or rank when it is computed from real data; otherwise use a plain fact (day, count, streak).
- Write a second variant of every line for 0, 1 and "a lot" so low-data users do not read nonsense.
- Personality labels: describe behaviour in a sentence, not a verdict, and list the data behind it on a detail sheet.
- Localise: all copy through one table, with length in mind (German about 30% longer). Test layout with long strings.

## 7. Personality / archetype mechanics

**Observed**
- 2021 Audio Aura: top two moods as a colour swirl, darker = more.
- 2022 Listening Personality: four binary axes give 16 types (a code plus a name), each with its own card.
- 2023 Me in 2023: 12 characters. Sound Town: city match.
- 2024: Music Evolution (phases of taste over the year).
- 2025: Listening Age (reminiscence bump), Clubs (6 groups plus a role).
- 2026: Sound Status (6 relationship-style labels), Listening Place (25 filmed places), Audio Twin, Year as a Book.
- Pattern: reduce many signals to one memorable label, show the evidence, give it a visual identity of its own, and make it the most shareable card.

**Techniques**
- Pick 3 to 4 independent axes from your own data, threshold each against a documented rule, and map the combination to a name and a colour pair. Keep the table in one JSON file so copy and art can change without code changes.
- Give every archetype one illustration or shape rule (a generated glyph from the same grid, colours from the archetype's pair) so 16 variants cost one component.
- Always show "why you got this": 2 or 3 bullet facts.
- Offer a second chance to be surprised: a "twin" or "closest match" card needs an aggregate to compare with; skip it if you have no real comparison data.

## 8. Share card

**Observed**
- 9:16 vertical, one image per share, same content with several colourways (2024) or as a stack of four (2025).
- Contents (2024 / 2025): artwork or photo, top 5 of two lists in two columns, one big number (minutes) and one word (top genre), small logo bottom left, short URL bottom right.
- Share is built into each card (pill at the bottom) and again at the end, with "Replay from beginning".
- Designed to survive screenshots: high contrast, large type, readable at thumbnail size, safe margins.
- 2026 adds shareable trading cards for top five artists and a receipt.
- Impact numbers Spotify reported for 2025: 630M+ shares.

**Techniques**
- Render the card as a fixed 1080 by 1920 DOM block scaled to fit, export with `html-to-image` / `dom-to-image-more` or draw to a `<canvas>`. Use `navigator.share({ files })` when `navigator.canShare` allows it, with download as the fallback.
- Keep safe areas: 64 px side margins, 120 px top and 220 px bottom (stories UIs overlay buttons).
- Offer 3 to 4 colourways by swapping CSS variables on one template. Offer a 4:5 variant for feeds.
- Check fonts are loaded before export (`await document.fonts.ready`); inline images as data URLs or use CORS-enabled images, or the export will be blank.
- Put the app name and URL small at the bottom. Leave out anything private by default; give a toggle for names.

## 9. Sound

**Observed**
- Sound is optional but present: a volume toggle sits next to pause in the story chrome (Seen in 2023 and 2024 images). The 2026 story screens show a now-playing pill with a track name at the top (Seen in the receipts image), and tapping a genre plays its signature sound (Stated). 2026 audio-reactive visuals use the music's BPM.
- I did not find documentation on haptics beyond the one 2025 sprint report, or on any UI sound effects.

**Techniques**
- Default muted with a visible toggle and remember the choice in `localStorage` (wrapped in try/catch).
- Short UI sounds (under 300 ms): a soft tick for the number ticker (rate-limited to about 12 per second), a low thump on reveal. Web Audio `AudioContext` created or resumed on the first user gesture.
- If your product has no music, use sound sparingly: one reveal sound for the personality card and one for the finale.
- Respect `prefers-reduced-motion` and avoid autoplay before interaction.

## 10. Failures to avoid

- Generic or template-looking cards (2024 backlash), one layout used for every stat.
- Missing the stats people expect (2024 had no genres or albums).
- Illegible stretched type (2021) and too many unrelated colours (2020).
- Heavy AI framing on a data product; Spotify removed AI from the core of 2026 and said so. Whatever generated text you use, say how a label was produced.
- Hidden rules: Spotify publishes how each story is calculated (minimum plays, windows). Do the same on a detail view.
- Too many features drowning the main idea (2025 reviewer).
- Forgetting localisation and long strings.

## 11. Compact checklist for the web build

1. 12 to 16 cards, one idea each, an arc of intro, total, top lists, 1 or 2 interpretive cards, finale.
2. Progress segments, tap zones, hold to pause, keyboard, reduced motion.
3. One ticker, one stagger and one blob / contour system, reused with different parameters.
4. Display face with weight and width range, tabular numerals, three sizes plus label.
5. 5 or 6 grounds, flat text areas, grain overlay at low opacity.
6. Copy template `setup / number / comparison`, with low-data variants.
7. Archetype table in JSON with evidence bullets.
8. 1080 by 1920 share card with 3 colourways, `navigator.share`, safe margins.
9. Sound off by default with a toggle.
10. Show how every figure was computed.
