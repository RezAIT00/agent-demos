# Code-only recreation of "Whopper Whopper (Extended)": report

## 1. Summary

| | |
|---|---|
| Output | `recreation.mp4`: 1920×1080, 24000/1001 fps, 722 frames, H.264 High, yuv420p, CRF 16, faststart, original AAC stream-copied |
| Mean SSIM (ffmpeg `ssim`, 722 frames) | **All 0.7502**, Y 0.6765, U 0.901, V 0.895 |
| Hard cuts on the same frame index | **26 / 26**; whole-film motion-signal lag 0 frames |
| Audio | bit-identical AAC, identical packet timestamps, decoded PCM sample-identical |
| Closest | type and flat graphics, cards, stripe wipes, end card, timing |
| Furthest | the live-action man (illustrated approximation), then macro food texture and real-fire wispiness |

Passes (mean SSIM All): first complete render **0.7407**, pass 2 **0.7430**, pass 3 **0.7466**, pass 4 **0.7501**, final
**0.7502** (the last round fixed stripe timing and a rewind bug, which barely move a mean). SSIM rose only about 0.01
while the picture improved far more visibly: on photographic shots it is limited by texture that cannot line up pixel for
pixel.

### Method and tools
- I loaded and followed the `reverse-any-video` method (probe, find every cut, read consecutive frames, size type from
  its ink, trace, compare side by side, fix the worst shots), with `hyperframes`, `-core`, `-animation` (Three.js
  adapter), `-cli` and `-keyframes` read for the contract.
- **I rendered with my own deterministic renderer** (headless Edge, ANGLE/D3D11 on the RTX 3090), as the brief allows.
  The motion blur, depth of field and soft shadows come from per-frame sample accumulation.
- **Not run:** `hyperframes reverse start`, cloud render, and the skill's usage beacon (Pro login or outbound
  reporting), and the HeyGen re-shoot of the person (that would be AI video, which the brief forbids). Cut detection and
  frame comparisons were done with my own ffmpeg/Python scripts. Nothing was uploaded or published.
- Network use: `npm install` (three, puppeteer-core), three font files from Google Fonts, and `pip install
  openai-whisper` into a temporary environment. Transcription ran locally on models already on this PC.

## 2. Shot list

Frames are 0-based and inclusive; time = frame × 1001/24000. "Cut" = first frame of the new picture.
The 26 hard cuts: 24 41 55 69 83 96 108 159 162 165 168 171 191 203 217 258 272 287 304 380 411 436 464 478 491 659.
The other boundaries in the table are stripe wipes.

| # | frames | time (s) | content |
|---|---|---|---|
| 01 | 0–23 | 0.000–1.001 | Broiler under the sign, push-in, whip zoom |
| 02 | 24–40 | 1.001–1.710 | Gloved hand with a built Whopper; whip out; stripe road starts |
| 03 | 41–54 | 1.710–2.294 | Card: orange WHOPPER, two burgers on a tray |
| 04 | 55–68 | 2.294–2.878 | Card: brown WHOPPER, three burgers |
| 05 | 69–82 | 2.878–3.462 | Card: red WHOPPER, four burgers |
| 06 | 83–95 | 3.462–4.004 | Card: JUNIOR |
| 07 | 96–107 | 4.004–4.505 | Card: DOUBLE |
| 08 | 108–134 | 4.505–5.631 | Card: TRIPLE; 8-colour wipe 129–134 |
| 09 | 135–158 | 5.631–6.632 | Top-down patty over flame; wipe retracts 136–142 |
| 10 | 159–161 | 6.632–6.757 | Build: toasted bun face |
| 11 | 162–164 | 6.757–6.882 | Build: grilled patty |
| 12 | 165–167 | 6.882–7.007 | Build: two cheese slices |
| 13 | 168–170 | 7.007–7.132 | Build: four pickle chips |
| 14 | 171–190 | 7.132–7.966 | Build: ketchup and mustard strings; three onion rings fall |
| 15 | 191–202 | 7.966–8.467 | Broiler tunnel, burners ignite right to left |
| 16 | 203–216 | 8.467–9.051 | Macro side view of a searing patty, flame engulfs it |
| 17 | 217–239 | 9.051–10.010 | Spatula lifts a patty; horizontal wipe 234–239 |
| 18 | 240–257 | 10.010–10.761 | Chopped lettuce; wipe clears 241–246 |
| 19 | 258–271 | 10.761–11.345 | Mayonnaise spread on a toasted bun |
| 20 | 272–286 | 11.345–11.970 | Crinkle pickles lifted with tongs |
| 21 | 287–303 | 11.970–12.679 | Ketchup squeeze |
| 22 | 304–345 | 12.679–14.431 | VHS "<< REW" through 21→18; vertical stripes rise 337–345 |
| 23 | 346–379 | 14.431–15.849 | Stripe whip 346–353; Impossible Whopper on its wrapper |
| 24 | 380–410 | 15.849–17.142 | Bacon falls onto cheese and patty |
| 25 | 411–435 | 17.142–18.185 | Macro slide over bacon and cheese |
| 26 | 436–463 | 18.185–19.353 | Whopper on the kitchen counter, push-in |
| 27 | 464–477 | 19.353–19.937 | Macro slide over the layers, cream backdrop |
| 28 | 478–490 | 19.937–20.479 | Macro of sesame crown, mayo, lettuce |
| 29 | 491–519 | 20.479–21.688 | Dark macro slide; vertical stripes rise 508–518 |
| 30 | 520–571 | 21.688–23.857 | Stripe whip 519–529; man eating on a porch |
| 31 | 572–658 | 23.857–27.486 | Stripes carry in the end card; tray orbit; HOME OF THE WHOPPER |
| 32 | 659–721 | 27.486–30.113 | "You Rule." fire-ring logo |

