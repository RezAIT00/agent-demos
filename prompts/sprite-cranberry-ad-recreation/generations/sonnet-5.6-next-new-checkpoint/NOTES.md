# Sprite Cranberry holiday ad, rebuilt in code: notes

## What was built

- `index.html`: one self-contained page, 30.0 s at 1920x1080 (letterboxed to the window) with sound. Play button, scrubber, loop, `H` for the shot/time readout, space to play/pause, arrow keys to step a frame. `window.renderAt(t)` and `window.DURATION` drive offline capture. Only runtime dependency: three.js 0.170.0 from jsDelivr (so it needs a connection). First load takes about 25 s while the puppets are sculpted.
- Everything is made by code: signed-distance sculpted puppets with morphing faces, canvas-painted knits, brick, wood, labels and TV picture, wool fuzz, flame/smoke/snow effects, and a custom post chain (depth of field, sub-frame motion blur, bloom, tone map, grade, grain). Character acting steps on twos; camera and effects run at 24 fps.
- Sound: synthesised in WebAudio and rendered offline. An original holiday swing waltz plus effects (fire, camera, drone, cat, dog, wind, can, pour, crowd). No samples, no sung or spoken words, and not the melody of the song the ad parodies. The hero's spoken line is stood in for by a "talking" muted trombone.
- `render.mjs`: writes `sprite_cranberry_recreation.mp4` (720 frames, 24 fps, H.264 + AAC, 24 motion-blur sub-frames) and `compare_side_by_side.mp4`. Run `npm install`, then `node render.mjs`. The reference video is only read by ffmpeg for the side by side.
- Source is in `src/` (concatenated in filename order into `index.html` by `node build.mjs`).

## Deliberate differences from the original

1. The original lead is a clay likeness of a real basketball player, with initials on the vest. The hero here is an original character (twisted hair, moustache) with a cranberry-sprig patch.
2. The end card's "©2017 The Coca-Cola Company. All Rights Reserved." is replaced by "Fan recreation made in code. Not affiliated with the brand owner."

## Final shot timing (24 fps)

| # | Frames | Time (s) | Shot |
|---|---|---|---|
| 1 | 0-45 | 0.00-1.88 | fire, pull-back (continuous with 2) |
| 2 | 45-98 | 1.88-4.08 | siblings pose; aunt sweeps past the lens |
| 3 | 98-136 | 4.08-5.67 | aunt takes the photo |
| 4 | 136-172 | 5.67-7.17 | platter carried through the crowd |
| 5 | 172-236 | 7.17-9.83 | buffet mishap, charred turkey, smoke |
| 6 | 236-288 | 9.83-12.00 | drone lifts out of its box |
| 7 | 288-344 | 12.00-14.33 | grandma, cat, drone |
| 8 | 344-372 | 14.33-15.50 | flying cat, tree tips |
| 9 | 372-408 | 15.50-17.00 | bulldog wakes and snarls |
| 10 | 408-441 | 17.00-18.38 | hero drinks in the doorway |
| 11 | 441-468 | 18.38-19.50 | wide doorway, tree and cat in the wind |
| 12 | 468-480 | 19.50-20.00 | tree springs upright |
| 13 | 480-492 | 20.00-20.50 | ribbon of cold air, cans appear |
| 14 | 492-542 | 20.50-22.58 | hero's can trick |
| 15 | 542-590 | 22.58-24.58 | buffet turns festive |
| 16 | 590-626 | 24.58-26.08 | pouring into holly glasses |
| 17 | 626-652 | 26.08-27.17 | lounging on the mantel |
| 18 | 652-720 | 27.17-30.00 | family pull-back, logo, drone fly-by |

## Checks

- Three full passes over all 18 shots, comparing frames at the reference's 2 fps timestamps side by side, with fixes after each, then a final look at the rendered side by side.
- Both MP4s are exactly 30.0 s (720 frames) and decode without errors.
- Live drawing takes 2-15 ms per frame per shot on an RTX 5090, so playback holds the film's 24 fps. Not measured on weaker hardware.
- Determinism: everything is seeded and driven by the frame time, and a frame looks the same whether played or scrubbed to. Reruns are not bit-identical: a few shots differ by at most 8 of 255 levels on a handful of pixels (GPU rounding), and the audio by about one 16-bit step (the browser sums audio nodes in a varying order).

## Known gaps (largest first)

1. Faces and skin are smoother, glossier, oranger and more toy-like than the original's textured clay, and expressions are less subtle.
2. Shots 17-18: the reclining body is built from simple parts, so the torso and vest sit less naturally; the TV game is a flat drawing and the family are simpler.
3. Shot 16: glass, ice, liquid and hands are much simpler, with no real refraction.
4. Shots 10-11: the doorway and room are flatter and cleaner, with less depth, haze and snow.
5. Shots 12-14: room, mantel and framed TV have less depth and detail.
6. Shot 4: the crowd lacks the original's smear and haze.
7. Shots 5 and 15: food and chafing dishes are plainer; the turkey is smoother.
8. Shots 1, 2 and 6: flames are flat animated shapes rather than sculpted-looking fire; brick is less weathered and the glow around the stockings is weaker.

## Pre-build spec (written from the reference before building)

Screen positions are in 1280x720 reference pixels. Lens is the 35 mm full-frame equivalent used as a target.

### Exact cuts (checked frame by frame at 24 fps)

