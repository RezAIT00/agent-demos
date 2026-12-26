# Raindrop Worlds | Sound handoff v2

Use rain_mix.wav at frame 1, unity gain, with no padding or additional loudness pass. Stems are post-master 32-bit floats. Sum detail, motion, ring, score, space and weight at unity to reconstruct the master before PCM rounding.

## Timing

Edit anchors in cues.json in seconds. Frame F starts at (F - 1) / 30. Loop is the boundary after frame 1800. Offsets are in seconds relative to each anchor. Negative speed reverses the selected excerpt. Skip is in source seconds and duration in output seconds. The gain target is RMS in the strongest 80 ms block before pan, echo and bus dynamics. Echo is a linear send. All times wrap around the minute. The stop and crowns anchors also gate all stems except ring. For large changes adjust adjacent durations too.

Run from the project folder in PowerShell with Python, NumPy, SciPy, soundfile and Pillow installed. The mix reads local media from downloads\sound. No network or GPU needed.

    python audio/build.py
    python audio/verify.py
    node {{GPU_QUEUE}} --name rain-b -- python audio/spectra.py mix

Run the last command without mix to regenerate the source contact sheet. All source selections fall in the inspected first 17 seconds. Visual speech screening found no clear talking in selected excerpts. The fire source starts with possible speech and is used only from 9.73 seconds. Some MP3 previews produce Xing length warnings. Decoding starts from the beginning and never uses indexed seeking.

The V2 master follows the 119-entry director sheet and 120 picture samples taken at 15-frame intervals from r1bm. V1 is preserved separately as rain_mix_v1.wav. The duck curve is in seconds relative to every crossing, with values in dB. The ride list gives anchor, relative offset and gain in dB. The last 2 seconds lead through an inverted surf surge and accelerating suction into the wrapped window ambience.

| Frames | Sound |
|---|---|
| 1-135 | Drip, neck snap, runner, accelerating suction and near silence |
| 136-420 | Balloon canvas, lantern market, fish bubbles, hushed clock rotation, outward bubble burst, wall splash |
| 421-690 | Galleon canvas, oar, timber and tuned rope tension, humpback at 550, belly at 583, suspended water at 613, release at 623, another call at 630 |
| 691-960 | Blossom birds and fabric at 729, lagoon surf at 759, fire and festival rhythm at 789, ice and reversed glass at 819, frogs and pitched drops at 849, sand and low cello at 879. Spider appears at 908 and plucks at 925 |
| 961-1260 | Crown rise, thunder cut at 1000, reflection of ring only, soft crowns, bolt at 1067, two re-strikes, towers lock at 1154, reversed rain |
| 1261-1470 | Mirror hits, lantern sweep, half-second blooms, three petal slams, golden wave |
| 1471-1800 | Pulse, splash, town in iris, soft blink, violet and tear release at 1677, gold at 1696, green at 1714, return to glass |

## Verification

Stereo RMS in the 250 ms immediately before and after each crossing. Loop compares the end with the start. Differences use unrounded values.

| Crossing | Before dBFS | After dBFS | Rise dB |
|---|---:|---:|---:|
| town | -41.1 | -15.3 | 25.8 |
| sea | -36.4 | -14.6 | 21.8 |
| web | -36.0 | -15.8 | 20.2 |
| city | -36.6 | -14.8 | 21.8 |
| mirror | -33.3 | -14.8 | 18.5 |
| eye | -48.0 | -12.4 | 35.6 |
| loop | -35.3 | -13.9 | 21.4 |

See measurements.json for loudness, true peak, mono fold and stem sum. Credits are in CREDITS.md. No human listening pass.

