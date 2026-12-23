# REFUGE • final review

Seat 08, 23 December 2026. I checked the 14:48:32 export of [refuge.mp4](../final/refuge.mp4), SHA-256 8c01e936fd5c2fec4a318604a7d3aa91e73d1c7fd2b063c08677475b8b614187. The review covered all decoded frames, detailed strips from f486 onward and the decoded soundtrack. I listened to a downmix of the full film and checked the closing sequence in stereo. I made no changes to the film.

## Must fix

**None. Keep this export.** All 720 images are distinct and in order. The first frame shows the hanging drop. The flinch matches its graph, the handover reads clearly and the sound fades cleanly by 30.000 s. No new renders or audio edits recommended.

## Nice to have

- **Seat 10, f684–692.** The [chirp](tests/end/chirp.jpg) starts **98 ms after the first blurred upward motion** at f684 and 56 ms after the first clear open beak at f685. The second syllable peaks 23 ms after the second wide gape at f689. Both sounds fall inside the gesture. Moving the entire call earlier would cost some of that second alignment. Leave it as is.
- **Seats 3 and 10, f509–512.** The last wireframe wingbeats still have a slightly stepped cadence. The [fold](tests/end/fold_A.jpg) follows through by f512 with the feet planted. The moment passes quickly.

## Ignore

- **Seat 10, caption 1.** The [new timing](tests/end/wipe.jpg) is easy to read. Contrast exceeds half strength for f60–96, 1.54 s, and 80% for f63–95, 1.38 s. The entering white rule fades behind the lettering. On its return it is at x629 at f98, still beyond the final period near x614. At f99 it crosses the text area after [contrast reaches zero](tests/end/hose.csv).
- **Seats 3 and 10, caption 3.** “Keyframes time the flinch.” stays above half contrast for f523–585, 2.63 s. The [graph follows the blue bird on the left](tests/end/graph.jpg). A looks up at f559–560, holds through f566, ducks at f567–569 and flicks its wing at f570 and f573. Both [decoded marker centres](tests/end/markers.csv) match [Bird A’s animation](../seat03/out/curves.json) within 0.64 px across f557–576. Moving either curve one frame increases vertical RMS error from under 0.24 px to over 5 px.
- **Seat 3, f557–590.** B first crosses the lens at [f558](tests/end/entry_B.jpg). It resolves from blur into a wing and tail silhouette by f562. The [burst](tests/end/burst.jpg) leaves A’s reaction visible. The tail hides the feet at f570, so the landing reference uses the plant keys and the rim dipping at f571. Wings sweep down at f572–575 and [fold by f577](tests/end/fold_B.jpg). The tail follows and the bird resettles through f590.
- **Seat 3, f600–672.** B presents the tuft, A reaches it at f618 and both pull until B releases at f626. [The tuft stays between the beaks](tests/end/pass.jpg). A lowers it from f636, [presses and lifts](tests/end/firstpush.jpg) at f642–650, pushes deeper at f651–657, then [tamps it down](tests/end/lastpush.jpg) at f663–668. The tuft stays in the rim as the beak clears at f669–672.
- **Seat 5, f694–720.** The [flash, dip and relight](tests/end/flash.jpg) read as one electrical stutter. Lamp centre brightness climbs from 32 at f693 to 125 at f694, drops to 38 at f697, then reaches 128 at f702 and 133 at f707. The birds turn toward the light, then [back toward one another](tests/end/finish.jpg). No accidental black frame or exposure jump outside the cue.

## Sound against picture

Frame 1 starts at 0 s. Positive offsets mean sound follows the image. **Bold offsets exceed 60 ms.** I matched the field recordings and piano to the 48 kHz AAC, then measured the first 2 ms interval reaching 10% of each attack’s peak RMS. The picture is sampled every 41.67 ms. Presses use the start of compression. I checked the stronger peaks against the subsequent movement as well.

| Picture event | Frame and time | Sound and time | Offset |
|---|---|---|---:|
| B first visible | f558 · 23.208 s | Wings 23.179 s | −30 ms |
| B plants | f570 · 23.708 s | Straw 23.670 s, foot 23.708 s | −38 ms, 0 ms |
| Rim dips | f571 · 23.750 s | Creak 23.738 s | −12 ms |
| B offers tuft | f609 · 25.333 s | Rustle 25.300 s | −33 ms |
| A touches tuft | f618 · 25.708 s | Rustle 25.721 s | +13 ms |
| B releases | f626 · 26.042 s | Rustle 26.054 s | +13 ms |
| First firm press | f642 · 26.708 s | Straw 26.681 s | −27 ms |
| Second press | f652 · 27.125 s | Straw 27.092 s | −33 ms |
| Third press and tuck | f664 · 27.625 s, f667 · 27.750 s | Straw 27.594 s, 27.719 s | −31 ms, −31 ms |
| Head lifts, beak opens | f684 · 28.458 s, f685 · 28.500 s | Chirp 28.556 s | **+98 ms**, +56 ms |
| Lamp flashes | f694 · 28.875 s | Click 28.877 s, hum 28.893 s | +2 ms, +18 ms |
| Lamp catches | f699 · 29.083 s | Second click 29.085 s | +2 ms |
| Relight starts, reaches first flash brightness | f700 · 29.125 s, f702 · 29.208 s | Final D4 29.204 s | **+79 ms**, −4 ms |

The piano lands on the returning glow, **121 ms after f699**, as a resolution to the click. The first straw accent peaks at f642.94. The second sustains through f656, and the last two accents peak at f664.60 and f666.93. The rustles track the pressure through each movement. The foot and hum estimates use [separate measurements](tests/end/layers.txt) to remove interference from overlapping straw and piano.

## File integrity and ending

[Picture scan](tests/end/picture.csv) and [whole-film strip](tests/end/overview.jpg) cover 1920 × 1080 at 24 fps. All 720 luma hashes are unique and frame timestamps match (f − 1) / 24. The opening luma mean is 36.7 with standard deviation 30.4. The stereo stream presents 1,440,000 samples per channel without a timestamp gap. Integrated level is −16.1 LUFS, true peak −2.07 dBTP. No clipping or unintended silence.

**The final piano fades out.** [Measured RMS](tests/end/ending.txt) falls to −46.6 dBFS over the last 50 ms, −76.8 over the last 10 ms and −111.4 over the last millisecond. No audible cut or final click.
