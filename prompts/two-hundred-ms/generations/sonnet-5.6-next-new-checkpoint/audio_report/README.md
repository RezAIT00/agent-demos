# Audio report

Measured on `two-hundred-ms.mp4` (decoded to 48 kHz stereo).

| Check | Result | Requirement |
|---|---|---|
| Integrated loudness (ffmpeg ebur128) | **-14.0 LUFS** | -14 LUFS ±1 |
| True peak (ffmpeg ebur128, oversampled) | **-1.7 dBTP** | ≤ -1 dBTP |
| Loudness range | 4.1 LU | - |
| Samples at or above full scale | 0 | 0 |
| DC offset (L / R) | -4.1e-7 / -8.7e-7 | none |
| Largest sample-to-sample step | 0.163 at 48.76 s | no clicks |
| First/last samples | 2.7e-7 | silent edges |
| Short-term loudness range, 3.0-58.5 s | -18.7 to -10.8 LUFS | - |
| Largest short-term rise within 1 s | 2.4 dB at 6.0 s | ≤ ~8 dB |
| Largest short-term fall within 1 s | -1.2 dB at 4.9 s | ≤ ~8 dB |
| Left/right correlation | 0.87 | mono compatible (> 0) |
| Level change when folded to mono | -0.3 dB | small |
| Narrow tones above 2 kHz held > 0.5 s | none | none |
| Octave-band slope, 63 Hz-16 kHz | -4.33 dB/octave | gentle, pink-like |

Files: `spectrogram.png` (log frequency), `spectrogram_linear_hz.png`, `shortterm_loudness.png`, `octave_bands.png`, `ebur128.txt`, `astats.txt`, `octave_bands.txt`.

The score is in D major at 96 BPM, so the downbeat of bar 22 falls on 52.5 s, where the pixel turns red and the harmony resolves from the dominant to the tonic. All sounds are synthesised in the page (no samples, no speech).
