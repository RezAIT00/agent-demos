# ONE STRIKE / sound v3

Start one_strike_mix_v3.wav at picture frame 1. Picture runs 854 frames (35.583 s) at 24 fps. Keep the last second over black for the fading rain. Total 36.583 s, stereo 48 kHz PCM24, -14.0 LUFS and -1.7 dBTP.

The rain, hits and tone WAVs sum to the master at unity. Rain holds the weather. Hits holds breath, movement, water and contact. Tone holds the slowed metal, pressure and recorded heartbeat. All three include their own reflections.

| Shot | Start (s) | Cues and local frames |
|---|---:|---|
| S01 Drop 1-108 | 0.000 | Submerged storm. Rain widens on the rack. camera brakes 60, drop leaves 67, rack 68, rack done 98 |
| S02 Black 1-72 | 4.500 | Close exhale inside iron and drops on lacquer. breath 14, eye glint 50 |
| S03 Red 1-66 | 7.500 | Two lightning sequences, close breath and a bead on the fang. lightning 9, reflash 13, reflash2 17, rack tusk 24, lightning2 30, front echo 38, tusk drop 40, fang bead 58 |
| S04 Draw 1-56 | 10.250 | Dry guard click, scabbard slide and steel shimmer. tsuba click 10, blade out 16, light runs 34 |
| S05 Step 1-54 | 12.583 | Heel impact and scattered water. foot hit 7 |
| S06 Split 1-108 | 14.833 | A wet filament divides and tiny beads separate. blade enters 6, blade touches drop 24, drop cut through 41, sheets tear 60, halves free 95 |
| S07 Steel 11-84 | 19.333 | A recorded pulse and a metallic breath on the warm glint. mask in steel 20, rack into mirror 24, ember 79, mask close 80 |
| S08 Clash 1-64 | 22.417 | Five silent frames, a steel nick, bright contact and swelling sparks. white point 10, spark 1 11.6781, contact 12, bloom peak 13, spark 2 13.7383, spark 3 17.0345, spark 4 21.3598, spark 5 27.4312, spark 6 35.7374, spark 7 46.6718 |
| S09 Orbit 1-156 | 25.083 | The clash stretches, bends, then reverses into the cut. profile 89, time ramps 146 |
| S10 After 1-96 | 31.583 | Temple flash, mask crack, two wet wooden knocks, then rain alone. time resumes 1, temple flash 9, mask crack 45, mask slip 49, mask falls 54, rack 54, mask splash 57.6, mask bounce 65.4, mask settle 68.5, rest 72 |

From the project root run `venv/Scripts/python.exe tools/q.py run -- venv/Scripts/python.exe sound/build_v3.py`. It reads the CAM cut, checks the camera files and cached recordings, then prints and verifies the WAVs. Add `--draft` for a working copy. Run `venv/Scripts/python.exe sound/qc_v3.py` to check an existing print. FFmpeg must be on PATH. See [QC](QC_v3.md) and [credits](CREDITS_v3.md).
