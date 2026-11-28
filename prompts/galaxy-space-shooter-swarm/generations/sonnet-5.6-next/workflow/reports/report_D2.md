# WP-D2 report - Sky / stars / sun / belts / gas giants / rings / farbody / warp
**Done** (screenshot-verified, 0 console errors, no GPU leaks over create/dispose churn): `installSky(engine)` registers factories `star, sky, belt, gasgiant, rings, farbody` and creates `engine.warp`.
- **star**: granulated limb-darkened disk, corona, rays; sets `engine.sunDirUniv`/`sunColor` in update() (order 46, after camera rig) and sync(); flux-limited when close; `setFlare(0..1)`.
- **sky**: seeded Milky Way + Great Rift, Hubble nebulae with embedded clusters, galaxies, 60k-star magnitude field.
- **farbody**: exact sphere impostor, 9 rocky styles, atmosphere/clouds/ocean glint/ice/lava. Shell sits above terrain and cross-fades 30R->16R once `body.parts.planet` exists and is loaded; `dispose()` is graceful.
- **gasgiant** (8 palettes, storms, limb scatter), **rings** (translucent, planet shadow both ways, backlit glow), **belt** (hash-cell rock field, dust band, `nearby(pos,r)`), **warp** (`engine.warp.start()/stop()/set(p)/progress`, drives `post.fx.warp`).

**Extra API:** `engine.skyInfo{hasStar,starPos,dim,sunScreen,...}`; exports `irradianceAt/sunDirAt`; `sky.setGain`; `farbody.setFade/.done`.
**Perf** (1080p/3090, whole frame incl. post): sky+star 3.9 ms, gas+rings 3.5, belt inside ~6, warp 4.4.
**Known issues:** rings clip within 300 km (far-pass near plane); farbody terrain is colour-matched only; star disk blown out by post flare (green cast <2e9 m).
**REQUESTS:** A: hue-stable highlights >1e3, scale flare ring with sun size. C: set `engine.skyInfo.dim` (0-1) in daylight to fade stars. D1: create `star` first; rings need `desc.rings`; keep farbody until `.done` or just dispose (auto-fades).
Shots: `shots/d2_hero.png`, `d2_neb_*`, `d2_planets_final_*`, `d2_belt_final_*`, `d2_warp_final_*`.
