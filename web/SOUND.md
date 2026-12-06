# Claude Wrapped: sound

## Concept

The picture is made by one rule: a smooth field is compared with a threshold and cut into a few flat colours on a grid. The sound is made the same way.

- **Two families of sound, as on screen.** The *pixel* sounds are born on the grid: pulse waves read from wavetables, whose duty and volume only move on a 60 Hz frame, and noise from a shift register. The *field* sounds are born smooth (FM glass, a soft pad) and are then drawn on a grid: held at a clock that is a multiple of the note, and cut to a fixed number of levels through a four-step ordered dither.
- **Density is rhythm.** On screen a level becomes a count of lit cells, filled in Bayer order. The wipe between cards does that with noise: each of its 16 frames is cut into eight cells, and a frame that covers *k* eighths of the screen lets the noise through in the first *k* cells of the Bayer order. The sound thickens as the screen fills and thins as it clears, on the same frames.
- **The room is one bit.** Both reverbs are velvet noise: sparse pulses of +1 and -1, one at a random place in each slot, fading and darkening. It is a dithered impulse response.
- **One motif.** The 2 × 2 Bayer matrix read row by row is 0 2 3 1. As degrees of C major pentatonic that is C E G D. It ends on the second, which hangs. The story opens with it, spells it one letter at a time on the type card, and answers it twice: the type reveal builds a chord around the hanging D, and the last card finally steps it down to C.

## Tuning

- C is 256 Hz, so every C is a power of two (C2 64, C4 256, C6 1024).
- Intervals are five-limit just ratios from each scene's root: 9/8, 5/4, 3/2, 5/3 for the major scenes and 6/5, 4/3, 3/2, 9/5 for the minor ones. Every chord is beatless.
- Each colour ramp has a five-note scale, and all five sit inside C lydian, so moving between scenes never leaves the family:

| Ramp | Key | Root | Scale |
| --- | --- | --- | --- |
| slick | C major pentatonic | 256 Hz | C D E G A |
| aurora | G major pentatonic | 192 Hz | G A B D E |
| bloom | D major pentatonic | 288 Hz | D E F♯ A B |
| ice | A minor pentatonic | 213.3 Hz | A C D E G |
| ember | E minor pentatonic | 320 Hz | E G A B D |

- The motif and everything on the slick cards (intro, records, type, share, door) are in C. Everything else is written in scale degrees and follows the card's ramp, the thump included: it lands two octaves under the root.
- The crusher's clock is the note's own frequency times a power of two (between 11 and 22 kHz for the glass, 7 and 14 kHz for the pad). Each cycle is drawn on a whole number of steps, so what the steps add lands on the note's own harmonics and not between them.
- One sound leaves the scale on purpose: the wrong guess.

## Instruments

All of them are small WebAudio graphs in `js/audio/voices.js`, rendered once into samples (see Engineering). Pitched ones are sampled on every C and G and played at most 3.5 semitones from a sample.

| Name | Family | How it is built | Why |
| --- | --- | --- | --- |
| pix | pixel | Pulse waves from `PeriodicWave` tables (12.5%, 25%, 50% duty, band-limited, one unit from low to high whatever the duty). The duty steps thin to hollow over the first frames, there is a one-frame grace note an octave up, and the volume falls in 16 levels on the 60 Hz frame. A 16-level stair triangle adds body under 700 Hz. Three variants differ in duty order, decay and a few cents. | The lead voice. Stepped duty and volume are what a sound chip does, and it is what the letters look like. |
| glass | field | Two FM pairs and a third detuned by half a hertz: carrier to modulator 1:4 with the index falling from about 2 to 0.09 in 32 ms, so the strike is bright and the ring is nearly pure; an octave partial; 4 ms of filtered noise as the mallet. Then crushed: held at the note's clock, 8 bits, ordered dither. | Chords and anything that has to ring. Pure enough for just intonation to be heard. |
| tick | pixel | A half-millisecond bump rings a band-pass at the note (Q 16 to 28) for about 10 ms, with a 12.5% pulse blip and a noise click on top. Three variants. | The count grain. A struck resonance reads as a thing being hit, where a bare oscillator reads as a beep. |
| clack | pixel | Noise through resonances at 640, 1024 and 2560 Hz and a 256 to 128 Hz thud, 20 ms. | The dry knock under things that land. |
| sub | field | A sine dropping from 3.4 × to the note in 50 ms, into a tanh clip, with a triangle knock an octave up. | The thump. The clip gives it harmonics that small speakers can play. |
| impact | pixel | Shift-register noise under a low-pass falling from 6.5 kHz to 380 Hz in 140 ms. | Dust for a slam. |
| air | pixel | The same noise above 3.2 kHz, 0.3 s decay. | A wash for the two biggest hits. |
| pad | field | Two stair triangles 0.7 Hz apart with sine partials above, a 30 ms swell and a 0.4 s fall, crushed to 7 bits at the note's clock. | Marks a new scene. |
| dull | pixel | A 50% pulse with a stair triangle an octave below, low-passed at 1.5 kHz. | The wrong guess. |
| wipeUp, wipeDown, wipeFlip | pixel | Shift-register noise in a band that moves a step every frame, with a sharper band an octave above it, gated by the Bayer pattern described above. Cover 180 ms and reveal 240 ms between cards; 140 and 220 ms for the flip inside a card. | The wipes. |

