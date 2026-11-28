# WP-H2 FILM AUDIO — DONE 10:47 (src/audio/offline.js, synth.js, film-stats.js, h_film.dev.js)

**API** (live after `installAudio`): `window.__audio.renderFilm(spec)` → base64 16-bit stereo 48 kHz WAV; `renderFilmStems(spec)` → `{sfx, engine, music}` base64 (capture-hook already calls it; verified end-to-end through `__capture.audioPrepare`, exact length); `renderFilmAudio(spec)` → Float32 L/R; `FILM_EVENT_MAP` (33 engine events). Spec shape is in the offline.js header (`events[{t,name,rel}]` camera-space `rel` as recorded by capture-hook, `moods`, `curves`, `shots`).

**Content**: 34 synth recipes (real-time and film share `synth.js`; new riser/impact/sub-swell/whoosh/mission_complete); engine drone, wind and reentry roar from the curves; stereo from `rel` (pan, distance, air absorption); gunfire derived from `combat:hit` when no `weapon:fire` exists; cinematic structure (intro swell + fade, risers/hits into combat/warp/reentry/descent/title, cut whooshes, music ducking, outro). Adaptive 4-mood music is opt-in (`music:true`; default off because score.js already supplies music).

**Mastering**: stems share one gain curve → unity sum = mastered mix, peak ≤ 0.95, RMS ≈ −20 dBFS.

**Verified numerically** (`h_film`, 27 checks pass): exact length, no clipping, DC < 1e-4, silent first/last sample, fades, raw and A-weighted spectral balance (sub-bass 22–25 %), real stereo (corr 0.6), no cut-off clicks in all 34 sounds, adding an event never alters earlier samples, stems sum to the mix (−67 dB), 60 s/1.5 k events ≈ 18 s. Audition files: `renders/h_film_demo20.wav`, `h_film_demo60.wav`; `shots/h_film_spectrogram.png`.

**Known**: not auditioned by ear; renders agree to −90 dBFS, not bit-identical (Chrome convolver).
**REQUESTS**: G: emit `weapon:fire {group, weapon}`.
