# Handoff from falls (helper B), Sunday 20 December 2026, 20:27

Worlds 4 (jungle) and 5 (frozen lake), sound, `law/jungle.md`, `law/ice.md`.
Stopped on the owner's instruction (no more helpers on this project). The lead takes over.

## State in one paragraph

The last short round (rainbow, mountain light, comb edges) is **not finished**. `src` still holds the version the lead accepted, and it bundles. All edits of this round are only in the trial copy `.work/falls/t3`. **None of them has been rendered or shader-compiled yet.** To drop them, ignore or delete the trial copy; `src` needs no undo.

## Finished

- Comb edges, 30 to 31.4 s (point 3), the check only. 30.4 s was rendered at 1080 px with 24 and with 96 sub-frames, using the accepted code. The teeth are the gaps between the lens samples on the out-of-focus range, not a pattern in the rock. At 24 they are still faintly visible at full zoom; at 96 they almost disappear.
  - `.work/shots/falls/q27_00.png` (30.4 s, 24 sub-frames), `q27_01.png` (30.6 s, 24), `q27l_00.png` (30.4 s, 96)

## Written but untested

Five files in `.work/falls/t3/src/worlds/`. The import check found nothing missing. All strengths are first guesses.

| File | Change |
|---|---|
| `w4_jungle.js` | Rainbow strength follows the drops (`drops` in `medium()`): more over the falls and in the spray, less over dry rock, none in front of tape, teeth and slider (mask `zm`). Faint darker band outside the bow (`band`). |
| `jungle/rainbow.js` | Softer bow edges (smear `R` .27 -> .50 degrees). |
| `w5_ice.js` | Moon colour `[3.1,3.45,4.1]` -> `[1.72,2.20,3.25]`. Stronger, bluer valley haze (`AIR`). Green aurora light on rough surfaces such as the ridges' snow and the dogs (`extraLight`, strength `AURK` 4.5). |
| `ice/aurora.js` | `auroraWide()` reads a wide patch of the sky. The aurora sky texture now has mipmaps, so it uses a little more VRAM. |
| `ice/peaks.js` | Shaded snow deep blue. Aurora light on the slopes, with the colour of the sky just above the crest (magenta near a lower border). Snow and rock edges widened to the gap between lens samples, against the comb. `SUN_MOD` moved from the shader text to `defines`. |

The edit script is `.work/falls/ed38.py`. It has already been applied to the trial copy and will stop with an error if run on it again.

If you move these to `src`, copy **only these five files**. `live/live.js` and `worlds/child/body.js` also differ, because the trial copy has older versions of them.

## Not done

- Looking at the new pictures and tuning them.
- Hue numbers: third bin above 4 % at 24.1, 24.3, 27.0 and 27.1 s; on the lake, mean V of at least .28 in every second and 3 or more bins (`python tools/hue.py <stills>`).
- Whether the full arc stays readable at phone size from 24.0 to 25.5 s.
- Explore mode, same time = same picture, page load of all worlds, live GPU cost, VRAM.
- The move to `src`, and a check from `src`.
- `law/jungle.md` (rainbow) and `law/ice.md` (moon colour, haze, aurora light on snow). They describe the accepted version, which is what `src` holds.
- The report sheet of 24.0, 24.6, 25.2, 25.8, 28.6, 29.6, 30.4 and 32.4 s.
- Clean-up: `.work/falls/t3` and the `q27*` / `q28*` stills.

## GPU job still queued

One job, under the queue name `the-zipper-falls`: `bash .work/falls/t3.sh q28`. It was still waiting at 20:27, and I left it there.

- It renders the trial copy: 24.0, 24.3, 24.6, 25.2, 25.8, 27.1 s (16 sub-frames) and 28.6, 29.6, 30.4, 31.4, 32.4, 33.4 s (24 sub-frames), all at 1080 px.
- Stills: `.work/shots/falls/q28_*.png` and `q28i_*.png`. Log: `.work/falls/j34.log`; shader errors show there as `ERROR` or `[shader]`.
- Don't edit or delete `.work/falls/t3` until it has finished: it bundles the files when each of its two renders starts.

No other job of mine is queued or running, and I started no subagents.