### 2.1 What is on screen, shot by shot (measured from the source)

**Burgers, props and surfaces**
- 01: stainless broiler (drum hood with black end caps, thermometer, windowed fire box, side handles, embossed rail),
  white brick-bond tile (137×47.8 px, half offset), bun rack (left), fry baskets and holding unit (right).
- 02: one Whopper (sesame crown, mayo, iceberg, two tomato slices, white onion, crinkle pickles, ketchup, patty,
  heel), a nitrile-gloved hand behind it, dark blue-grey bokeh backdrop (≈`#161d22`→`#55636b`).
- 03–05: gold tray with a printed retro liner on a seamless cream set (`#ebe1cf` top, `#fbf3df` mid, `#e4ded1`
  bottom); 2, 3 then 4 burgers (Whopper; double with cheese; bacon).
- 06–08: single, double and triple burger on a cream sweep (≈`#efe5d5`), long soft shadow to the right.
- 09: patty with 7 grill stripes at 172 px pitch on iron bars, fire below, dark side rails.
- 10–14: warm off-white board (`#bfb29f` left → `#d8ccbd` centre); bun cut face; patty with diagonal marks; two cheese
  slices; four pickle chips; ketchup and mustard strings; three onion rings.
- 15: burner tunnel with horizontal bars, two conveyor chains and a centre rail. 16: patty edge-on on wet steel.
- 17: patty on a slanted grate, flat spatula from the right, second patty top right.
- 18–21: chopped iceberg; toasted bun, mayo and white spatula on mottled steel; pickle chips in brine with steel tongs;
  charred patty edge, mayo, crinkle pickles, ketchup stream.
- 23: Impossible Whopper on printed deli wrapper, dim kitchen bokeh, flames at left, steel counter back right.
- 24–25: patty with melted cheese; candied bacon rashers. 26: counter with deli paper, kitchen and a crew member behind.
- 27–29: layer macros (tomato, onion, pickle, ketchup, patty; crown, sesame, mayo, lettuce).
- 30: man (green shirt with lime pin stripes, white undershirt, gold chain, amber aviators) holding a Whopper in both
  hands; porch with white railing and columns, two people behind, shrubs, walkway.
- 31: gold tray, four labelled burgers, cream sweep. 32: black, fire ring, charred rock disc, embers and bokeh.

**Stripe colours (hex)**

| use | colours, left→right or top→bottom |
|---|---|
| 3-stripe road (36–54) | `#4f2314` brown, `#d82301` red, gold foil (base `#dfab45`) |
| 8-colour wipe (129–142) | `#371a15` `#4f2314` `#b01d15` `#d82301` `#ff8733` `#ffaa00` `#ffc941` `#f5ebde` |
| horizontal wipe (234–246) | `#4f2314`, `#d82301`, `#f5ebde`; rows 0–361, 361–722, 722–1080 |
| vertical wipe to wrapper (337–372) | `#4f2314` `#d82301` `#ff8733`; columns x 1883, 1844, 1807 entering; 0–38, 38–76, 76–120 leaving |
| vertical wipe to porch (508–549) | same plus `#f5ebde`; x 1768–1920 entering; 0–305 leaving |
| end road (565–611) | `#4f2314` `#d82301` `#ff8733` `#ffc941`, final width 132 px each from x 697 |

Wipe tips are the crown-finial shape (traced from a 243 px stripe, redrawn as 13 Béziers).

**Copy, word for word** (px = source pixels; boxes are ink boxes x0,y0–x1,y1)

