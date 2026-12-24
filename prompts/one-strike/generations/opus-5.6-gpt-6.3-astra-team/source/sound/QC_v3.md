# ONE STRIKE / v3 print check

1,756,000 samples per channel at 48 kHz. All four stereo PCM24 files match and their stem sum nulls exactly. The last 48,000 samples play over black.

| File | LUFS integrated | LRA (LU) | Peak (dBTP) |
|---|---:|---:|---:|
| mix | -14.0 | 16.1 | -1.7 |
| rain | -15.9 | 13.1 | -2.4 |
| hits | -17.6 | 18.8 | -1.7 |
| tone | -18.0 | 18.2 | -2.5 |
| phone | -21.9 | 15.0 | -2.7 |

FFmpeg EBU R128, true peak enabled. Phone check uses the mono average through fourth-order 330 Hz high-pass and 4.6 kHz low-pass filters, with no gain recovery.

| Shot | Stereo RMS (dBFS) | Mono change (dB) | Phone RMS (dBFS) |
|---|---:|---:|---:|
| S01 | -17.3 | -0.8 | -24.2 |
| S02 | -18.0 | -0.2 | -25.2 |
| S03 | -15.1 | -0.1 | -23.4 |
| S04 | -18.8 | -0.2 | -22.0 |
| S05 | -18.0 | -0.1 | -25.8 |
| S06 | -36.1 | -0.2 | -36.9 |
| S07 | -17.0 | -0.0 | -29.3 |
| S08 | -15.0 | -0.5 | -19.1 |
| S09 | -18.7 | -0.4 | -25.8 |
| S10 | -15.2 | -0.5 | -21.2 |

Attack offsets use the first 1 ms block at half of the local peak amplitude, measured on the printed stem within 32 ms either side of the cue. The onset is distinct from the later crest of a splash or sustained ring. The mask contacts use the fractional LEGS bake. The blade slips and glint attacks are measured after master gain on their own layers in hits because they overlap the sustained ring and breath. Continuous moves and gradual swells have no single transient.

| Event | Film frame | Seconds | Stem | Attack (ms) | Local crest (dBFS) |
|---|---:|---:|---|---:|---:|
| breath | 122 | 5.04167 | hits | +4 | -18.4 |
| eye_glint | 158 | 6.54167 | hits | +4 | -13.0 |
| lightning | 189 | 7.83333 | lightning | +3 | -8.0 |
| reflash | 193 | 8.00000 | lightning | +2 | -12.8 |
| reflash2 | 197 | 8.16667 | lightning | +3 | -15.0 |
| lightning2 | 210 | 8.70833 | lightning | +2 | -9.3 |
| front_echo | 218 | 9.04167 | lightning | +2 | -13.8 |
| tusk_drop | 220 | 9.12500 | hits | +4 | -10.3 |
| fang_bead | 238 | 9.87500 | hits | +3 | -14.6 |
| tsuba_click | 256 | 10.62500 | hits | +1 | -4.3 |
| blade_out | 262 | 10.87500 | hits | +1 | -24.3 |
| foot_hit | 309 | 12.83333 | hits | +3 | -3.5 |
| blade_touches_drop | 380 | 15.79167 | hits | +4 | -23.9 |
| drop_cut_through | 397 | 16.50000 | hits | +1 | -38.4 |
| sheets_tear | 416 | 17.29167 | hits | +1 | -26.8 |
| halves_free | 451 | 18.75000 | hits | +1 | -23.8 |
| mask_in_steel | 474 | 19.70833 | tone | +1 | -5.6 |
| ember | 533 | 22.16667 | glint layer | +1 | -14.5 |
| white_point | 548 | 22.79167 | hits | +0 | -16.7 |
| spark_1 | 549.678 | 22.86158 | slip layer | +1 | -17.9 |
| contact | 550 | 22.87500 | hits | +0 | -1.7 |
| bloom_peak | 551 | 22.91667 | glint layer | +1 | -11.8 |
| spark_2 | 551.738 | 22.94744 | slip layer | +1 | -18.9 |
| spark_3 | 555.034 | 23.08477 | slip layer | +1 | -12.1 |
| spark_4 | 559.36 | 23.26500 | slip layer | +1 | -10.7 |
| spark_5 | 565.431 | 23.51796 | slip layer | +1 | -10.4 |
| spark_6 | 573.737 | 23.86406 | slip layer | +2 | -13.6 |
| spark_7 | 584.672 | 24.31967 | slip layer | +2 | -15.8 |
| time_resumes | 759 | 31.58333 | rain | +1 | -2.5 |
| temple_flash | 767 | 31.91667 | lightning | +3 | -7.4 |
| mask_crack | 803 | 33.41667 | hits | +1 | -5.2 |
| mask_slip | 807 | 33.58333 | hits | +0 | -16.3 |
| mask_falls | 812 | 33.79167 | hits | +1 | -10.0 |
| mask_splash | 815.6 | 33.94167 | hits | +3 | -2.9 |
| mask_bounce | 823.4 | 34.26667 | hits | +2 | -9.2 |
| mask_settle | 826.5 | 34.39583 | hits | +2 | -15.7 |

