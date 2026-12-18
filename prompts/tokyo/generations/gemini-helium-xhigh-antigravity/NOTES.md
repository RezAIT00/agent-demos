# Tokyo Floating Island — Voxel Diorama

## What Was Built

- **[tokyo.html](file:///<this folder>/tokyo.html)** — single self-contained Three.js (`three@0.174.0` pinned via jsdelivr import map) HTML diorama featuring:
  - **Island & Environment**: Irregular organic oval floating island (`rx=73, rz=50`, harmonic coastline + north lobe behind Fuji), thick layered rock strata cliffs (dark volcanic grey, rust terracotta, tan sandstone, deep brown, burnt sienna, ochre, umber), mossy outcrops, hanging roots, green vines dotted with pink and white blossoms, jagged stalactite underside spikes, broad snow-capped royal-indigo Mount Fuji with radial flutes and flat summit crater, turquoise Sumida River carving across the island into 2 large rim waterfalls, 4 smaller rim waterfalls from koi ponds/springs, and 6 gently bobbing mini islets (red torii gate, glowing stone lantern, koi pond + red arched bridge + mini waterfall, glowing vending machine, sculpted bonsai pine, curved-roof teahouse with glowing shoji screens).
  - **Landmarks**:
    - **Tokyo Skytree**: tapering triangular-to-circular diagrid white/sorairo steel lattice, Tembo Deck & Tembo Galleria glass observation rings, antenna mast with pulsing beacon.
    - **Tokyo Tower**: Eiffel-flared 4-leg truss with authentic alternating vermilion-red and white bands, X-bracing, Main & Top observation decks, striped antenna spire.
    - **Sensō-ji Temple**: Kaminarimon gate with swaying giant red paper lantern (procedural canvas brushwork), five-story red pagoda with upturned blue-slate roofs & golden sōrin spire, Main Hall (Hondō) with sweeping curved roof, plinth, stairs, and lanterns.
    - **Shibuya Crossing**: scramble intersection with perimeter + diagonal X zebra stripes, asphalt road stubs, animated traffic light poles, procedural animated pixel-art billboards (Fuji sunset wave, steaming ramen bowl, equalizer, curved wraparound `109` tower), Hachiko bronze statue, and 108 pedestrians crossing in waves synced with black taxis and city buses.
    - **Imperial Palace**: battered ishigaki stone walls, rectangular turquoise moat (crisp `ShapeGeometry` with zero sawtooth edge), white-walled multi-tier keep + corner yagura turret with curved blue-slate roofs & gold ornaments, and twin-arch Nijubashi double bridge with bronze lamps.
    - **Rainbow Bridge**: white H-frame suspension towers, catenary main cables, vertical suspenders, double-level deck, glowing deck lamps, and traffic.
    - **Meiji Shrine**: monumental hinoki-wood & copper-capped Ō-Torii gate, dense emerald/cedar forest, stone approach path, and colorful sake barrel display (`kazaridaru`).
    - **Shinkansen**: articulated 7-car N700S bullet train (white with cobalt-blue stripes, sculpted aerodynamic nose, lit windows, pantographs) running along an elevated viaduct loop with T-piers and catenary portals around the entire island perimeter.
  - **Parks & Life**: Raked zen gravel garden (`karesansui`), winding stone paths, koi ponds with swimming koi and red arched `taiko-bashi` bridges, sakura / maple / clipped pine / cedar / bamboo groves, azalea shrubs, stone lanterns, 3 waving `koinobori` carp-streamer poles, 9 red vending machines along the Sumida riverbanks, 202 pedestrians (many with colorful umbrellas), 12 cyclists, 4 wooden `yakatabune` boats with window mullions and red lantern strings, 12 flapping red-crowned cranes & black crows, 280 falling cherry blossom petals, 3 red-and-white hot-air balloons, and puffy white voxel clouds.
- **[tokyo.mp4](file:///<this folder>/tokyo.mp4)** — 1080×1080, 30 fps, 12.0 s (360 frames), H.264 High, `yuv420p`, CRF 16, `-movflags +faststart`, no audio, no UI/text.
- **`stills/`** — 4 PNG frames extracted directly from `tokyo.mp4`: `tokyo_00s.png`, `tokyo_03s.png`, `tokyo_06s.png`, `tokyo_09s.png`.
- **`_capture/render.mjs`** — deterministic headless capture script driving Chromium on the RTX 5090 GPU via `playwright-core`.

## Key Techniques

- **Culled Voxel Mesher + Per-Vertex AO**: Single `Uint32Array` static terrain grid with hidden-face culling and 4-level MagicaVoxel-style corner ambient occlusion with diagonal flipping for artifact-free shading (`72,002` visible matte quad faces).
- **Sub-Voxel Instanced Batches**: `BoxBatch` (`InstancedMesh`) for razor-sharp lattices (Skytree, Tokyo Tower, Rainbow Bridge cables), curved stepped Japanese `kawara` roofs, sub-voxel sakura/maple foliage clusters, bamboo, lanterns, red bridges, balloons, and clouds.
- **Custom GLSL Shaders**: Deep cobalt-to-cerulean-to-cyan gradient sky dome (`fog: false`, generous `camera.far = 2200`), periodic animated turquoise water shader with sun glints, and multi-layered volumetric curved waterfall curtains dissolving into billowing mist cubes.
- **Lighting & Postprocessing**: Warm low late-morning directional sun (`4096×4096` `PCFSoftShadowMap`), cool sky hemisphere fill, back-left rim light, underside sky bounce, `ACESFilmicToneMapping`, multisampled `HalfFloatType` `EffectComposer` (`samples: 4`), and subtle `UnrealBloomPass` (`strength: 0.15, radius: 0.34, threshold: 0.90`).
- **Seamless Periodic Determinism**: With `?render=1`, `window.renderAt(t)` poses every object, shader, canvas billboard, traffic state machine, camera arc (`±24.5°` smooth sinusoidal orbit + gentle mid-loop zoom), and particle strictly from `phase = ((t % 12) + 12) % 12 / 12` using integer harmonics.

## Exact Render Command

```powershell
Set-Location "<this folder>"
node _capture/render.mjs --mode=video --size=2160 --outSize=1080 --crf=16
```

Internally pipes 360 supersampled `2160×2160` PNG screenshots into:

```text
ffmpeg -y -f image2pipe -vcodec png -framerate 30 -i - -vf scale=1080:1080:flags=lanczos -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 16 -preset slow -movflags +faststart -an tokyo.mp4
```

## Verification & Timings

- **GPU**: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **Final Video Render Time**: `99.0 s` (360 frames at `2160×2160` → `1080×1080` Lanczos + `libx264 -preset slow -crf 16`).
- **Total Session Build Time**: `~11 min 31 s` (`09:46:16` → `09:57:47`, including 2 full visual critique & polish passes across close-ups of every landmark).
- **ffprobe**: `h264 (High)`, `yuv420p`, `1080×1080`, `30/1 fps`, `360` frames, `12.000000 s`, `12,942,579 bytes` (`8,628,386 bps`), no audio.
- **Loop Seam Checks**:
  - `renderAt(0)` vs `renderAt(12)` PNG diff: `max = 1.0`, `mean = 3.14e-6` (virtually identical).
  - MP4 `frame 0` vs `frame 359` mean abs diff: `5.342` vs `frame 0` vs `frame 1` (`5.136`) → ratio `1.040` (smooth continuous motion across the loop wrap, motion active from frame 0).
  - MP4 `frame 0` vs `frame 90` (3 s) mean abs diff: `26.818`.
