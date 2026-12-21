# Handoff from reef (worlds 1 to 3), Sunday 20 December, 20:30

I stopped on the owner's order. `src` loads: it holds no half-finished edit of mine, and its last changes from me are the ones finished before preview 4.
The work on your newest list (falls_1.md) is written and looked at, but **it is not in `src`**. It sits in a staging copy, `.work/reef_st/src`. Both `src` and the copy bundle without errors.

## Decide first
The staged **city costs too much live at 20.3 s: 10.0 ms** (was 7.0, limit 8). One run, on a busy machine. Not repaired. My guess, not tested: the new window code in `facade.js` (`streetRefl` in every pane, curtains, blinds). A gate on `uFilm > .5` there would leave the film as it is.
Ocean and desert are within budget and can go in without the city.

## Staged files, not in `src`
| World | Files | What changes |
|---|---|---|
| 1 ocean | `worlds/ocean/water.js`, `worlds/ocean/octopus.js` | water surface without diagonal strokes; calmer caustics on deep sand; softer shadows at 8.0 s; octopus with clustered spots, wrinkles, patchy wet skin, light through thin arm tips |
| 2 desert | `worlds/desert/dunes.js`, `worlds/desert/tooth.js` (new), `worlds/w2_desert.js` | teeth as cut blocks with chamfers, chisel marks, chipped corners and sand; far crest S-shaped, lower, with a round shoulder |
| 3 city | `worlds/city/facade.js`, `worlds/city/street.js`, `worlds/w3_city.js` | panes show rooms and the street instead of flat green; slim, rusty, riveted pillars; dark wet sleepers; roof lids in a shader of their own |

Each world's files belong together. To move **all eight** into `src` (it makes a backup first):
`bash .work/reef_tmp/st.sh pub`
For one world only, copy its files by hand from `.work/reef_st/src` to `src`.

`law/ocean.md`, `law/desert.md` and `law/city.md` **already describe the staged versions**. If you leave a world out, take its old law file from `.work/reef_tmp/bak57_law/`.

## Measured on the staged copy
- **Colour rule:** 67 frames, 0 to 22.6 s, 540 px, 6 sub-frames: none below 3 %. One under the 4 % margin: 22.6 s, third colour 3.9 %.
- **Live cost of each world** (fastest run): ocean 7.2 / 7.0 / 6.2 ms at 6.5 / 7.6 / 8.8 s. Desert 4.4 / 4.1 / 3.3 ms at 12.2 / 12.8 / 14.6 s. City 6.5 / 7.9 / **10.0** / 4.3 ms at 17.5 / 18.4 / 20.3 / 21.8 s. The city seen through the dune: 9.1 ms at 14.6 s; I have no earlier value to compare.
- **Bad pixels:** no negative and no invalid ones in the ocean (0.5, 3, 8, 9.4 s) and the desert (12.8, 15.1, 16.4 s).
- **Desert teeth:** no overlap in 120 film times, smallest gap .10 pitches.

## Not done
- Bad pixels in the city, page start, explore mode, film cost and VRAM with the staged files.
- Compile time after splitting the roof shader (before: `city:facade` 9 to 12 s, page ready in 25.6 to 29.4 s on a busy machine; limit 20 s).
- The check from `src`, the sheets per world, and the note in `REQUESTS.md`.
- 8.0 s at 24 sub-frames. At 12 the straight edges are much weaker, about 3 of 255 levels by eye from a contrast-stretched crop, but not gone.

## Corrections
- **Patches at 8.0 s: my sky-light diagnosis was wrong.** With the sky light off the edges stay; with the sun off they go. The staged fix is in my own `softR` in `water.js`. `src/engine` is unchanged and needs no change for this.
- **Octopus:** until the evening of the 19th a `//` comment of mine had switched off the line that drives its strain, breathing and colour waves. Repaired in `src`; previews rendered before that show it frozen.
- Falls 11 (even fields on the roofs) was already solved in `src`.

## Queue
- **No GPU job of mine is queued or running.**
- Two later turns are cancelled by the file `.work/reef_tmp/STOP`. Delete that file before you use `st.sh run`.

## Pictures
- Before: `.work/shots/reef/cr/b0_<time>.png`
- After, in `.work/reef_st/.work/shots/reef/cr/`: `a3_` (water, 8.0 s), `a2_` (octopus, desert, city), `a1_` (15.8, 16.4, 19.8, 20.9 s). Octopus close-up: `.work/reef_st/.work/shots/reef/a2_cl_00.png`
- `.work/reef_st`, `.work/reef_tmp` and `.work/shots/reef` are my scratch. Delete them only after you have taken what you want.

## Still looks like CG to me
The water behind the reef still has a slight look of cloud. The green train front at 20.9 s is one flat colour. The roof dance floor at 17.3 s is a plain grid of squares.