| copy | frames | box / position | colour | face in the original → recreation |
|---|---|---|---|---|
| FLAME GRILLING SINCE 1954 (cut-steel sign) | 0–23 | 229,40–1700,160 | near black `#1f1b18` | custom slab → traced |
| FLAME GRILLING SINCE 1954 (embossed rail) | 0–23 | 519,965–1391,1024 | `#b4ab9d` with shadow | custom → traced |
| 750 °F 800 (thermometer dial) | 0–23 | dial centre 958,266, r 58 | `#52534a` | dial print → Figtree 800 16 px |
| WHOPPER | 41–54 | rest 342,162–1543,343 | `#fe8730` | BK headline (heavy soft serif) → traced |
| WHOPPER | 55–68 | rest 69,126–1779,383 | `#4f2314` | traced |
| WHOPPER (edge to edge, wider tracking) | 69–82 | rest −2,75–1918,425 | `#d62400` | traced separately |
| JUNIOR | 83–95 | f92: 470,156–1453,371 | `#ffaa00` | traced |
| DOUBLE | 96–107 | f103: 381,75–1542,318 | `#ff8733` | traced |
| TRIPLE ×3 rows, outline only, ≈4 px | 108–134 | f115 glyphs x 82–1836, cap 356–729, row pitch 381 | `#d82301` | T,E traced from the outline; R,I,P,L from other headlines |
| << REW | 304–348 | 1455,108–1777,181 | `#f2f0e8`, dark offset shadow | VCR bitmap face → traced |
| IMPOSSIBLE™ / WHOPP⚑R / flame-grilled to perfection / DT + ingredient icons | 346–379 | at f376: baselines (1142,947)→(1494,740), (1146,1020)→(1576,797), script (1262,1018)→(1776,704) | `#2b221b` on `#bfb0a9` paper, teal ≈`#57716a` | **Figtree 800** and **Caveat 500**; teal letterforms, icons and flag colours traced |
| Impossible™ patty is made from plants and is cooked on the same broiler as beef patties. Impossible™ is a trademark of Impossible Foods, Inc. Used under license. | 583–658 | x 213–1707.5, baseline 999 | `#1f1310` | BK text sans → **Figtree 500**, 21 px, width-fitted |
| TM & © 2022 Burger King Company LLC. | 583–658 | x 802–1118.5, baseline 1019.5 | `#1f1310` | Figtree 500, 21 px |
| HOME / OF THE / WHOPPER | 608/611/613/622–658 | f640: 258,160–525,232; 254,250–581,322; 594,151–1695,317 | `#4f2317` | traced |
| Whopper® · Double Whopper® with cheese · Whopper® Jr. · Bacon & Cheese Whopper® | 616–658 | f640: 465,470–603,493 · 774,433–1010,483 · 1131,485–1317,508 · 1386,450–1589,502 | `#4f2317` | traced |
| You Rule.™ with BURGER KING bun mark | 663–721 | f701: 664,307–1310,773; TM at 1279,636 | gold foil | logo and lettering traced; "TM" Figtree 800 |

