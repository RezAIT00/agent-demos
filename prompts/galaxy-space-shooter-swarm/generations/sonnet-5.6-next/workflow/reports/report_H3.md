# WP-H3 report: settings + accessibility (H)

**Done.** 44/44 new checks, 31/31 old UI checks, a real-build check (settings reach camera/post/input/engine) and pixel-determinism (all views IDENTICAL) pass.

- **Settings menu** (Title/Pause > Settings, Pause > Controls), 5 tabs (Q/E/Tab, mouse):
  - VIDEO: quality preset -> `engine.setQuality`, resolution scale 50-100% (pixel ratio, follows WP-A governor/window resize), FOV 50-75 -> `camera.baseFov`, warp/heat/hit effects 0-100%, HUD layout.
  - AUDIO: master/music/sfx/mute.
  - INPUT: mouse sensitivity, invert Y, mouse+keys vs keyboard-only.
  - GAMEPLAY: default camera chase/cockpit, screen shake 0-100%, tips.
- All saved (try/catch localStorage, corrupt data -> defaults) and applied live. Keyboard: Up/Down row, Left/Right adjust (Shift x4), Enter cycles, Esc back. No timers or CSS animation; DOM changes only on input.
- **CONTROLS page**: every entry of `engine.input.bindings` read live (rebinds show; unknown future actions list under OTHER), mouse, gamepad column (2 sticks + 16 buttons, live CONNECTED status).
- **Tips**: 7 toasts at 5...108 s of `engine.time` after Launch/Continue (cruise, descend, land, scan, mine, upgrade, HUD/controls). Skipped while a menu is open; TIPS setting turns them off.
- **Frame DATA cost** now [4,10,22,40] (table is in `src/game/index.js`, not upgrades.js). Gating verified: needs 3 x tier system levels, buy spends 4 DATA, upgrade screen shows it.
- Shots: `shots/h3_settings_{video,audio,input,game}.png`, `h3_controls.png`.

**REQUESTS**
- F: honour `camera.shakeScale` (I also wrap `camera._applyShake`).
- A: honour `post.fxScale` (I scale `post.fx.warp/hit/heat` around `engine.render`).

**Limits**: the pad button table mirrors input.js `PAD_BUTTONS` (not exported); in automation (?fresh/frames/scenario/capture) only settings the user changes apply; no rebinding UI.

Files: src/game/{settings.js (new), index.js}, src/ui/{menus,style,util,index,tips (new),h_ui.dev}.js.
