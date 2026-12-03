# Floating Voxel Light Park — Production Notes

## What Was Built
A single self-contained Three.js (`0.174.0`, pinned on jsDelivr via import map) scene in `light-park.html` rendering a deterministic 14-second nocturnal floating voxel diorama island animation, captured to `light-park.mp4` (`1280×720`, 30 fps, 420 frames, H.264 High, `yuv420p`, CRF 16, `+faststart`, no audio) with 4 extracted showcase stills in `stills/`.

### Scene & Choreography
- **0.00s – 0.18s (Moonlit Opening)**: Opens dark under a deep blue-violet starry sky and sculpted full moon with cool silvery moonlight and soft shadows. Water ripples, the stream, waterfall, fireflies in the reeds, gliding swans, rowboats, drifting floating islets, and strolling moonlit crowds are already in motion on frame 1.
- **0.18s – 2.30s (Radial Switch-On Wave)**: A radial wave of cyan-to-gold light races outward from the central Light Tower across the island, lake, underside strata, and outer floating islets. Every installation, bulb, fairy light, lantern, and dynamic colored light pool deterministically flickers on as the wave reaches its radial distance.
- **2.30s – 10.70s (Full Park Alive)**:
  - **Island & Water**: Rounded voxel terrain with lawns, winding stone paths, manicured hedges, layered topsoil/ochre/slate/basalt underside tapering into jagged hanging rock spikes, glowing aquamarine & amethyst underside crystal veins, swaying fairy-light vines over the rim, central mirror-like lake reflecting every installation, winding stream with arched lantern footbridge, and an internally illuminated color-cycling waterfall pouring off the rim into swirling glowing mist below.
  - **4 Floating Islets**: Glowing bonsai lantern tree (left), striped lighthouse with rotating volumetric light beam (back-left), park bench with seated couple under a lamp post with circling moths (front-right), and swaying pink/cyan neon-hung swing (back-right).
  - **Light Installations**: Central Light Tower lattice spire crowned with a rotating crystal & sweeping volumetric searchlights + laser beams; curved Tunnel of Light strung with thousands of chasing bulbs; rolling Field of Light hillside (~1,700 swaying stems & glowing orbs shifting color in organic wind waves); choreographed Dancing Fountains on the lake; Giant Lantern Sculptures (ribbed glowing cyan-and-gold whale drifting over the lake, school of lantern koi, opening/closing silk-gradient giant flowers, Fresnel-glowing jellyfish among trees); turning Ferris wheel with chasing spoke LEDs & upright gondolas; turning Carousel ringed with warm bulbs & bobbing horses; treetop Canopy Walk hung with swaying paper lanterns & trees wrapped trunk-to-tip in fairy lights; looping Light Train with lit windows, headlight cone, and lit steam puffs; rising tapered paper sky lanterns drifting up past the camera; fireflies in the reeds.
  - **Life**: ~275 tiny (~3-voxel-tall) animated voxel visitors strolling paths, walking through the Tunnel of Light and Canopy Walk, watching the fountains from the lakeshore, standing as couples on the footbridge, browsing 5 food stalls under overhead string lights with rising steam, families with glowing balloons, kids waving glow sticks, rowboats with bow lanterns, gliding swans, an owl turning its head in a tree, and moths circling lamp posts.
- **10.70s – 14.00s (Fireworks Finale)**: Multi-style chrysanthemum, weeping willow, and dual-ring fireworks launch and burst across the wide night sky, reflected in the mirror lake, casting dynamic colored flashes across the park, and softly illuminating their own expanding translucent smoke clouds.

---

## Key Technical Choices
1. **52-Light Real Colored Park Lighting Shader (`onBeforeCompile`)**: Patched Three.js's `MeshStandardMaterial` fragment and vertex shaders across all terrain, trees, paths, buildings, islets, and crowds to evaluate 52 dynamic colored point lights (`uParkLightPos[52]`, `uParkLightCol[52]`) plus the analytic radial switch-on wave (`uWaveInfo`) with physically inspired attenuation, soft foliage wrap bounce, and roughness-aware specular highlights. Every hero installation casts genuine colored pools onto surrounding grass, trees, water, people, and underside rocks.
2. **True Linear-HDR Mirror Lake (`Reflector`)**: Custom planar reflection water shader attached to Three.js's `HalfFloatType` `Reflector` (`1536×1536`, 4× MSAA) with subtle animated surface ripples, concentric fountain ripples, Schlick Fresnel mirror blending, and real colored specular glints — kept linear HDR so reflections participate smoothly in tone mapping and controlled bloom.
3. **Rounded Voxels & Baked 3D Voxel Ambient Occlusion**: All terrain, structures, foliage, and crowds use `RoundedBoxGeometry` bevels; the terrain builder performs 6-neighbor hidden-voxel culling and computes deterministic 26-neighbor ambient occlusion baked into per-instance vertex colors for crisp, flicker-free miniature depth.
4. **HDR Bloom & ACES Tone Mapping Discipline**: Rendered into a `HalfFloatType` 4× MSAA `EffectComposer` target (`RenderPass` → `UnrealBloomPass(strength=0.34, radius=0.42, threshold=1.06)` → `OutputPass` with `ACESFilmicToneMapping`), keeping lit surfaces razor-sharp while emissive bulbs, lanterns, beams, and fireworks earn jewel-like colored halos with no blown-out white blobs.
5. **100% Stateless Determinism**: Zero `Math.random()` calls anywhere (seeded Mulberry32 PRNG at setup only) and pure time-parameterized `window.renderAt(t)` verified byte-for-byte identical when re-rendering an earlier timestamp after jumping forward.

---

## Render Command & Timing
Frames were captured deterministically via `playwright-core` driving Microsoft Edge on hardware D3D11 WebGL (`ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)`) at native `2560×1440` (2× supersampled) and piped directly as raw PNG frames into `ffmpeg` for Lanczos downscaling to `1280×720`:

```powershell
Set-Location "<this folder>"
node render.mjs --video
```

Equivalent `ffmpeg` pipeline invoked inside `render.mjs`:

```bash
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i pipe:0 \
  -vf scale=1280:720:flags=lanczos \
  -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow \
  -movflags +faststart -an light-park.mp4
```

- **Final 420-frame 2× supersampled capture + encode time**: **239.5 seconds** (~3 min 59.5 s).
- **Verified output (`ffprobe`)**: `1280×720`, `30 fps`, `420 frames`, `14.000000 s`, H.264 High (`yuv420p`), 1 stream (no audio), `17,184,457` bytes (`16.39 MiB`), avg bitrate `9.82 Mbps`.