**Animation and transitions** (every measured value is keyed per frame in `project/src`; easing is therefore the
original's own curve, not a named ease)
- 0–19 push-in ×1.000→1.048 with 0.12° roll; 20–23 whip zoom ×1.06, 1.18, 1.37, 1.67 with radial blur. Window fire
  builds 3→16; the hood-top flame appears at 5 and peaks at 13.
- 24–32 crown and upper layers drop in from the upper right (10.4° → 0°, ≈450 px), decelerating; base settles 24–28.
  37–40 whip zoom with a cream wash.
- 36–44 stripe road rises (tip y 1042, 944, 833, 720, 599, 421, 269, 52, off); its tail leaves 47–54.
- Cards: steady drift of about 0.2 % per frame (tracked per frame). Title in 41–44 with smear and a 2-frame overshoot;
  colour change orange→brown 54–57 (`#e5772f`, `#a75524`, `#6b3219`) while widening; brown→red 68–71; exit 81–82
  (scale-up and zoom blur). JUNIOR rises and scales in 83–86, grows to 94, squashes out 95. DOUBLE un-squashes 96–97,
  drifts up to 106, squashes 107. TRIPLE rows start 108, 109, 110 (alpha .28, .5, .78, 1; y-scale .62, .92, 1); text
  pushes in ×0.88→1.11 and the burger faster, ×0.88→1.16 (parallax).
- 129–134 8-colour wipe rises (tip y 1012, 906, 720, 453, 182, off); 136–142 retracts column by column, centre first.
- 135–158 zoom ×0.97→1.05; flame tongue sweeps down 138–149, broad flame sheet crosses to the left 147–158.
- 159–170 hard swaps every 3 frames. 171–189 onion rings fall from ×1.7–4.2 to rest with per-frame positions.
- 191–197 ignition front travels right→left (x 1760, 1250, 700, 420, 170, off). 203–216 slide with flame-up 207–215.
- 222–224 spatula slides in. 234–239 horizontal wipe in (≈340 px/frame), full at 240, tail leaves 241–246.
- 247–252 lettuce settles (×0.85→1.0, −1.7° roll). 258–266 spatula sweeps left, spread appears behind it.
- 272–286 tub pushes in, tongs lift two chips, camera tilts away. 287–303 the stream snakes left (8 keyed spines).
- 304–345 rewind: each frame replays an earlier frame (303→247, about −1.4 frames per frame, matched by correlation),
  with 2–5 grey tracking bars per frame at measured rows, chroma tearing and line jitter.
- 337–342 stripes rise (tops 1005, 800, 532, 264, 62, 0); 346–353 motion-blurred whip; 354–372 they leave upward
  (bottoms 1062, 987, 897, 799, 699, 598, 499, 403, 312, 227, 151, 86, 0). 508–549 the porch wipe uses the same curve.
- 351–379 push-in ×0.82→1.02, −3.6°→0.7° roll. 380–410 rashers fall (motion-blurred) and land by 396; camera rolls to
  7.5° by 410. 411–435 slide of 158 px. 436–463 push-in ×0.69→1.16. 464–519 three macro slides (48, 75, 280 px).
- 527–571 porch push-in; head, hands, shirt and background each follow their own tracked offsets (head drops 128 px).
- 565–570 end-road tips appear flattened and stand up; 572–578 whip tilt with cream rising; 576–582 tray enters from
  below; 582–640 camera orbits from straight down (89°) to eye level (1°) while closing from 3359 to 1776 units; 640–658
  push-in +2 %. Legal fades 583–586 (.12, .32, .66, 1). HOME 608→626, OF 611→622, THE 613→624, WHOPPER squashes in
  622→625; burger labels rise in 616–619→628–636. 598–611 stripes retract.
- 659 cut to black; 662 defocused fly-in; 663–665 logo scales 2.2→1.45→1.075 with zoom blur; 666 red fireball; white-hot
  670–678; ring radius 40→594 px over 665–721 (measured per frame); rock revealed 674–701; ring breaks up after 700;
  gold sheen passes 680–692 and 712–721.

## 3. Audio anchor map

Tempo is about 104–105 BPM (beat ≈0.575 s). AAC onsets are from spectral flux, measured separately on both files.

| frame | time (s) | picture event | sung at that point | audio onset, original (s) | audio onset, recreation (s) | onset minus picture (ms) |
|---:|---:|---|---|---:|---:|---:|
| 0 | 0.000 | broiler, fire builds | (instrumental intro) | – | – | – |
| 24 | 1.001 | cut: hero burger | "Whopper" 1 | 0.906 | 0.906 | -95 |
| 36 | 1.501 | stripe road starts to rise |  | 1.486 | 1.486 | -15 |
| 41 | 1.710 | cut: orange WHOPPER card | "Whopper" 2 | 1.759 | 1.759 | +49 |
| 55 | 2.294 | cut: brown WHOPPER, three burgers | "Whopper" 3 | 2.328 | 2.328 | +34 |
| 69 | 2.878 | cut: red WHOPPER, four burgers | "Whopper" 4 | 2.902 | 2.902 | +25 |
| 83 | 3.462 | cut: JUNIOR | "Junior" | 3.471 | 3.471 | +10 |
| 96 | 4.004 | cut: DOUBLE | "Double" | 4.046 | 4.046 | +42 |
| 108 | 4.504 | cut: TRIPLE rows slam in | "Triple" | 4.499 | 4.499 | -6 |
| 129 | 5.380 | 8-colour crown wipe starts | "Whopper" | 5.486 | 5.486 | +105 |
| 135 | 5.631 | wipe covers, grill behind |  | 5.486 | 5.486 | -145 |
| 159 | 6.632 | cut: bun face | "...with" | 6.629 | 6.629 | -2 |
| 162 | 6.757 | cut: patty |  | 6.786 | 6.786 | +29 |
| 165 | 6.882 | cut: cheese | "perfect" | 6.902 | 6.902 | +20 |
| 168 | 7.007 | cut: pickles |  | 6.902 | 6.902 | -105 |
| 171 | 7.132 | cut: sauces + onion rings fall | "toppers" | 7.146 | 7.146 | +14 |
| 191 | 7.966 | cut: burners ignite | "I" | 7.941 | 7.941 | -25 |
| 203 | 8.467 | cut: patty side macro | "rule this" | 8.493 | 8.493 | +26 |
| 217 | 9.051 | cut: spatula | "day" | 8.916 | 8.916 | -134 |
| 234 | 9.760 | horizontal crown wipe enters |  | 9.764 | 9.764 | +4 |
| 247 | 10.302 | lettuce | "Lettuce" | 10.339 | 10.339 | +37 |
| 258 | 10.761 | cut: mayo | "mayo" | 10.768 | 10.768 | +8 |
| 272 | 11.345 | cut: pickles | "pickle" | 11.337 | 11.337 | -8 |
| 287 | 11.970 | cut: ketchup | "ketchup" | 12.034 | 12.034 | +63 |
| 304 | 12.679 | VHS rewind starts | "it's okay" | 12.620 | 12.620 | -59 |
| 338 | 14.097 | vertical stripes rise | "if I" | 14.089 | 14.089 | -9 |
| 347 | 14.473 | stripe whip to wrapper | "don't want that" | 14.333 | 14.333 | -140 |
| 380 | 15.849 | cut: bacon falls | "or Bacon" | 15.911 | 15.911 | +62 |
| 411 | 17.142 | cut: bacon macro | "any" | 17.194 | 17.194 | +52 |
| 436 | 18.185 | cut: counter push-in | "my way" | 18.199 | 18.199 | +14 |
| 464 | 19.353 | cut: layer macro | "You" | 19.354 | 19.354 | +1 |
| 478 | 19.937 | cut: crown macro | "rule" | 19.911 | 19.911 | -25 |
| 491 | 20.479 | cut: dark layer macro | "you're seizing" | 20.486 | 20.486 | +7 |
| 511 | 21.313 | vertical stripes rise |  | 21.339 | 21.339 | +26 |
| 521 | 21.730 | stripe whip to porch | "the day" | 21.629 | 21.629 | -101 |
| 565 | 23.565 | end stripes appear |  | 23.464 | 23.464 | -101 |
| 576 | 24.024 | end tray enters | "At BK" | 23.911 | 23.911 | -113 |
| 608 | 25.359 | HOME lands |  | 25.484 | 25.484 | +125 |
| 622 | 25.943 | WHOPPER lands | "have it your way" | 25.913 | 25.913 | -29 |
| 659 | 27.486 | cut to black: logo ident | "way" | 27.481 | 27.481 | -5 |
| 663 | 27.653 | logo flash-in | "You" | 27.626 | 27.626 | -27 |
| 666 | 27.778 | fireball | "rule!" | 27.777 | 27.777 | -1 |

### Sung jingle with word timings
Machine transcript (Whisper large-v3-turbo, word timestamps, run locally; `audio/transcript_large.json`). I cannot
listen to audio. Entries marked † are corrections from my knowledge of the jingle and are **not verified by ear**.

| s | word(s) | s | word(s) |
|---|---|---|---|
| 0.84–1.62 | Whopper | 13.32–13.96 | if I |
| 1.78–2.22 | Whopper | 13.96–14.74 | don't want that |
| 2.34–2.80 | Whopper | 14.74–15.34 | Impossible |
| 2.96–3.34 | Whopper | 15.34–15.96 | or |
| 3.40–3.82 | Junior | 15.96–16.86 | Bacon Whopper |
| 3.82–4.40 | Double | 16.98–17.60 | any Whopper |
| 4.40–4.92 | Triple | 17.60–18.36 | my way |
| 4.92–5.31 | Whopper | 19.42–19.74 | You |
| 5.72–6.24 | Flame-grilled † (heard "Flamed real") | 19.74–20.64 | rule |
| 6.24–7.90 | taste with perfect toppers | 20.64–22.86 | you're seizing the day † (heard "your season today") |
| 8.10–9.30 | I rule this day | 24.34–25.12 | At BK † (heard "FBK") |
| 10.06–10.84 | Lettuce | 26.10–27.46 | have it your way |
| 10.96–12.46 | mayo, pickle, ketchup | 27.94–28.88 | You rule! |
| 12.58–13.32 | it's okay | | |

(Whisper also printed "Thank you" at 30.0 s, over the trailing near-silence; I treat that as a hallucination.)

Anchors that drove the timing: the card cuts 41/55/69/83/96/108 sit 6–49 ms from audio onsets at the words (Whopper ×3,
Junior, Double, Triple); the four ingredient pictures (247, 258, 272, 287) arrive with the sung Lettuce / mayo / pickle /
ketchup, 8–63 ms from an audio onset; the 3-frame build cuts fall under "with perfect toppers"; 659/663/666 sit within
27 ms of the final hits.

## 4. Per-shot notes and SSIM

SSIM is ffmpeg's `ssim` (All = Y, U, V weighted). Full per-frame log: `render/ssim_final.log`.

| # | SSIM All (Y) | worst | what matches | what is approximated |
|---|---|---|---|---|
| 01 | .736 (.622) | .690 @18 | layout to a few px, sign and rail lettering, push and whip | fire in the window is smoother and placed less exactly; smudges, reflections, perforated screen absent |
| 02 | .716 (.633) | .681 @29 | silhouette and layer order, crown drop, whip | lettuce reads like leaf lettuce, tomato and onion are too solid, glove is opaque, patty gloss weaker |
| 03 | .851 (.818) | .828 @42 | title, tray camera (≈4 px fit), road stripes | burgers glossier and more uniform; tray liner art simplified |
| 04 | .829 (.794) | .799 @68 | as 03, title smear and recolour | as 03 |
| 05 | .764 (.718) | .731 @69 | title edge to edge, zoom-blur exit | burger sizes and overlap differ; bacon burger less distinct |
| 06 | .938 (.926) | .928 @95 | title, framing, shadow | burger bun more orange, fewer ragged edges |
| 07 | .880 (.854) | .858 @107 | title and timing | patty texture grainier, onion flatter |
| 08 | .684 (.626) | .609 @129 | outline rows, parallax, 8-colour wipe | triple burger is wider and its layers less irregular |
| 09 | .627 (.504) | .494 @158 | patty outline, stripe pitch, zoom, flame timing | meat is more orange and granular, less wet glint; fire sheets less wispy |
| 10 | .798 (.741) | .797 @159 | size, toast patches, pale rim | crumb pores are speckle, edge less ragged |
| 11 | .744 (.643) | .744 @164 | outline, diagonal marks | less fat glisten |
| 12 | .894 (.859) | .893 @167 | slice outlines | less melt wrinkle and shine |
| 13 | .825 (.768) | .824 @170 | chip outlines and ridge angles | chips less translucent |
| 14 | .793 (.743) | .778 @172 | string paths, ring fall frame by frame | mustard brighter, sauces smoother, rings more uniform |
| 15 | .753 (.683) | .721 @201 | ignition travel, geometry | flame is clumpier; bars lack soot and the blue spill |
| 16 | .792 (.707) | .764 @208 | silhouette, depth of field, flame-up timing | fire shapes differ; less sizzling fat |
| 17 | .577 (.426) | .487 @227 | composition, grate angle, spatula entry | **weakest**: crumb and gloss of the patty, grate speculars and flames do not align |
| 18 | .703 (.576) | .594 @247 | scale, colour, settle move, wipe | pieces more uniform and flatter than real iceberg |
| 19 | .755 (.655) | .619 @258 | blade path, spread outline, bun | mayo less glossy, crumb simplified, blur at 258 weaker |
| 20 | .746 (.663) | .728 @278 | tub and tong choreography | chips are opaque and sparkly; no real brine or translucency |
| 21 | .699 (.617) | .681 @287 | ketchup path through all 17 frames, framing | stream more plastic, meat bars more regular |
| 22 | .629 (.526) | .528 @345 | frame mapping, bar positions, overlay, stripes | inherits shots 18–21; tape noise is statistical |
| 23 | .771 (.700) | .583 @346 | whip, push and roll, type layout, wrapper colours | burger simpler; wrapper folds and the print outside the traced area simplified; fire bokeh weak |
| 24 | .715 (.628) | .631 @405 | fall timing, main rasher outline | bacon more crinkled and less glassy; cheese less fluid |
| 25 | .673 (.580) | .671 @431 | rasher and cheese layout, slide | as 24; patty reads like charcoal |
| 26 | .724 (.637) | .687 @463 | burger silhouette, push-in | **kitchen background is a simple 2D set**, crew member barely suggested |
| 27 | .701 (.603) | .699 @476 | layer boundaries | onion and tomato less translucent, ketchup rope-like |
| 28 | .789 (.715) | .785 @490 | crown shape, individually placed sesame | lettuce is flat and not curled like the original; mayo lumpy |
| 29 | .705 (.605) | .700 @499 | layer boundaries, slide | as 27 |
| 30 | .767 (.693) | .717 @559 | pose, framing, wardrobe colours, glasses, tracked motion, wipes | **illustration, not a person** (see section 6) |
| 31 | .823 (.787) | .792 @625 | type, legal, labels, orbit, stripe timing | tray liner art, burger texture |
| 32 | .828 (.786) | .758 @695 | logo, ring radius per frame, flash and fireball timing | flames are puffs, not rolling vortices; foil less metallic |

The highest per-frame SSIM (0.998, frame 524) is a full-screen stripe whip, i.e. pure vector graphics.

## 5. How the photographic elements were built

**Renderer** (`core/engine.js`, `core/material.js`). Each frame is the average of 24–48 jittered renders into a float
buffer: sub-pixel jitter (anti-aliasing), lens-disc jitter (depth of field), a new shadow map each sample for a disc
key light (soft shadows) and for one direction of the sky hemisphere (ambient occlusion), and per-sample object motion
(motion blur). Lighting is custom GLSL: GGX key plus clear-coat, wrap and translucency terms, an analytic soft-box
environment (no HDRI), point lights for firelight. Then HDR bloom, a highlight shoulder, vignette, seeded grain and a
per-shot tone curve.

| element | construction |
|---|---|
| bun | lathed profile with noise displacement; golden-to-toasted gradient by height, pale rim, cellular pores, gloss coat. Cut faces: positioned toast fields plus two scales of cellular crumb |
| sesame | instanced flattened teardrops, area-weighted spaced scatter on the dome; in macro 28 placed one by one by casting a ray through the measured pixel |
| patty | irregular lathed slab or inflated traced outline with multi-octave lumps; browned and dark layers, fat flecks, char, grill stripes, wet clear-coat patches and glint cells; a separate macro cut-face shader with burnt bars |
| cheese | a draping square sheet over the patty, or inflated traced outlines; two-tone melt noise and soft gloss |
| tomato, onion, pickle | slab discs with radial flesh, seed-pocket and wet-bead shaders; swept rings and a translucent slice shader with fibre; crinkle-cut discs with rind, seeds and ridges |
| lettuce | ruffled parametric leaves or inflated outlines with ribs, veins and back-light; chopped pieces are curled, jag-edged ribbed sheets |
| ketchup, mustard, mayo | tubes swept along traced paths with surface noise; the squeeze rebuilds its tube from a keyed spine each frame |
| mayo spread | 2D GLSL height field: signed-distance bun, spread and blade outlines, ridge ahead of the blade, normals and shadow march from the height |
| bacon | thick wavy sheets spanned between two traced edge curves; fat seams, crisp edges, blistered sugar glaze |
| fire, smoke, sparks | domain-warped FBM fields and ribbon "tongues" on keyed spines with a heat colour ramp, depth-tested against the 3D scene; seeded closed-form sparks |
| logo fire | full-screen shader: 30 drifting flame puffs on a measured radius, ridged detail, outward licks, cellular rock disc, ember layer; gold-foil shader on the traced logo |
| broiler set | extruded rounded boxes, a cylinder hood, procedural tile and brushed steel with vertical tone ramps drawn on a canvas, wire baskets, a canvas-painted dial |
| trays | swept rim profile, satin gold metal, liner artwork painted with canvas 2D; cameras solved by least squares from the tray outline (cards ≈4.5 px RMS) and a 7-key bundle fit for the orbit (≈8 px RMS) |
| VHS | shot re-rendered at the replayed frame, then a shader for bars, chroma split, jitter and noise |
| kitchen, porch | layered canvas 2D shapes with gradients and blur |

**Camera motion** is a per-frame 2D zoom, pan and roll estimated from the original and applied as a lens window.
Parallax is approximated with separate layers where it mattered (TRIPLE, hero crown, porch).

**Colour match (disclosure).** 23 shot ranges have a global tone curve of 27 numbers (9 knots per RGB channel) fitted so
that my render's colour distribution matches the original's (`analysis/fit_grade.py`). It is a grade: it has no spatial
information and carries no picture. Set `project/src/data/grade.json` to `[]` to see the footage without it.

## 6. The person (approximation)

The man in 520–578 is **a stylised illustrated rebuild, not a likeness**. Outlines were hand-traced as point lists from
the pose; skin, hair (about 2,600 drawn curls), beard, teeth, glasses, chain, shirt stripes and hands are canvas
vectors with painted gradients. Head, hands, shirt and background move on offsets template-tracked from the original.
Framing, pose, wardrobe colours and the broad motion match. Facial features, skin, hand anatomy (the fingers look
smooth and tubular), cloth folds, chewing and the two background people are plainly simplified.

## 7. Font substitutions

| original | recreation |
|---|---|
| Burger King headline face (all large titles, end-card labels, logo) | **no substitute**: glyph outlines traced to Bézier paths (`src/text/traced.json`). The headline R, I, P and L inside TRIPLE are reused from other traced words |
| Sign and rail lettering, VCR "<< REW" | traced |
| Legal sans | **Figtree 500** (Google Fonts, OFL) |
| Wrapper "IMPOSSIBLE", "WHOPPER", "™"; logo "TM"; dial numerals | **Figtree 800** |
| Wrapper script line | **Caveat 500** (Google Fonts, OFL) |
| comparison.mp4 and sheet labels (not part of the recreation) | Consolas |

## 8. Sync checks and results (`tools/sync.py`, `tools/cuts.py`, `tools/check_comparison.py`)

| check | result |
|---|---|
| AAC stream MD5, original / recreation / comparison | `1b67f5a9189a33272bd414132bb3ac40` in all three |
| Audio packets | 1299 in all three; every timestamp and size identical; first PTS 0.000000 |
| Stream starts | video 0.000, audio 0.000 in all three |
| Durations | video **30.113417 s**, audio **30.162721 s**, audio − video **+49.304 ms** in all three; container 30.162721 s |
| Decoded PCM | 1,330,176 samples per channel, sample-identical |
| Cross-correlation, ±0.35 s windows at 42 anchors, search ±60 ms | lag **0 samples** at every anchor (no drift) |
| Hard cuts | 26/26 peak on the same frame index |
| Whole-film motion-signal lag | 0 frames |
| Motion-signal lag at 13 transition hits | 0 frames at 11. 511 and 565 report −1 because other motion in those windows differs; direct measurement of stripe edges on 507–516 and 564–571 agrees with the original within 2 px, except where the colour test confuses the stripe with a similar background (511 brown, 514 cream) |
| Onset vs picture | 41 of 42 anchors have an onset within 150 ms; median 27 ms (cuts only: 25 ms); identical in both files |
| comparison.mp4 | on all 722 frames, left pane = original frame N and right pane = recreation frame N (0 out of step) |
| Visual step-through | frames N−2…N+1 at every shot boundary (`render/cuts_check.png`) and N−1, N of comparison.mp4 (`render/comparison_cuts.png`) |

The step-through caught two real errors, both fixed: the rewind replayed a later wipe graphic (343–348), and the whip
at frame 527 was about 400 px too wide.

## 9. Known gaps

1. The man and the porch are illustration (section 6). The biggest departure from the original.
2. Food reads as high-quality CG rather than photography in the macros: weaker translucency (pickles, onion, tomato),
   less irregular crumb on patties, less liquid gloss on cheese, bacon and sauces, no real brine, steam or sizzling fat.
3. Lettuce is the least convincing ingredient, mainly in 02, 18 and 28.
4. Fire lacks the thin wispy sheets and vortices of real flame (15, 16, 17, logo ring).
5. The kitchen behind the counter shot, the wrapper's folds and bokeh, and the tray liner artwork are simplified.
6. Camera motion is 2D (zoom, pan, roll), so true parallax in the macro slides is missing.
7. SSIM on texture-heavy shots stays at 0.58–0.80.
8. The corrected lyric words are not verified by ear.
9. Re-rendering is not bit-exact on every frame: in the isolation run (below) 14 of 722 frames differ from the delivered ones by at most 2/255 on a few pixels each (GPU rounding).

## 10. Code-only statement and how it was checked

**No frame or clip of the original, no AI-generated image or video, and no downloaded texture, model, HDRI or stock
photo is in the recreation's picture.**

What does come from the original:
- the **audio**, stream-copied by `tools/mux.py` (the renderer never touches the file);
- **28 vector outlines** traced from frames (lettering, logo, wrapper print), stored only as `M/L/C/Z` path commands;
- **measurements**: hex colours, hand-traced point lists for silhouettes, camera drift, title and word boxes, the tray
  camera fits, rewind bar rows, porch tracking offsets, and the tone curves described in section 5.

Downloaded files used at render time: the three.js library (code) and three Google Fonts files (allowed by the brief).

Checks:
1. **The renderer cannot reach the footage.** `render.mjs` serves only `project/`; the headless browser aborts every
   other request. Blocked external requests across all render chunks: 0.
2. **`tools/audit.py`: 0 problems.** No image, video, audio or model file in `project/` (the only binaries are the 3
   fonts; `node_modules` is excluded from the scan); no data URIs or long base64 runs; no remote URLs; no texture,
   model or image loaders, `<img>` or `<video>`; no `Math.random`, `Date.now` or `performance.now`; page code never
   references `source/` or `analysis/`; every data JSON holds numbers only; every traced shape holds path commands only.
3. **Isolation re-render.** I copied only `project/` to a temporary folder, with no `source/` or `analysis/` beside it,
   and re-rendered all 722 frames: **708 are byte-identical** to the delivered frames; the other 14 differ by at most 2/255 on no more than about 4 pixels each. Blocked external requests: 0. The delivered frames are one full render plus re-renders of the ranges changed afterwards, and this run reproduces them from the final code (`render/isolation.json`).

The 722 extracted reference frames used for measuring are in `analysis/frames/` (about 0.9 GB, outside `project/`; safe
to delete).

## 11. Files

| | |
|---|---|
| `recreation.mp4`, `comparison.mp4`, `comparison-sheet.png` (87 pairs), `REPORT.md` | deliverables |
| `project/` (+ `README.md`, `REVERSE.md`) | editable source, render and mux commands |
| `audio/original.m4a` (stream copy), `audio/original.wav`, transcripts, onsets | audio analysis |
| `analysis/` | measuring and tracing scripts, reference frames |
| `render/` | final PNG frames, SSIM logs per pass, sync, cut and isolation results, step-through sheets |

**Total build time: 2 h 20 min (wall clock, 00:55 to 03:15, 2026-12-01), including all research, rendering and checks, on a PC whose GPU was shared with other agents**