From S10 frame 72 through the end over black, the master matches the rain stem sample for sample. The lightning check isolates the post-gain cracks within rain so earlier rolls do not trigger later measurements.


Five frames of digital silence precede the white point. The main strike follows on local frame 12. The last 40 ms are also silent. The phone file is in work/SOUND/v3 and the frequency plot is in stills/SOUND.

Stereo peak in the first 125 ms of the clash is -1.7 dBFS. Elsewhere it is -2.4 dBFS.

Phone peak in the first 125 ms of the clash is -2.7 dBFS. Elsewhere it is -4.0 dBFS.

Hits stem first landing exceeds the bounce by 9.4 dB RMS over the first 100 ms.

Full mix first landing exceeds the bounce by 6.1 dB RMS over the first 100 ms.

Phone first landing exceeds the bounce by 5.6 dB RMS over the first 100 ms.

Checked all nine shot boundaries and the cut to black for discontinuities. The largest percentile rank of any boundary sample step was 92.7% within the surrounding 100 ms.

Print SHA-256 3e463422d40e772930a5e083b355196150c46ff48d3f21fbb38fb425eba0e410

## Listening and picture review

I auditioned the full stereo print in consecutive excerpts and repeated the pass in band-limited mono. I checked the spectrogram, the isolated contact sounds and the relative levels of the two landings. I heard no unintended clicks at shot boundaries. The phone check was a software simulation.

- The graded S03 frames show a side flash at 9, faint repeats at 13 and 17, a brighter front flash at 30 and a repeat at 38. I heard two rolls with smaller cracks inside them. The quietest repeats blend into the rain and breath on the phone pass. A small wet tick marks the growing drop on the fang at 58.
- The foot still drives through the water at S05 frame 7. I checked the graded S06 blade crossing and bead separation. The quiet, thin steel and scattered drops remain audible after the splash decays.
- S07 warms at 79 and brightens through 84. The metallic breath rises into the gap. I kept a tiny nick at S08 frame 10, where SPARKS reports the first white point, and placed the main crack at the brighter frame 12. The spark shower swells through frames 24 to 40. The blade ring continues across the orbit.
- In S10 the temple flash at 9 now carries a short crack above the downpour. The first landing has a hollow wood sound and a close splash. The smaller knock remains distinct on the phone pass. The last movement is subtle under the rain. The rain fades through black without a closing drip.

I inspected selected final graded frames for S03, S05, S06, S07, S09 and S10 and checked the lengths of the three completed clips. S08 used the approved v6 previews and frozen spark timing. S10 used graded frames including 57 and 65, LEGS previews and the fractional fall bake. Full moving-picture verification of the clash and landing awaits the remaining renders.