## Sounds

Times are milliseconds on the card's clock, which starts when the wipe has finished. Scale degrees count from the scene's root: 0 the root, 5 the octave.

| Sound | When | What it is |
| --- | --- | --- |
| `intro` | First card, 120 ms, with the year slamming in | A soft thump and the motif on pix and glass: C5 with the year, E5 at 450 ms with the title, G5 at 800 ms with the line, D6 at 1150 ms left hanging in the hall. |
| `on`, `off` | The sound toggle | On is the motif in a third of a second. Off is a falling fifth, then the fade. |
| `next`, `back` | A card change, at the tap | The wipe. Forward climbs from 620 Hz to 5.6 kHz, back falls. Panned towards where the wipe starts. |
| `arrive` | A card whose ramp differs from the last one's, as the wipe covers the stage | The pad on the new root and fifth. The bed crossfades to the new key under it. |
| `tick` | Each change of a counting number | A grain. The pitch climbs six scale degrees over the count. Grains start 100 ms apart and close to 42 ms by 45% of the count, then follow the digits as the ease-out slows them. |
| `rise` | 300 ms before a count ends | Seven grains up the scale, 68, 58, 49, 41, 34 and 27 ms apart. The count's own grains stop for it. |
| `sum` | A count ends, with the field pulse | Glass on root, fifth, octave and the key's third, pix on the octave, a small thump. |
| `slam` | A hero slams in (biggest day at 260 ms, the top project last) | The thump, dust, and a bare fifth on pix. No third, so it works in every key. |
| `flip` | A card wipes to a flat ground (model, value, type) | The short bright wipe, 140 ms before the reveal. |
| `reveal` | The flat ground arrives (model, value) | The slam with the scene's full chord opening upward from it, seven notes 14 ms apart, in the hall. |
| `right` | A correct guess, at the tap | Three pix notes up to the third, landing where the reveal does 140 ms later, and two glass notes above it afterwards. |
| `wrong` | A wrong guess, at the tap | The dull square a semitone under the third, sagging 70 cents. The reveal's chord then puts the third right. |
| `step` | A row lands (projects 5 to 2, other units, each month's bar) | Pix and a knock, one scale step higher each time. On the projects card the four steps lead into the slam on the root. |
| `plate` | A record plate drops (500, 1400, 2300 ms) | A heavier knock with glass on root, fifth, octave. |
| `node` | A node of the firsts timeline (700 ms, then every 520 ms) | Glass, one scale step up each time. Six nodes reach the octave. |
| `scan` | The heatmap fills row by row (350 to 1450 ms) | Twelve quiet grains down the scale. |
| `blink` | The heatmap's loudest cell blinks (1500 ms) | A high glass fifth, three times, 900 ms apart, with the three blinks. |
| `peak` | The biggest day's bar lands (1850 ms) | The same fifth once, with a small thump. |
| `flicker` | Type card, every 110 ms while letters are undecided | A grain that alternates between the note the next letter will lock on and the one beside it. |
| `letter` | A type letter locks (1000, 1600, 2200, 2800 ms) | The motif, one note per letter, on pix and glass with a knock. The fourth leaves the D hanging for a second. |
| `type` | The type's colour arrives (about 4040 ms) | The biggest hit: thump, dust, wash, and a C chord built as the card is. Root with the code, D as the name drops in (420 ms), E with the blurb (640 ms), G and C with the axes (860 ms). |
| `axis` | Each of the four axes settles (about 1.7 s after the reveal, 140 ms apart) | The motif again, fast. After the fourth it steps up to E and stays, and the top of the chord glitters out. |
| `outro` | The share card, 300 ms after it mounts | The motif on glass, 300 ms a note, then C6 over a full C chord: the D finally steps home. |
| `door` | The last card, 300 ms after it mounts | C, G, C on glass, 180 ms apart. |
| `pause`, `resume` | The pause button and Space | A fifth falling to the root, and the root rising to the fifth. |
| `hold`, `release` | Press and hold | One low knock, one higher. |
| `swatch`, `save` | A colourway, a saved file | A pix note that steps through root, third, fifth, octave; two knocks and fifth to octave. |
| `cut`, `revealSoft`, `typeSoft` | Reduced motion | See below. |

Three names from the older set still work: `land` plays `step` (or `letter` on the type card), a `tick` without a count position plays `swatch` (or `flicker` and `axis` on the type card), and `right` anywhere but the model card plays `save`.

## Beds

One eight-second loop per ramp, in its key, playing under everything while the story is on screen.

- A handful of sine partials on the scene's chord. Each is a centre tone with a copy slightly sharp on the left and slightly flat on the right, so it drifts across the head and never cancels in mono.
- A few soft FM grains per loop, placed on a 16-cell loop in Bayer order so that few grains sit far apart.
- A band of noise that breathes once per loop: 2.4 kHz for slick, 5.2 kHz for aurora, 1.8 kHz for bloom, 6.8 kHz for ice, 900 Hz for ember, which also gets a few crackles.
- Every frequency is snapped to an eighth of a hertz and every swell is a whole number of cycles per loop, so the loop is exactly periodic. It is rendered twice over and the second pass kept, so the reverb tail of the end is already under the start.
- Rendered and stored at 24 kHz.

## Mix

Levels are the loudest 100 ms, K-weighted (the LUFS filter), measured after the master bus.

| Layer | Level | Sounds |
| --- | --- | --- |
| The biggest moment | -13 | `type` |
| Reveals | -17 | `reveal` |
| Slams and the motif | -18 to -20 | `slam`, `outro`, `intro` |
| A count landing | -22 | `sum` |
| Things landing and controls | -24 to -27 | `letter`, `right`, `door`, `step`, `plate`, `peak`, `node`, `pause`, `wrong`, `axis` |
| Scene and wipes | -26 to -31 | `arrive`, `flip`, `next`, `back` |
| Textures | -32 to -36 | `tick`, `rise`, `scan`, `flicker`, `hold` |
| Bed | -38 integrated | |

- Each note of an instrument is levelled to the same loudness when it is baked, so a score's velocities mean the same thing at every pitch.
- Hits duck the bed by 4 to 8 dB (12 ms down, 220 ms back) for as long as they speak.
- Two sends: a 0.5 s room on almost everything and a 2.3 s hall for the motif, the reveals and the last cards.
- The master bus is a compressor (threshold -15 dB, ratio 3, 4 ms attack, 140 ms release) and then a soft clip that is linear to -5 dB and cannot pass -1 dB.
- Repeats are never identical: variants take turns and never play twice running, and rows that land get up to 6 ms and ±1 dB of drift.
- Each card cuts what the last one was still playing (70 ms fade). The wipe is not cut.

## Silence

- Sound is off until the toggle is pressed. Nothing is made, baked or started before that.
- The dashboard is silent. The bed fades when the story leaves the screen.
- Text that rises, bars and cells that fill under a counting number, and charts drawing themselves make no sound of their own. One texture per card.
- A hidden tab is silent: the audio clock stops with the story's.
- Press and hold is not marked with a note, only a knock; the bed sinks under a low-pass (420 Hz) until release.
- While the story is paused, card sounds stop where they are and pick up from the same sample on resume.
- With `prefers-reduced-motion` there is no wipe, so a card change is one soft knock (`cut`); the reveals are a quiet chord with no thump (`revealSoft`, `typeSoft`); the guess, the controls and the bed (at half level) stay; everything tied to motion is dropped; the hall is off; all of it is 4 dB lower.
- `?still` is silent.

## Haptics

`sound.buzz(name)` vibrates where the browser can: `tap` 10 ms, `sum` 8-36-14, `slam` 18, `reveal` 10-120-26 (the flip, then the hit), `type` 10-50-10-50-36. A number is taken as milliseconds.

## Engineering

| File | Holds |
| --- | --- |
| `js/sound.js` | The switch: the saved choice, the context's life, the gesture that unlocks it, hidden tabs, haptics |
| `js/audio/tuning.js` | The pitch of C, the five keys, the motif |
| `js/audio/dsp.js` | Seeded noise, the velvet impulse responses, the crusher, the loudness meter |
| `js/audio/voices.js` | The instruments |
| `js/audio/beds.js` | The five loops |
| `js/audio/bank.js` | Baking: renders each instrument once on an `OfflineAudioContext`, crushes, trims, fades and levels the notes |
| `js/audio/scores.js` | Every sound as notes for the instruments |
| `js/audio/engine.js` | The player: buffer voices on the bus graph, the bed, ducking, pause and resume |
| `js/audio/demo.js` | Whole cards as lists of events, for the lab and the renders |

- Nothing is synthesized while the story plays. The first press of the toggle bakes 84 notes and the five beds (19.7 MB of samples) off the main thread, the most needed instruments first. In headless Chromium on the development machine that takes about 2 seconds. A sound that is not baked yet is skipped. When sound was left on last time, baking starts as the page loads, before the first tap.
- Baking uses a seeded generator and a fixed 48 kHz, so every device gets the same samples, and the renders in `docs/sound/` are what plays.
- The engine takes its context and the time of every event from outside. It plays live, renders offline for the tools, and renders the soundtrack of a saved video (`js/audio.js`).
- The context is made inside the first gesture after sound is wanted, with a one-sample buffer started in that gesture for iOS. A context the system suspended or interrupted is resumed by the next gesture or when the tab is shown again. The audio session is set to `ambient` where the browser has one, so the phone's own music keeps playing and the silent switch is respected.
- A playing voice is one buffer source and one to four gain and pan nodes. At most 40 play at once. A count plays at most 24 grains a second.

URL hooks: `?sound=on` and `?sound=off` set the toggle for one visit (audio still needs one tap), `?bed=off` leaves the beds out.

## Checking it

`web/sound-lab.html` plays every sound, every card, every instrument and every bed, with switches for the bed, reduced motion and pause.

`tools/sound/render.calx` renders through the same engine in headless Chromium and writes 16-bit mono WAVs to `docs/sound/`: each sound alone at 48 kHz, whole cards at their real timings at 32 kHz (`card-*.wav`), the five beds as baked (`bed-*.wav`, 24 kHz, one loop each), and `arc.wav`, the sample story from first card to last. It reads each file back and reports peak, RMS, loudness, DC, the level of the first and last 2 ms, the share of energy in four bands, and how late each hit lands against the time the card asked for. It fails on a clipped sample, DC above 0.001, an edge above -50 dB, a note more than 6 cents off (15 for the count grain, which rings for 10 ms), a hit that is missing or more than 12 ms late, or a bed whose end doesn't meet its start. Every hit reads 6 to 11 ms late: 6 ms is the compressor's look-ahead and the rest is the attack. It needs `calx serve . --port 8789` in the repo root.

- `calx run --release tools/sound/render.calx` renders everything. The arc plays the story in real time first, so it takes about three minutes.
- `-- quick` leaves the arc out, `-- bake` only reports the samples, and `-- live` opens the story with sound on, taps through it and listens at the output, then presses every button of the lab.
- `tools/sound/spectro.calx` draws a WAV as a level strip over a spectrogram, for looking at a sound's shape, its onsets and what the crusher adds.