| Cut | Frame | Time (s) | Note |
|---|---|---|---|
| open | 0 | 0.000 | shots 1 and 2 are ONE continuous pull-back, no cut at 1.88 |
| 2→3 | 98 | 4.083 | |
| 3→4 | 136 | 5.667 | |
| 4→5 | 172 | 7.167 | |
| 5→6 | 236 | 9.833 | |
| 6→7 | 288 | 12.000 | |
| 7→8 | 344 | 14.333 | |
| 8→9 | 372 | 15.500 | |
| 9→10 | 408 | 17.000 | brief said 16.92; the frame says 17.00 |
| 10→11 | 437-448 | 18.2-18.65 | continuous fast pull-back, not a cut |
| 11→12 | 468 | 19.500 | |
| 12→13→14 | 468-541 | 19.5-22.58 | one continuous move |
| 14→15 | 542 | 22.583 | |
| 15→16 | 590 | 24.583 | brief said 24.42 |
| 16→17 | 626 | 26.083 | brief said 25.92 |
| 17→18 | 652 | 27.167 | continuous pull-back; logo on at 27.58 |

### Per-shot spec

| # | Camera / lens | Focus | Layout in frame |
|---|---|---|---|
| 1 | ~40 mm, level, close on firebox; trucks right, cranes up, pulls back from 0.5 s | fire, then the boy's face at ~1.4 s | f0: brick firebox fills frame, jambs x<310 and x>930, logs centred (640,390), iron grate bar y 480, front brick row y 580-700. 0.6-1.0 s dark sweater with Santa enters from right. 1.5 s boy's head (665,250), sister cut off left, teen cut off right |
| 2 | ~45 mm, eye level, medium wide | boy (centre) | sister head (390,210), boy head (680,385), teen head (885,150); mantel shelf y 200; TV badge top centre (710,35); tree x<200; hoop x>1180; presents bottom right; auntie's arm from right at 3.4 s, fills right half by 4.0 s |
| 3 | ~65 mm, eye level | auntie | auntie head (640,150) r150, camera (660,540) rising to (640,470) by 5.0 s; teal uncle head (260,225); bald uncle head (985,250), ball (1050,525); third man leans in behind from 4.7 s; bokeh row y 20-110 |
| 4 | ~35 mm handheld, whip, heavy motion blur | platter holder | platter (700,90), holder face (660,210), foreground heads along bottom third, wreath centre, string lights top; platter exits right 6.4-6.9 s |
| 5 | ~50 mm, eye level, symmetrical | trio | woman head (235,150), beret head (610,130), cardigan head (1015,220); 3 chafers y 500 at x 470/660/850 with blue flames; plates (270,590); beans (540,660); cornbread (950,640); cutlery (1150,520); window curtains; swag with red bows y 75; lights y 0-60. Turkey flips 7.9-8.5, smoke 8.2-9.8 |
| 6 | ~40 mm, low | boy | firebox opening x 110-760, stockings tops y<190, right pilaster x 780-900; boy head (950,250), remote (800,380); torn box (430-900, 480-720); drone starts in box, hover (520,100), banks left 11.4-11.9; side table left, red gift right |
| 7 | ~70 mm, tight | grandma/auntie | grandma head (300,160) big, cat (385,480), girl head (610,370), phone (650,515), auntie head (960,180), fan (1140,500); drone enters top right 12.5 s, hovers (1050,520) by 13.5, jerk back 13.9 |
| 8 | ~40 mm, low angle up | tree | tree centre-left x 220-800, window x<200, TV x 880-1280 y 130-400, mantel candles lower right; cat leaps right→left 14.4-15.1; drone top right; camera rolls/pushes as tree tips 15.2-15.5 |
| 9 | ~85 mm macro, floor level | dog face | dog head (700,500), body to x 1150, floor y>600, presents left x 150-500, tree top right, drool (680,675), candy cane (400,665); ornaments rain 15.8+; magic light 16.0+; eyes open 16.2; snarl 16.3+ |
| 10 | ~40 mm, low angle | hero | hero head (670,170), can chug 17.0-17.4 then held at (370,230); transom top, sidelight right x 960-1160, oval-window door left x<260 |
| 11 | ~24 mm, low wide | hero | hero full body x 430-780, y 30-690; open door x 270-540; dog (940,560); tree diagonal from right (750,270)-(1220,400); chair left x<190, armchair right x>1140; cat tumbles 18.8-19.4 |
| 12-13 | ~35 mm, low angle up | tree | tree centre (670,380), star (665,30), curtains x<500, TV x 1000-1280, mantel candles lower right; tree springs up 19.5-19.95; ribbon + cans 20.0-20.4 |
| 14 | same move, hero enters 20.5 | hero | hero head (440,235), can on finger (830,130); 21.8-22.1 can swings to (165,300); toss 22.2-22.5 |
| 15 | as shot 5 | trio | as shot 5 plus glossy turkey (610,610); room turns bright 23.0-23.4; cans 23.0-23.9; drink 23.9+ |
| 16 | ~90 mm macro | glasses | glasses (590,470) and (850,500), can top (780,90), mantel ledge diagonal, green knit lower left, hoop right; hand lifts left glass to (170,150) at 25.4 |
| 17 | ~50 mm | hero | hero reclines on mantel x 230-1200, head (335,230), can (865,360), grandma (130,420), drone (320,45), TV x 330-1150 y 0-430 |
| 18 | pull-back to ~35 mm wide | fireplace group | tree x<200, grandma (290,230), hero (420,130), logo box x 388-880 y 110-480 (1280 space), legal line (640,642), three heads on red sofa in the foreground; drone whoosh 28.6-29.1 |
