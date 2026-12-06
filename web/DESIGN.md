# Claude Wrapped: design

## Concept

The visual system is called **Threshold**. Dithering is one comparison per pixel: is the value above the threshold or not. Everything on screen follows that rule. Soft, moving fields (contour lines, ripples, rays, blobs) are computed smoothly and then cut by an 8×8 Bayer matrix into a handful of flat colours on a chunky pixel grid. Type and charts sit on the same grid.

The reference is Spotify Wrapped 2026: near-black violet grounds, oil-slick blobs and contour lines, colour-coded titles, a detail sheet one tap away, trading cards. Threshold keeps that mood and replaces the soft grain with ordered dither, the grotesk with pixel type and the centred layout with a left-aligned column. No Spotify name, logo, font, asset or layout is used.

What is distinctive:

- The field is iridescent. Each ramp crosses hues (violet to lime to orange), so a dithered band reads as oil on water, not as a greyscale gradient.
- Text never sits on dither. Each card measures its text block and the field goes flat behind it. The header strip (progress bar and buttons) is always flat. Two cards keep the field everywhere and put their text on opaque plates instead (records, share).
- Charts in the story are drawn with the same dither cells as the background: magnitude is dither density.
- Motion is smooth for type and stepped for pixels. Wipes between cards advance in 16 visible steps in Bayer order.

## Grid

- Dither cell: 3 CSS px, rounded to whole device pixels. The field canvas is drawn at one fragment per cell and scaled up with `image-rendering: pixelated`.
- Spacing: multiples of 6 px (6, 12, 18, 24, 36, 48). Stage gutter 24 px.
- Corners are stepped by one cell (`clip-path`), never rounded.
- Stage: full screen on phones. From 700 px wide it is a centred 9:16 stage, snapped to whole cells, with the same field continuing outside it at half resolution and two colours. A card index sits on the left and the key legend on the right.

## Colour

| Token | Hex | Use |
| --- | --- | --- |
| void | `#0B0918` | ground |
| ink | `#15122B` | dashboard panels |
| line | `#2A2550` | hairlines, empty marks |
| indigo | `#2B1F6B` | first dither step |
| violet | `#8A70FF` | second dither step, dashboard marks |
| lime | `#B4F13C` | lead accent |
| ember | `#FF8A3D` | accent |
| bloom | `#FF5FA8` | accent |
| ice | `#5EE6DA` | accent |
| bone | `#F2EEE3` | text |
| mute | `#A49FC4` | secondary text |

Ramps, dark to light. The shader dithers between neighbours only.

| Ramp | Stops |
| --- | --- |
| slick | `#0B0918` `#2B1F6B` `#8A70FF` `#B4F13C` `#FF8A3D` |
| aurora | `#0B0918` `#2B1F6B` `#8A70FF` `#B4F13C` `#EEFFC2` |
| ember | `#0B0918` `#3A1552` `#FF5FA8` `#FF8A3D` `#FFE08A` |
| ice | `#0B0918` `#141F66` `#4A6BFF` `#5EE6DA` `#EAFFF7` |
| bloom | `#0B0918` `#2B1F6B` `#8A70FF` `#FF5FA8` `#FFD9C2` |

Each card owns one ramp. Its title and hero number take the ramp's fourth stop. Three cards flip to a flat accent ground with ink text at their reveal (top model, value, type). The type card's ground is the type's own colour (see Claude type).

Dashboard charts: one series is violet. Categories use, in this fixed order, `#8A70FF` `#E8742F` `#2AA89A` `#C2941A` `#E85A98` `#4C8DFF` (checked with the dataviz validator against `#15122B`: lightness band, chroma, colour-blind separation and contrast all pass). Magnitude on the heatmap is a five-step violet ramp. Status colours are reserved: good `#7BD88F`, warning `#F2B33D`, critical `#FF6B6B`, always with a glyph and a word.

## Type

Two faces, both SIL OFL 1.1, vendored in `fonts/` with their licences.

