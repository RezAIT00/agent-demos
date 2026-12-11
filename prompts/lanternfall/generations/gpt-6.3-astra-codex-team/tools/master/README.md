# LANTERNFALL audio finishing

Run from the production root with Node, Sharp, FFmpeg and ffprobe installed.

```powershell
node tools/master/export.mjs --film out/mix.wav
node tools/master/audio.mjs master out/mix.wav out/mix.m4a
ffmpeg -i out/video.mp4 -i out/mix.m4a -map 0:v:0 -map 1:a:0 -c copy -movflags +faststart out/space-battle.mp4
node tools/master/audio.mjs report out/space-battle.mp4 out/audio_report
```

Use the actual video path. Replace `--film` with a JSON cues path to supply an array or an object with a cues array. Omit export if Sound already supplied the 48 s 48 kHz stereo PCM WAV.

Master starts with constant gain and applies a stereo-linked circular gain envelope only where the projected peak would exceed the ceiling. Each pass starts from the original WAV. AAC-LC encoding uses 320 kb/s target and wrapped pre-roll and post-roll. Trimming retains one priming packet and 2,250 programme packets. Copy the measured AAC stream during muxing.

Report verifies the decoded movie against −14 LUFS ±0.25 LU and −1 dBTP maximum, saves FFmpeg ebur128 and astats logs, a CSV, a stereo spectrogram, a loudness plot and summary.json. It checks 2,304,000 frames per channel and computes 4× oversampled peaks across the loop seam. Compare the report's pcmSHA256 with output.pcmSHA256 in mix.m4a.json to verify identical decoded samples. Seam step describes the first-to-last sample difference, which depends on local waveform slope.

Run `node tools/master/test.mjs` to exercise both cue sources with a synthetic fixture, verify the AAC round trip and remove test media.
