# WP-I final report (Showcase + Capture)

**Deliverable:** `D:\Ascendant\renders\ASCENDANT_showcase.mp4` - 60.00 s, 1920x1080, 60 fps CFR (3600/3600 frames), H.264 High yuv420p BT.709, CRF 16 (32 Mbps, 232 MB), AAC 256k, -14.1 LUFS / -1.2 dBFS peak / LRA 5.4. Alt music (H's score): `ASCENDANT_showcase_altmusic.mp4` (-14.2 LUFS). Fallback: `ASCENDANT_showcase_rehearsal.mp4` (pre-freeze build). Render: 9.5 min frames + 0.5 min audio/mux.

**Done:** `tools/capture.mjs` (deterministic Edge/3090 capture, frame-exact verified by barcode on all 600 test frames, BT.709 within 1/255, resumable 10 s segments, `--preview`, `--range`, `--remux`); `src/showcase/` capture-hook (events + 30 Hz curves recorded, audio built after the last frame), director (12 shots keyed on frame index), score.js, i_build.mjs. Film: ring-station hero, dogfight (G demoPilot + F3 cinematographer, slow-mo on kills), warp, ringed-giant arrival, Elysia approach/plunge/entry plasma, 4-cut low montage (D1c picks, F followLine), meadow landing, end card.

**Single command:** `node src/showcase/i_build.mjs && node tools/capture.mjs dev/i_game --q "autostart=1&tier=5&mute=1" --crf 16 --maxrate 40M --preset medium --altmusic --out renders/ASCENDANT_showcase.mp4`

**Known issues / REQUESTS:** WP-F `autopilot.orbit` up-hint aliasing (ship rolls 90 deg; avoided). WP-A/F: nothing decays `post.fx.hit` (director decays it). WP-G2: `#asc-scan` ignores `ui.hud.show(false)` (hidden by CSS). WP-B2: flora invisible to `surfaceAt` (ground cameras can sit in trees; flyby camera kept 30 m up).
