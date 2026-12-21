# The soundtrack: music, sounds and checks

Forty seconds, 6/8 time, 28 bars, seven phrases of four bars. All of it is synthesised in `src/sound/synth.js` (no samples, no speech) and it is the same every time it is made. Each phrase begins within .06 s after the camera goes through an opening; the tempo of every phrase is stretched slightly to make that fit.

| Phrase | Starts | World | Key | Who plays the theme | What is around it |
|---|---|---|---|---|---|
| 1 | 0.00 | Manhattan | D major | music box alone for one bar, then strings with the music box far behind | pizzicato, brushes, plucked bass |
| 2 | 5.66 | reef | G major | harp in octaves, marimba on the strong beats | marimba ripples, round glass-like pads |
| 3 | 11.64 | dunes | E harmonic minor | oud with grace notes | drone on E and B, frame drum, low strings |
| 4 | 17.05 | avenue | A major | electric piano with a soft lead | warm bass, half-time beat |
| 5 | 22.76 | waterfall | E major | two flutes | choir, strings, marimba figures, hand drums, wings |
| 6 | 28.26 | ice | A lydian, then A7 | celesta | choir, sleigh bells |
| 7 | 33.96 | the jacket | D major | music box, at the end alone | strings that thin out to nothing |

## The theme
Eleven scale steps that can be sung in one breath. They are stored as steps of the scale, not as notes, so that every world can dress them in its own key and mode: up a little, down a little, a leap, and home. Bars 1 to 3 ask, bar 4 answers. At the very end the answer closes on the keynote (`HOME`), and the first bar of the music box follows from it, so the loop has no seam.

## The harmony
- Chords follow I, vi, ii7 or IV, then V7 in most phrases, with some major sevenths and suspended fourths.
- The keys are near relatives: D to G (the old keynote becomes the fifth), G to E minor (its relative minor), E minor to A, A to E, E to A, and the A7 at the end of the ice leads back to D.
- How each phrase hands over: the reef ends on B7, the dunes on E7, the avenue on B7 and the ice on A7, each the dominant of the key that follows. Manhattan ends on its own dominant, A7, and steps down to G. The waterfall ends on B7, whose notes all belong to A lydian, so the ice opens without a seam.
- Half tones that rub are only used as passing notes or inside a major seventh. The lydian fourth (D sharp over A) gives the ice its colour and is never held against an E in the bass.

## The zips
One soft click for every tooth, timed from the real movement of each slider (`timing.js` is sampled from the worlds). The sky's slider is already moving at 38.88 s, before the loop begins, and its teeth are heard from there. Just before it, at 38.8 s, a mitten closes round the pull: two soft strokes of wool and one muffled touch of brass. Above about 25 teeth a second the rate bends over gently and never passes 40 a second, so a fast zip becomes a purr and not a rattle. The pitch climbs a five-note scale that fits the key of the world, from one end of the zip to the other. Brass is light and bright, mother-of-pearl is glassy, bone is dry wood, chrome is round and metallic, jade is stony, ice is clear glass, and the coil of the jacket is nylon.

## The worlds
A distant street with far car horns, tuned to the chord; water and bubbles; wind over sand; rain and drops; the falls and birds; wind over the lake and the singing of the ice as it cracks. The sleigh bells of the team belong to the music. They are kept low, filtered, and either unpitched or tuned to the key.

## Loud and quiet
The level of the film is drawn as one line (`SHAPE` in `synth.js`) that ends where it begins, so the loop closes in level as well.
- On top: the sky falling open (0 to 1.2 s) and the dive through the brass teeth (4.5 to 5.8 s).
- The reef opens softly after the plunge: few marimba notes, almost no percussion. It builds with the octopus, and a rising line of strings joins in from the second bar.
- The lake is the quietest place and the widest: wind, a thin choir, and a celesta whose echo crosses from one side to the other. Strings, bells and choir swell as the warm light comes up.
- The jacket is small and close: the music box, the little zip and the wind, a thread of strings under the last two bars.
- Before every crossing the music lets go by 7.5 dB for about half a second. Only the inhale and the ringing of the rooms go on, then the new world lands on its downbeat at full voice.

The level rider in the master may move by one decibel at most. It evens out accidents and leaves the arc alone.

## Air, gaps and width
- Every tooth, sleigh bell, drop, grain of sand and crystal of ice carries a grain of air between about 5 and 12 kHz that is gone within a few thousandths of a second (`spark`). They come in clusters, so there is no hiss between them.
- The wind and water beds come in gusts with real gaps between them, and lie 2 to 4 dB lower than before.
- The brushes in the city are placed like a hand would play them: other beats, lengths and weights in every bar.
- The worlds open sideways. Six early copies of everything but the zip and the bass are added on the left and taken away on the right. In mono they cancel, so nothing is coloured on a phone. The side signal is 4 dB (ice) to 8 dB (avenue) below the middle.

## What was measured
`soundtrack.wav` is what the page makes, written as 32-bit float. `ebur128.txt` and `astats.txt` are the output of ffmpeg, `measurements.txt` and the two pictures come from `analyse.py`.

| | Wanted | Measured |
|---|---|---|
| Length | 1,920,000 samples | 1,920,000 |
| Loudness | -14 LUFS (+-1) | -14.2 |
| Loudness range | 4 to 7 LU | 5.1 |
| True peak | at most -1 dBTP | -1.3 |
| Short-term loudness (3 s) | no jump over 8 dB | -19.4 to -11.9; at most 4.1 within a second |
| Momentary loudness (.4 s) | only designed steps | at most 8.4 within .4 s, at 28.7 s, where the blow of the crossing dies away over the quiet lake |
| Samples at full scale, DC | none | none, 7e-6 |
| Steady tones above 2 kHz longer than .5 s | none | none |
| Sum to mono | safe | -0.91 dB, correlation .62 |
| Step across the loop point | no click | .013, smaller than the steps around it (.38) |
| Limiter | rarely | more than 3 dB for .34 s in all, at most 7.1 dB on the blow at 17.07 s |

## Same sound everywhere?
Checked on 19 December 2026: the soundtrack rendered in a worker of Edge 158 against the one rendered by node 25.2.1, sample by sample.
- Each of the two repeats itself bit for bit.
- Between the two, samples differ by at most 1.2e-7 (one unit in the last place of a 32-bit float near full scale); the difference lies 151 dB below the music. Written as 16 bit, 134 of 3,840,000 samples round to the neighbouring step. The cause is the last digit of the mathematical functions in the two engines. So it is the same sound, but not the same bits.
- In the page it takes about 2 s in a worker; the longest pause of the page meanwhile was 7 ms.
