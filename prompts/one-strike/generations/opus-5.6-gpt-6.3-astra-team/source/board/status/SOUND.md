SOUND v3 ready. V2 and its stems retained unchanged.
sound/one_strike_mix_v3.wav at zero offset, 854 picture + 24 black = 878 frames, 36.583333 s.
Stereo 48 kHz PCM24, -14.0 LUFS, -1.7 dBTP, LRA 16.1 LU. 36 measured attacks within 4 ms.
sound/one_strike_{rain,hits,tone}_v3.wav sum exactly. See sound/QC_v3.md and sound/README_v3.md.
S08 tiny white point f10, main strike f12 (film 550), shower f24-40. S10 landing f57.6, knock f65.4, rain only from f72.
Verified available graded frames and previews. Remaining check against full S08 and S10 when rendered.
Rebuild via venv/Scripts/python.exe tools/q.py run -- venv/Scripts/python.exe sound/build_v3.py