- **Jersey 10** (Sarah Cadigan-Fried): display. Caps are ten font pixels tall, and one font pixel is 0.054 em, so `font-size = module × 18.5185`. Sizes are set by module so the letter pixels land on whole CSS pixels.
- **Departure Mono** (Helena Zhang): text, labels and tables. Native size 11 px.

| Role | Face | Size |
| --- | --- | --- |
| hero number | Jersey 10 | module 6 to 15 px (111 to 278 px), fitted to the column |
| statement | Jersey 10 | module 3 px (55.6 px), line-height 0.82 |
| title | Jersey 10 | module 2 px (37 px), line-height 0.86 |
| text | Departure Mono | 16.5 px / 21 px |
| large text | Departure Mono | 22 px / 28 px |
| label | Departure Mono | 11 px / 14 px |

Sentence case everywhere. Left-aligned. Numbers are compact (32.3B, $35.6K); in the dashboard the full value shows on hover, focus or long-press.

## Motion

| Thing | Duration | Easing |
| --- | --- | --- |
| line rise (mask reveal) | 520 ms, 70 ms stagger | `cubic-bezier(.2,.9,.1,1)` |
| hero slam (scale 1.5 to 1) | 420 ms | `cubic-bezier(.2,.9,.1,1)` |
| number ticker | 1400 ms | ease-out expo, redrawn at 24 fps |
| bars and cells | 600 to 900 ms | linear, `steps()` in whole cells |
| dither wipe between cards | 180 ms cover, 240 ms reveal | linear, 16 steps, Bayer order mixed 60% with a radial sweep from the tap point |
| field | continuous | drawn at 24 fps |
| field pulse on a reveal | 500 ms | gain 1.35 to 1, ease-out |

Exits are covered by the wipe, so nothing animates out. Press-and-hold freezes type, tickers, field and progress together, because all of them run on the story clock.

`prefers-reduced-motion`: no auto-advance, no wipe (a cut), field drawn once, tickers show the final value. `?still` does the same and also fixes the field's time, so screenshots are deterministic.

## Sound

Off by default. The toggle is in the story header and the choice is kept in `localStorage`; `?sound=on` or `?sound=off` sets it for one visit, and `?bed=off` leaves out the scene beds. Everything is synthesized in the browser and tuned to the card's colour ramp. The instruments, the motif, every sound and when it plays, the mix and the rules for silence are in [SOUND.md](SOUND.md). `sound-lab.html` plays all of it.

## Controls

Tap the right two thirds for next, the left third for back. Hold to pause. Swipe left and right. Keys: `→` next, `←` back, `Space` pause, `Esc` dashboard, `M` sound, `Home` replay. Segmented progress bar, pause, sound and close buttons in the header. Cards with a longer list have a "See all" button that opens that section of the dashboard.

