# WP-H report — updated 10:16 (src/game, src/ui, src/audio; installGame/installUI/installAudio exported)

**Done**
- **Game**: 8 systems × 5 levels + Ship Frame (tiers I–V; level cap = tier+1), costs = credits + ore/crystal/salvage/data, `mods()` (F/G consume it; no tierScale double-counting). Saves only after `game.started`; disabled in automation.
- **UI**: canvas+DOM HUD (reticle/status arcs, compass, pitch ladder, brackets + lead + ACQUIRING/LOCK, 3D radar, flight data, arms/missiles/kills, `engine.missions.current` slot, toasts, controls card F1); title/pause/upgrades/settings; galaxy map on D1's real galaxy; death/re-launch overlay; Esc back-stack.
- **Audio**: 27 procedural SFX, engine/atmo loops, 4-mood adaptive music, limiter, positional combat hooks.

**10:10 follow-ups**: H-4 was already fixed and is now tested (`relock()` → `engine.input.requestPointerLock()`). HUD layout FULL (default) / MINIMAL (reticle + speed/alt + bars) / OFF via key **H** and Settings, persisted. Centre kept clear: controls card moved to the right column, radar shrunk to the bottom edge, ladder leaves an r<142 px hole (pixel-tested at 1080p/720p, live game too). `ui.cinematic` and `hud.show(false)` hide everything incl. reticle/ladder/radar; cinematic also ignores shortcuts.

**API beyond §4.8**: `ui.paused/cinematic`, `ui.hud.mode/setMode/show`, `ui.toast(text,{kind,sub})`; events `ui:menu`, `game:start{continue}`, `game:quit`; `audio.setVolume/setAtmo/setEngine`; `game.level/lockReason/nextCost/warpRangeLy`.

**Verified**: 31 UI + 36 layout checks, real-game flow, pixel-identical frames (no timers/CSS animation), HUD ≈0.5 ms. Shots: `shots/h_final_*.png`.

**Known**: audio analysed, not auditioned; jump range not enforced by warpctl.
**REQUESTS**: G: emit `weapon:fire` (audio wraps `_playerPrimary/_playerSecondary`).
