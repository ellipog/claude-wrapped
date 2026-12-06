# Spotify Wrapped by year

Reference notes on how each edition looked and moved. Inspiration only, see the "do not copy" list at the end.

How to read the confidence marks:

- **Stated**: Spotify or a named designer said it.
- **Seen**: read off the press images linked in `sources.md`.
- **Est.**: hex values are my estimates from the images by eye. No official palette was published for any year. Treat them as direction, not as values.
- **Unknown**: not found in any source. Spotify does not publish per-card timings, easing, or font sizes.

Format constants across years (Seen in 2023/2024 images, Android Police guide for the controls):

- Vertical story format, segmented progress bar across the top, pause / volume / close buttons top right, a "Share this story" pill at the bottom of shareable cards.
- Tap right to advance, tap left to go back, press and hold to pause.
- The 2024 summary share screen also shows a "Share" button, page dots for four share variants, and "Replay from beginning".
- Spotify's own auto-advance time per card is not published. The only number that turned up is a third-party clone using 9 s per story, which is that project's own choice.
- Format change in 2025: a reviewer (Rosie's Growth Dives) describes one continuous vertical scroll instead of tap-through stories, with a horizontal swipe in places. Spotify's own post only says you can change the speed and revisit moments without restarting. This is a single reviewer's account, treat it as likely but not confirmed.

---

## 2026

**Theme (Stated):** the globe and topographic map contour lines. Fluid, organic shapes radiate, pulse and ripple, described as "music made visible". On their own the shapes are abstract, together they form a globe. Wrapped is in its twelfth year.

**Motion (Stated):**
- First year with audio-reactive graphics. Shapes and colours respond to the music. Brand Design Director Ellen Pai says shapes move to the BPM of the listener's tracks and pulse on the downbeat, "subtle" but personal.
- Topographic contour lines flow. The map motif carried onto out-of-home ads.
- Tactile warmth from 1990s and 2000s visual culture, "warm and handmade rather than slick" (Campaign / THEINSPIRATION).
- Soft, grainy dark backgrounds with oil-slick iridescent gradients (Seen in the receipts image: purple-black ground, green / blue / orange / violet blobs fading into it).

**Type:** no typeface named by any source for 2026. Seen: coloured gradient fills on card titles ("Top songs" in orange-red, "Top playlists" in lime, "Top albums" in violet, "Top artists" in blue), which colour-codes each list.

**Colour (Seen, Est.):** near-black `#0D0D14`, deep violet `#2A1F5C`, iridescent green `#7CE05A`, orange `#FF8A3D`, violet `#8F7BFF`. Logo bug tinted lilac.

**Cards (Stated, newsroom post; no official order given):**
Intro Track (the first song you played in 2026), Minutes Listened, Top Songs, Top Song Journey (top three songs, play counts, discovery date), Top Artists, Top Artist Trading Cards (top five artists), Listening Age 2.0 (guess your age change first), Top 5 Genres (tap a genre to hear its sound), Top Playlists, Top Album Crate (flip through a digital crate), Audiobooks Summary, Your Year as a Book (generated book title), Listening Place, Sound Status, Audio Twin, Time Machine, then Wrapped Party. Image filenames hint at numbering (Listening Age = 04, Top Playlists = 07, Time Machine = 12), which is inference only.

**New mechanics:**
- **Listening Receipts:** an icon in the bottom-right corner of the top songs / artists / albums / playlists / podcasts stories opens a bottom sheet with a ranked list, per-item month-by-month bar chart, and the ranking rule in a short paragraph. Up to the top 20.
- **Artist trading cards:** first-stream date, most-played track, distinct tracks and days listened, "Listening Power" scored 1 to 1,000, global percentile or rank.
- **Sound Status (18+):** one of six relationship-style labels. Named ones: "Single" (kept finding new artists), "Love Triangle" (two favourite artists in heavy rotation), "Long Distance Relationship" (five or more languages). Illustrated as charms by artist Karan Singh.
- **Listening Place:** matched to one of 25 filmed real-world places ("a low-lit limo with extra drama", "a subway platform at midnight", "an open field with no cell service"). Filmed by Spotify staff, not generated. Not shown if the match is weak.
- **Audio Twin (18+):** anonymous match with a listener in another country, shows their location and gives you one of their top songs.
- **Time Machine:** how taste changed across earlier years.
- **Your Year as a Book:** a generated book title.
- **Wrapped Party:** up to nine friends, 24 hours to join, no longer live. Group quiz, Listening Age reveal, superlatives that earn charms for a shared chain.
- Data window Jan 1 to Nov 15. Minimum 30 tracks played past 30 s and 5 artists.

**AI (Stated, Fast Company / THEINSPIRATION via search snippets, Campaign):** the team removed AI from the core experience and says the design is human-made.

**Copy (Stated):** playful and flirty relationship language for listening habits (Single, Love Triangle), second person, cinematic descriptions for places.

**Standout ideas:** audio-reactive shapes on the BPM; receipts sheet as a drill-down from a story; one hand-filmed place instead of a stat; colour-coded list titles.

**Images saved:** `2026-card-receipts.jpg`, `2026-card-top-playlists.gif`, `2026-card-artist-trading-cards.gif`, `2026-card-time-machine.gif`, `2026-card-listening-age.gif`.

---

## 2025

**Theme (Stated):** "visual mixtape"; "flicking through a magazine"; mix CD with doodles and a DIY look. Jeremy Wirth (global executive creative director): the tension between chaos and clarity. Press coverage also ties it to 1980s and 1990s subcultures, retro sport and street culture.

**Type (Stated / Seen):** Spotify Mix (introduced 2024). Condensed, bold, dense, italic and outlined display styles on a grid. The "2025" digits are set as a stacked, rotated, outlined numeral running down the left edge of share cards, with a hand-drawn squiggle line over it (Seen).

**Colour (Seen, Est.):** black and white base with saturated accents on photos, covers and numerals.
- Card ground: off-white `#EEEDE6` or charcoal `#262626`.
- Numeral accents: mustard `#D9B72A`, lilac `#9A8CFF`, red-orange `#E8452C`, acid green `#8FD21A`.
- Presentation backdrop: periwinkle `#9A8CFF`.
- Header art from newsroom: green lettering on off-white; top-list art is a black distressed ground.
- Texture: scratchy, distressed, retro holographic, pin badges (Clubs).

**Motion:**
- Animated "trim paths" line work in black and white (reviewer Brandon King).
- Concentric rings radiating outward as an optical pattern; white speed lines (Brandon King).
- Top Artist Sprint: five artists race and swap rank month by month; the phone vibrates when the sprint starts (Rosie's Growth Dives).
- Parallax layers; pacing alternates between dense full-screen patterns and calm, spacious screens, which the reviewer calls "breathing".
- Built in Rive: prototype with dummy data, final animation authored in Rive, engineering then feeds real data. One reusable story-card component with different content, timing, and states. Handles text length changes, localisation and late edits (Rive blog).

**Cards (Stated):**
Classic: Minutes Listened, Top Songs (top 5, playlist now shows stream counts for the top 100), Top Artists (up to 5), Top Genres, Artist Clip, Top Podcasts.
New: Listening Age, Top Song Quiz, Top Albums, Top Audiobook Genre, Author Clip, Podcaster Clip, Top Artist Sprint, Fan Leaderboard, Clubs, Listening Archive (AI-written summaries of biggest listening day / most diverse / most nostalgic day, English only, up to five), Wrapped Party. 16 moments in total per one reviewer (6 returning, 10 new).

**Mechanics:**
- **Listening Age:** based on the reminiscence bump. Finds the five-year release span you favour more than same-age listeners, assumes you were 16 to 21 then, and derives an age. Opener is a question about your age in music. Copy is hedged ("hypothesize").
- **Clubs:** six groups (Soft Hearts, Full Charge, Grit Collective, Cloud State, Club Serotonin, Cosmic Stereo Club) with a role inside each (Club Leader, Scout, Archivist). Pin-style emblems in black and white. One reviewer found the category confusing but liked the emblem art.
- **Top Song Quiz:** guess your top track first. A wrong answer gets a red cross and "failure builds character".
- **Fan Leaderboard:** rank among fans of your top artist.

**Share (Seen):** 9:16 cards in off-white and charcoal, with photo in a checker / stripe / dot frame, the stacked "2025" numeral, a two-column list (Top Artists, Top Songs), then Minutes Listened and Top Genre in large type, logo bottom left and `SPOTIFY.COM/WRAPPED` bottom right.

**What was said:** a UX writer described the year as a recovery after 2024. Reviewer: layered style feels like a "world" rather than a slideshow; interactivity (quiz, parties, navigation) turns watching into doing; the listening-age idea gets drowned by the number of features.

**Numbers (Stated, Q4 earnings via Rive blog):** more than 300M users engaged (+20%), more than 630M shares across social media (+42%).

**Images saved:** `2025-share-cards.png`, `2025-clubs.png`.

---

## 2024

**Theme (Stated):** tenth anniversary, "reinvention and evolution", genres colliding, "playing at full volume" (Rasmus Wangelin). Teasers placed the logo over imagery of the year's big music moments.

**Type (Stated):** Spotify Mix used in Wrapped for the first time. It is the main graphic element, looped and transformed across the canvas. A "hyperloop" motif built from the numerals 2 and 4. Share screens switch to a condensed cut of the typeface, larger and bolder (Alex Jimenez).

**Colour (Seen, Est.):** black base with high-contrast gradient blends.
- Hot pink to red gradient ribbons `#FF2D9A` to `#E8102A` on black.
- Share card ground colour swaps per variant: cyan `#0AAEF0`, black, red `#E61E00`, yellow `#FFF000`, black with blue-purple.
- Green `#19E64C` to blue gradient ribbon variants.
- Bright blue presentation backdrop `#08AEF0`.
- Rule from the Jimenez review: type sits on flat colour, not on gradients.

**Motion (Stated / Seen):** looping, transforming shapes. Stepped, extruded "3D tube" forms made of many offset layers that read as a sweeping ribbon. Iridescent shapes shift across yellow in the teaser animation. Type as pattern: oversized, gradient-filled and cloned digits, with the glyphs left undistorted.

**Cards (Seen, Stated):** intro ("Your 2024 Wrapped is here"), Minutes Listened (big numeral "72,876" plus "That puts you in the top 1% of listeners worldwide"), Biggest day ("Your biggest day was June 4 with 183 minutes", "Where do you find the time?"), Your Music Evolution (new this year), Top Artist (photo framed by geometric shapes, "Top Artist For 350K Fans"), Top Songs and Top 5 lists, Top Podcast, a summary share card. No Top Genres or Top Albums this year. AI podcast built with NotebookLM.

**Layout pattern (Seen):** each topic has an animated intro panel, a plain text slide, and a share layout. Same ribbon art placed at the top and bottom edges of text slides, black ground, centred white bold text with a lighter second line.

**Share (Seen):** four swipeable variants of the same data (black, cyan, red, yellow, each with an album-art focus). Two columns of five artists and five songs, "Minutes Listened" with a large number, logo and URL at the bottom.

**Reception:** heavy user criticism: "boring", "reeks of AI", missing genres and albums, layoff context (Forbes, Creative Bloq, Adweek). Söderström reportedly said it was the biggest Wrapped but with more negative feedback than before. First 12 hours up 26% over 2023 and a record number of shares anyway (Rosie's Growth Dives). Alex Jimenez praised the visuals: simple colours and type, type as form, a small amount of variety. I found no named professional designer criticising the 2024 visuals as AI-looking; that criticism came from users and was about the AI features and the feeling of a template.

**Images saved:** `2024-card-minutes-listened.jpg`, `2024-card-top-artist.jpg`, `2024-card-music-evolution.jpg`, `2024-share-summary.jpg`.

---

## 2023

**Theme (Stated):** "No grid, no rules." A chaotic year of culture, the blur between internet and real life, early-internet nostalgia seen through a modern lens. Looser than 2022's symmetric monograms (Wangelin). Direction set in June; design directors Mariola Bruszewska and Bruno Borges ran weeks of exploration; delivered as a global toolkit.

**Type:** not named by Spotify. A community wiki lists Circular. Seen in the images: bold geometric sans in sentence case, headline text medium-large, dark text on bright flat fields; a distorted glitchy font in the "approved / wrapped" animation.

**Colour (Seen, Est.):** flat saturated fields. Coral red `#FF5A47`, mint green `#19D1A5`, lavender, lilac, yellow, black. Pixelated pastel-to-acid gradients (pale lilac, yellow, orange) used inside shapes (the pixel map), with neon outlines and 3D swirl accents.

**Motion (Stated / Seen):** pixelated shapes, flickering borders, digital noise on GIF stickers; scrolling text strips; word swaps ("because" to "parenting"). Native animations for anything data-driven; Lottie (authored in After Effects) for brand visuals with no parameters (Spotify Engineering). Examples: the genre sandwich, with bread type and ratios varying per user, and a card flip triggered by interaction.

**Cards:** Top songs, artists, podcasts, genre "sandwich", Me in 2023 (12 characters such as the Hypnotist or Hunter), Sound Town (matched to a city), Top 5 lists. Sound Town sequence (Seen): "This year, your listening took you places" with a globe, then "And one place listened just like you", then the globe zooms into a pixelated map and lands on a city with "People there are far more likely to be fans of Bad Bunny, Shakira, and Peso Pluma." Background changes from coral to mint between slides.

**Numbers:** 227M monthly active users (record), first year in any web browser, 170 markets, 35+ languages.

**Reception:** an anti-design continuation of 2021, vibrant but less polished than earlier years; some users could not get Me in 2023.

**Images saved:** `2023-sound-town.png`.

---

## 2022

**Theme (Stated):** "Self-expression and play." Multiplicity: no two people look the same.

**System (Stated):** monograms, layered interlocking shapes (square, spiky, rounded) built on a 16 by 16 grid, 48 shape and colour combinations, used as backgrounds and as frames for artwork. Each layer was given its own movement "personality" by Hornet (animation studio). The system scales from phone to billboard. A roughly 250 page toolkit went to partners. "Text wall" templates that scale text to fit any copy length (Lovatt / Vucko).

**Type:** not named. Large bold figures on stat and trend cards (for example "520K", "660%"). Reviewers describe walls of text.

**Colour (Seen from It's Nice That summary):** generous: vibrant purple, green, yellow, orange, pink, lime, plus black. Colour pairings that vibrate against each other.

**Cards (Stated):** Minutes, Top Song (play count and day you played it most), Top Artists and Genres, Audio Day (morning-to-evening story), Listening Personality (see below), Artist Messages (video thank-yous from 40,000+ artists in a vertical full-screen feed; at most 10), Top Songs playlist. Mobile only.

**Listening Personality (Stated):** modelled on Myers-Briggs. Four binary traits: Familiarity or Exploration, Timelessness or Newness, Loyalty or Variety, Commonality or Uniqueness. 16 types such as "The Maverick" and "early adopter" and "voyager". Inputs: discovery habits, average song age, artist range, comparison with other listeners. Each type has its own colourful share card.

**Share:** Instagram, WhatsApp, Messenger, Line, a Snapchat Lens tied to your personality, Bitmoji outfits, GIPHY GIFs.

**Images saved:** `2022-monogram-grid.png` (the 16 by 16 grid construction), `2022-monogram-shapes.gif` (layers moving), `2022-card-music-personality-share.webp`.

---

## 2021

**Theme (Stated / reviewers):** disorder, a pop-culture and TikTok mashup, anti-design. Reportedly inspired by the "charging port text" trend.

**Type (Seen in reviews):** a text generator that stretched and squashed names into tall condensed shapes, adapted from Kiel Mutschelknaus's Space Type Generator; long names became "scrunched text resembling an illegible barcode".

**Colour:** clashing, uncommon shades of traditional colours, unique combinations per person. Praised for energy by most reviewers, including Alex Jimenez, who said the palette was not the problem.

**Cards:** Instagram Stories-style slides, "Top Genres" with vertical letters (the biggest complaint), a ribbon of custom text with square-cropped images, an interactive card game, Audio Aura (top two moods shown as a swirling gradient, darker meaning more listening; made with aura reader Mystic Michaela, per Spotify), Wrapped Blend, artist videos.

**Reception:** the 2021 type was described as "distortion first, communication second"; the ribbon and the square images did not integrate. Nearly 60M shares anyway.

**Lesson worth keeping:** algorithmic or distorted type needs rules that protect legibility (reflow, never stretch arbitrarily).

---

## 2020 and 2019 (contrast)

**2020 (Envato, TechCrunch):** theme "Gratitude and Resilience". Bright colours, sans-serif, artist headshots, multicolour gradients, reflected imagery, gradient fills over solid colour. Critics found 12+ colours overwhelming and inconsistent. First stories-style Wrapped. Quizzes (guess your top podcast, artist, decade), badges (Tastemaker, Pioneer, Collector), "Story of Your 2020" (top song from first play to the 100th), four share-card colours to choose from. Mobile only with a web version for non-users.

**2019 (Envato, Clio):** "A Decade Wrapped", Circular Sp UI Bold, electric palette, open layered compositions, 3D animation for Premium. Covered 2010 to 2019 for the first time. Won a Grand Clio in Design.

**2018 (Active Theory, Jimenez):** first website, personalised posters. Type used cinematically, with animation leading into data stories like a film title sequence. Colour from user imagery matched to a palette with CIEDE2000. Cited as the legibility benchmark: custom layouts adapt to the data, and the type holds in 21 other languages.

**2016 (Envato):** 50s red, rose, mint and black, vibrating text, squiggle shapes. Tone: "Thanks, 2016. It's Been Weird."

---

## Do not copy

- Spotify and Wrapped names, the logo and its soundwave bug, Wrapped-specific logo remixes, the green.
- "Wrapped", "Unwrapped", "Audio Aura", "Sound Town", "Listening Age", "Listening Personality", "Sound Status", "Audio Twin", "Listening Place", "Clubs", "Top Artist Sprint", "Time Machine" as feature names. Use your own names.
- Spotify Mix and Circular. Pick a different typeface with its own licence (see `what-makes-it-work.md`).
- The 2024 ribbon forms, the 2022 monograms, the 2025 stacked outlined year numeral with squiggle, the 2026 topographic globe and iridescent blobs, the 2023 pixel map.
- The exact card sequence, the share card layout (photo frame, two-column lists, big minutes number, URL bottom right), and the 12-character / 16-type / 6-club personality schemes.
- Spotify's copy lines (for example "Where do you find the time?", "failure builds character", "top 1% of listeners worldwide").
- Artist photos and album art from the press images. The saved screenshots are for reference only and stay in this folder.