URL hooks: `#card=N` or `?card=N` (1-based, or a card id such as `#card=projects`), `?still`, `?seed=N` (which variant of each line shows), `?sample`, `?nogl` (force the canvas fallback), `?phase=a` (with `?still`, stop a two-part card before its reveal), `?export=void` (leave the share card PNG in the DOM as a data URL, for the screenshot script), `?recorder` (make video with the browser's recorder even where it can be encoded directly), `#/dashboard`, `#/dashboard/projects`.

## Copy

Every line of the story is in `copy.js`. Most come from a pool: several ways to say the same thing, some only offered when the data earns them (a latest request after 03:00, one project with most of the share, a streak that broke, more lines deleted than added). The large lines (kick, say) have two or three variants and keep the facts as they are. The small lines (note, foot) carry a number from the data and a remark about the habit behind it. They get two lines of the 360 px column, which is 29 characters wide: a variant that a long name or a big number pushes past that is left out for that data, and so is one that needs a value the JSON doesn't have.

`js/rng.js` picks the variant. One seed decides every pick, so the story, the dashboard's type panel and a saved picture, GIF or video all say the same thing. Each pool is walked in its own fixed shuffle. A page load takes the seed after the last one (kept in `sessionStorage`), and so do Replay and `Home`, so every line with more than one variant changes and none comes back until its pool has been through. Going back and forth between cards keeps the seed. `?seed=N` sets it, and `?still` uses seed 5 unless `?seed` is given, which is what the screenshots are made with.

## Checking it

`tools/screens/copytest.calx` opens `tools/screens/copytest.html`, which mounts every card at twelve seeds, on the sample and on awkward data (nothing there, nulls, zeros, long names, other vendors' models, the less common branches), at 360 × 740 and 390 × 844. It reads every line back for holes (`undefined`, `NaN`, empty quotes) and for lines that run past their space, then checks the seed on the real page: `?seed`, `?still`, a reload, a replay and a saved picture.

`tools/screens/shoot.calx` makes every screenshot in `docs/screenshots/` from the sample data. `tools/screens/selftest.calx` opens `tools/screens/selftest.html`, which taps, holds, swipes and types its way through the story and the dashboard in headless Chromium and reports what passed. The same runner opens `tools/screens/savetest.html` when given its address: it presses the save buttons on every card, checks that each picture, GIF, video and zip that comes out decodes, and tries cancel, the sheet and the dashboard's panels. `tools/screens/saves.calx` makes the screenshots of the save row and the sheet and the example files (`export-*`). All of them need `calx serve . --port 8787` running in the repo root.

## Cards

A card is skipped when its data is missing, null, zero or empty. Durations are for auto-advance. The copy shown is what the sample says at the `?still` seed.

| # | Id | Ramp, field | Layout and copy (sample values) | Animation | s |
| --- | --- | --- | --- | --- | --- |
| 1 | intro | slick, contour | "2026" as the hero at the bottom, "Claude Wrapped", "47 days, 21 Oct to 6 Dec. Claude kept the receipts." | field swells in, lines rise | 5 |
| 2 | tokens | aurora, rain | "Between you, that makes" / **32.3B** tokens / "That is English Wikipedia, 5.4 times." / "688M a day. Somewhere a GPU knows your name." | ticker climbs through K, M, B; pulse at the end | 7 |
| 3 | requests | aurora, bars | "Claude answered" / **258K** requests / one dithered cell per day / "On 44 of 47 days. You took 3 off." / "5,864 a day. About 4 a minute, asleep or not." | day cells light in order | 7 |
| 4 | model | bloom, rays | "You had a favourite. Go on, guess." with three chips, then **Opus 5.5** on a flat bloom ground, "71% of all requests", the mix as one segmented bar with a legend, "The other 4 shared what was left." | guess or wait 3.2 s, wipe to the flat ground, slam | 9 |
| 5 | effort | bloom, stairs | "How hard Claude had to think" / **76%** "ran on high effort or more" / one bar per level, low to max / "Ultrathink got 2%. Saved for the bad days." | bars grow in steps | 7 |
| 6 | week | ice, contour | "When you show up" / 7 × 24 dithered heatmap, days across, hours down / "Wednesdays at 22:00. That's when it gets loud." / "Loudest midweek. Mondays are for warming up." | rows scan in, peak cell blinks | 8 |
| 7 | night | ice, moon | "Night owl score" / **78** of 100 / "41% of your requests came in between 22:00 and 05:00." / "Latest: 04:52. Your pillow stopped waiting up." | ticker, moon phase follows the score | 7 |
| 8 | day | ember, ripple | "One day stood out" / **1 Dec** / daily bars with that day lit / "14,324 requests. That's one every 6 seconds, all day." / "An ordinary Tuesday, apart from the $1.90K." | bars rise, the peak lands last | 7 |
| 9 | streak | ember, stairs | "Longest unbroken run" / **23** days in a row / every day as a cell, the run lit / "8 Nov to 30 Nov without a day off." / "7 weekend days went into it. They weren't asked." | run lights cell by cell | 6 |
| 10 | projects | aurora, contour | "What got your attention" / top five counted down from 5 to 1 with share bars / "403 threads on orbit alone. 31% of everything." / "orbit alone ran up $11.0K at API prices." | rows slam in from 5 up to 1 | 9 |
| 11 | tools | aurora, bars | "What Claude reached for" / **412K** tool calls / top five / "37 tool calls per message. You talk, Claude does." | bars grow | 7 |
| 12 | files | aurora, swirl | "The file that never rested" / **812** edits / path / "172 edits clear of second place." / next four files | ticker | 7 |
| 13 | records | slick, swirl | "For the record" / three plates: longest thread, biggest request, longest reply, each with a line under it ("About 154 pages without stopping for breath.") | plates drop in one by one | 9 |
| 14 | units | bloom, blob | "Put another way" / up to four comparison lines, each a number, a unit and a clause ("written out by Claude. Reviews are pending.") | lines land one by one | 9 |
| 15 | cache | ice, ripple | "Cache hit rate" / **93.4%** / 10 × 10 cells, 93 lit / "Claude re-read 30.2B tokens it already had." / "Without it the bill is 5.1× the size. Stay on topic." | cells fill | 7 |
| 16 | value | ember, rays | "Billed by the token, this was" / **$35.6K** / two towers to scale: what you paid, what it was worth / "$756 a day. A nice hotel, every night." / then **57×** "what you paid" on a flat ember ground, "$35.6K of Claude for $620. Nobody tell them." | towers rise, wipe, slam | 9 |
| 17 | speed | ice, rain (sideways) | "First word on screen in" / **1.48 s** / one bar per model / "A full reply takes 6.42 s. The slowest took 9 min 58 s." / "Haiku 5.5 was quickest off the mark: 410 ms." | bars race | 7 |
| 18 | limits | ember, ripple | "Nearest miss" / **99%** of a 7-day limit / near misses, windows maxed, resets claimed / "One of those near misses left paint." | ticker stops just short of 100 | 8 |
| 19 | github | aurora, bars | "And some of it shipped" / **306** commits / lines added against deleted / PRs merged, repos / "202K lines deleted. Some were yesterday's." | commit cells, diff bar | 8 |
| 20 | months | bloom, stairs | "Month by month" / one row per month with its bar, top project and top model / "November carried 69% of it. The others watched." | rows in order | 8 |
| 21 | firsts | ice, contour | "First contact: 22:05, 21 October" / timeline of firsts | nodes draw down the line | 8 |
| 22 | type | slick, then the type's colour and field | "You have a type." / four big letters, each flickering between its two poles, with the pole's word under it / then on the type's flat colour: the code in ink, the name, the blurb, four axes | letters lock one by one in Bayer order, wipe, the code slams, the name and blurb drop, the axes grow out from the spine, arpeggio | 12 |
| 23 | share | slick, contour | the 9:16 summary, four colourways, a switch for the project name | none | stays |
| 24 | door | slick, door | "The numbers, in full" / Open the dashboard / Replay | door glows | stays |

## Claude type

The code is four letters, one per axis: night (D/N), depth (Q/P), build (T/B), fleet (S/F). There is no emblem. The code is the graphic: its letters are cut from Jersey 10 into dither cells (`js/glyph.js`), a whole number of cells to the font pixel, and all 16 codes are set at one size. Each type's look is read off its letters by one table in `js/type.js`:

| Letters | Decide | Values |
| --- | --- | --- |
| night + build | the colour the reveal lands on | DT ice, DB ember, NT bloom, NB lime |
| depth + fleet | the field behind it | QS rays, QF rain, PS ripple, PF swirl |

An axis is drawn as a dotted line from pole to pole with a spine at the middle and a solid block from the spine toward the pole that won, as long as the lean: nothing at 50%, the whole half at 100%. The four axes stack on one spine. The winning pole's word sits on an ink plate. The story card, the share card and the dashboard panel all draw the code and the axes with the same functions; the dashboard adds the winning pole's share as a number.

## Share card

1080 × 1920 canvas, 8 px cells (135 × 240). Safe margins 72 px sides, 120 px top, 200 px bottom. The type code in cells as the largest thing on the card, the winning pole's word under each letter, the type's name, tokens, then a two-column grid of top model, top project, API value, streak, peak hour, top tool, commits. The field is a band along the bottom edge, under the text. Four colourways. A switch hides the project name. The save row saves it like any other card, in the colourway that is showing.

## Saving

A row sits under the stage: Picture, GIF, Video and More. On a desktop it hangs off the bottom of the 9:16 stage and shares its 3 px line; on a phone it is a 48 px strip at the bottom of the screen and the stage takes the rest. A narrow row drops its words before its buttons. Nothing in it reaches the stage, so saving never moves the story; the story clock stands still while a file is made and runs again after.

| File | Size | What it is |
| --- | --- | --- |
| Picture | PNG, 1080 × 1920 | the card as it ends up, the field at the same moment as `?still` |
| GIF | 540 × 960, 70 ms a frame, one 256-colour table with the palette's colours pinned | a loop that opens on the finished card: the end of its hold, the wipe, the entrance, the hold |
| Video | MP4 (H.264), 1080 × 1920 or 540 × 960, 30 fps, with the story's sound when sound is on | one card: the same loop as the GIF. Several: from the first card's entrance to the last card's hold |

More opens the sheet: every card as a small picture to tick (All, None, This one), the format, a file each or one GIF or video of the cards in order with the story's wipe between them, the video's size and sound, and the answer to play on a card that asks for one. The foot of the sheet says how many cards, how long and about how big before anything is made, then shows progress and Cancel. Several files are handed over as one zip. On a touch screen that can share files they go to the share sheet instead; if the sheet is dismissed, or the browser wants a fresh tap, the files wait in the row with Share and Save.

A finished card stays up 1.9 s before the next wipe (the share card 4.2 s). In a GIF or video it can stay longer, so there is time to read it in a post:

| Where | Hold |
| --- | --- |
| the row's GIF and Video | +1 s |
| the sheet, a file each | +1 s on every card |
| the sheet, one file | +2 s on the last card, +0 s on the others |

In the sheet every picked card has a stepper across the foot of its picture, from +0 s to +10 s, and a row sets the hold at the end of a file with one press (+0, +1, +2, +3 or +5 s): Hold last when the cards are one file, Hold when each is its own. While a card is held its field keeps moving and its bed keeps playing; nothing new is heard. One video longer than 2:20, the most X takes from a normal account, gets `! X takes 2:20` under its length.

How a file is made (`js/export.js`): the card is mounted again off screen on a fixed stage of 540 × 960 CSS px with 3 px cells, whatever the screen, by the same code that mounts it in the story. Its clocks are then turned by hand: the story clock that drives tickers and bars, every CSS animation and transition (paused, its time set for each frame), the field and the wipes. Each frame is painted from that DOM by `js/paint.js`, which reads boxes and glyph positions back from the browser's layout and redraws them on a canvas, so nothing is recorded from the screen and the same card gives the same file. Glyphs are snapped to whole pixels, which is the one place a saved picture is sharper than the screen. A card that waits for the viewer plays with the answer they gave, tapped for them 2.3 s in; the copy is the copy on screen.

- GIF: `js/gif.js`. Each frame stores only the box that changed, with the unchanged pixels inside it transparent.
- Video: WebCodecs H.264 into an MP4 written by `js/mp4.js`, as fast as the machine goes. The sound is the list of what would be heard and when, played through the story's own engine on an offline context (`js/audio.js`) and encoded as AAC where the browser can, Opus otherwise. Without WebCodecs (Firefox on Android, any browser on a page that isn't served over HTTPS or from localhost) the frames are played at their real speed into a canvas and the browser's recorder takes them down, as MP4 or WebM, with the same soundtrack played into the recording. Where the local server is behind the page, the file then goes to `api/finish`, which has ffmpeg re-encode it as H.264 High and AAC with the index first, the form X and phones want; without that server the browser's file is kept.
- Zip: `js/zip.js`, stored, not squeezed.

In the dashboard every panel has a save button (PNG at two pixels to the CSS px) and Save all gives every panel in a zip.

## Dashboard

Same tokens, no moving field. A dithered banner, a section nav (chips on phones, a rail from 1100 px), then panels: totals, cost, models, effort, time, days, months, projects, apps, machines, tools, files, threads, records, GitHub, cache, speed, failures, limits, firsts, comparisons, type, sources. Titles and values only. Lists are ranked rows with a bar; a row opens to show every field for that item. Every chart mark has a tooltip, and the daily chart and heatmap have a table twin.
