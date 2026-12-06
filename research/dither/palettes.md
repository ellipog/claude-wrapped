# Candidate limited palettes

Six original palettes, 4 to 5 colours each. Not copied from a brand. Colours are listed **dark to light** so they work directly as the ramp in the shader (techniques.md section 4c). Contrast ratios were not measured, and I have only chosen by eye from the hex values, so view them in the shader on a phone before committing.

## How palettes should be used with dither

- Dither between **neighbouring** ramp colours only. Dithering from the darkest to the lightest colour creates harsh noise. Dithering from violet to coral, or teal to lime, gives a lively but controlled texture.
- Use 2 or 3 colours inside any one dithered field. The other colours are flat blocks, text, or accents.
- Choose a ramp whose steps differ in hue as well as lightness (violet to coral to amber, not three greys). Hue change in a dither reads as "colour gradient", brightness-only change reads as "greyscale". That is what separates the playful premium look from 1-bit retro.
- Keep one accent that is never dithered (a flat, loud colour for a number or a button). Playdate's site does the same: pixel art is strictly 2-tone, loud colour sits in flat blocks around it (https://pageproofer.com/inspiration/old-school-vintage/playdate/).
- For lightness, PICO-8 (https://lospec.com/palette-list/pico-8) and the Game Boy bgb palette (#081820, #346856, #88c070, #e0f8d0, from https://lospec.com/palette-list/nintendo-gameboy-bgb) are useful references: both use few well-spaced steps. These palettes are deliberately not reused here.

## 1. Ember

Warm, high-energy, good default.

| Role | Hex |
|---|---|
| Ink | `#16102B` |
| Plum | `#5A2A8C` |
| Coral | `#FF5A4A` |
| Amber | `#FFB52E` |
| Cream | `#FFF3DA` |

- Dither pairs: plum to coral, coral to amber.
- Accent never dithered: cream on ink for text, or amber for a hero number.
- Feels like a sunset. Big violet to coral background with amber numerals is the most obvious hero card.

## 2. Lagoon

Cool but loud, with a sharp lime.

| Role | Hex |
|---|---|
| Deep | `#06292E` |
| Teal | `#0E9AA7` |
| Lime | `#C8FF3E` |
| Mist | `#EAFFF0` |

- Dither pairs: deep to teal for backgrounds, teal to lime for highlight bands.
- Add a single hot pink (`#FF3D86`) as a flat accent only if a card needs a second voice.
- Reads fresh and a bit acid. Lime is strong against deep teal, so keep lime areas small.

## 3. Ultra Pop

Duotone, two big colours.

| Role | Hex |
|---|---|
| Ink | `#0B0B2A` |
| Ultramarine | `#2E35FF` |
| Bubblegum | `#FF9AD2` |
| Milk | `#FFF7FB` |

- Dither pairs: ultramarine to bubblegum is the signature gradient.
- Two-tone dither between exactly two brand colours (ultramarine and bubblegum) is where this is strongest and cleanest.
- Pink and blue have similar perceived brightness at mid values, so the dither pattern will vibrate a little at high contrast. That is a feature for big graphics and a problem for text, so keep text off the dithered zone.

## 4. Tomato and Milk

Minimal, warm, graphic. Closest to a print/poster feel.

| Role | Hex |
|---|---|
| Brick | `#6E1A12` |
| Tomato | `#EE3F2B` |
| Blush | `#FFC9B5` |
| Milk | `#FFF8EE` |

- Dither pairs: tomato to blush, blush to milk for soft gradients; brick only for text and shadows.
- Works well with black text, because of the high contrast between brick/ink and the light end.
- Warm, and easy to keep premium because there are no cold colours to fight.

## 5. Moss and Butter

Calmer, natural, less expected for a pixel style.

| Role | Hex |
|---|---|
| Forest | `#11261B` |
| Moss | `#2F6B3A` |
| Sprout | `#A9D96B` |
| Butter | `#F7EE9E` |
| Paper | `#FFFDF1` |

- Dither pairs: moss to sprout to butter.
- Good for a "quiet year" or reflective cards, and as a contrast set within the same app next to the louder palettes.
- The Game Boy greens are the obvious precedent, avoided here by adding a warm butter end and a very dark forest instead of the DMG's four olive greens.

## 6. Violet Static

Cool night palette with a cyan hit.

| Role | Hex |
|---|---|
| Void | `#0D0221` |
| Indigo | `#3C1F96` |
| Violet | `#7B5CFF` |
| Cyan | `#4DE3D4` |
| Ice | `#F1FFFB` |

- Dither pairs: indigo to violet (background), violet to cyan (energy burst).
- Dark-mode feeling, strong in a dark UI. Cyan on void is the highest-contrast pair here, so use it for text.
- Easy to over-use as "neon synthwave". Keep to two dithered colours at a time, and keep the cyan as a rare accent.

## Suggested use across the story

- Pick one palette per **story chapter** and shift between 2 or 3 palettes over the whole recap so cards feel varied but coherent. Ember for the opening and big numbers, Lagoon or Violet Static for the data-heavy middle, Tomato and Milk or Ultra Pop for the shareable summary card.
- Each card's transition dissolves from the previous card's palette into the next, so the colour change is part of the animation.
- Let the dither handle the in-between tones, and use the flat colours for text. Text colour on a dithered area should be the lightest or darkest ramp entry, which is the one that always has the greatest contrast.
- Check contrast of text on the *whole* dither pattern, not just on one of the two colours. Use the lighter of the two as the worst case for light text and the darker for dark text.
- Test every palette on a phone at full brightness and in a screenshot. Pure-white-ish "Milk/Ice" entries can overshoot on OLED, and dithers can moiré when screenshots are resized. Anything that is going to be shared should be exported as PNG at an integer scale (see notes.md).
