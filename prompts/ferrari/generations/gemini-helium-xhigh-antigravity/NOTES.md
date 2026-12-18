# Ferrari Berlinetta — Maranello Studio Showcase

## Deliverables
- `ferrari.html` — Single self-contained interactive showroom & deterministic render file (only external dependency: `three@0.170.0` + `examples/jsm` addons via jsdelivr import map; zero external models, textures, HDRIs, or fonts).
- `ferrari.mp4` — 30.00 s, 1080×1080, 60 fps (1800 frames), H.264 High profile (`yuv420p`, CRF 16, `-movflags +faststart`, no audio), 28,409,584 bytes (27.09 MB).
- `stills/` — 6 PNG frames extracted directly from `ferrari.mp4`:
  1. `01_hero_exterior.png` (1.2 s)
  2. `02_headlight_macro.png` (4.8 s)
  3. `03_wheel_caliper_macro.png` (6.6 s)
  4. `04_engine_bay.png` (10.6 s)
  5. `05_interior_cockpit.png` (19.0 s)
  6. `06_rear_diffuser_taillights.png` (13.8 s)
- `capture.mjs` — Deterministic headless Chromium (Microsoft Edge + RTX 5090 D3D11 WebGL2) capture pipeline.

## What Was Built
- **Exterior (built to metre scale, 2.60 m wheelbase)**: Continuous parametric lofted body shell (`sideSkinX`, `hoodY`, `deckCenterY`, `shoulderX`) with polar-arch fender cutouts (razor-smooth circular wheel arches with rolled inner flanges), sculpted S-duct hood valley, recessed front cooling mouth with vertical aero dividers and carbon splitter, slim twin-blade LED DRL/projector headlights, concave door aero scallops leading into recessed side intakes with honeycomb intercoolers and carbon splitter vanes, one-piece black helmet-visor A-pillar/roof-rail greenhouse, flying buttresses flanking a crystal-clear rear glass deck, integrated ducktail lip, quad recessed crimson LED halo taillights, twin high-mounted heat-blued titanium exhaust cannons, 7-strake gloss carbon diffuser with F1 rain light, forged 5-twin-spoke star wheels with cross-drilled carbon-ceramic rotors, Giallo Modena curved monobloc calipers, Michelin-style treaded/embossed tires, and stylized yellow crest emblems.
- **Engine Bay**: Matte carbon tub, twin deep Rosso crinkle-finish intake plenums with machined aluminum ribs and hex fasteners, central carbon airbox with billet clamps, braided stainless hoses with anodized red/blue AN fittings, titanium-blue turbo heat shields, carbon X-brace with titanium bolts, and warm recessed showcase LED strips.
- **Interior**: Driver-focused cockpit with closed front firewall, contoured leather & carbon dashboard with red contrast stitching, unobstructed curved-style digital instrument binnacle (animated CanvasTexture featuring central yellow tachometer, live RPM needle, speed, gear, turbo boost, temps, tire telemetry), flat-bottom carbon/perforated-leather steering wheel with animated 5-LED shift lights, red Manettino dial, glowing red start/stop button, carbon paddle shifters, floating carbon bridge console with brushed aluminum `R / AUTO / M / LAUNCH` gated toggles, slim passenger OLED display strip, circular turbine vents, Rosso/Nero perforated bucket seats with carbon shells and woven red belts, door cards with ambient red LED piping, drilled aluminum pedals, Alcantara headliner, and rear-view mirror.
- **Interactive Showroom**: Orbit/zoom camera, Exterior / Interior / Engine Bay / Cinematic view buttons (`1`–`4`), Lights toggle (`L`), and 5 Ferrari paint finishes (Rosso Corsa default, Giallo Modena, Nero Daytona, Blu Tour de France, Grigio Silverstone).

## Key Rendering Techniques
- **All-procedural CanvasTexture PBR**: metallic paint micro-flake normal map, 2×2 diagonal twill carbon weave (albedo + normal + roughness), pebbled & perforated leather, Alcantara, crinkle red engine coat, braided stainless steel, asymmetric tire tread & embossed sidewalls, cross-drilled carbon-ceramic rotor, honeycomb mesh, brushed aluminum gate plate, floor roughness, contact shadow AO, and animated gauge/passenger OLED textures.
- **Maranello Dark Studio**: custom HDR `PMREMGenerator` environment scene of overhead and lateral gradient softbox ribbons (negative-fill dark cyclorama for liquid-metal strip reflections), real-time planar Fresnel-attenuated `Reflector` floor blended over textured dark floor with cached 4096×4096 `PCFSoftShadowMap` shadows.
- **Post-Processing**: `EffectComposer` with 4× MSAA `HalfFloatType` render target, `AgXToneMapping`, high-threshold `UnrealBloomPass` (threshold 2.05 so only HDR emissive LEDs bloom), subtle contrast/split-tone grade, macro edge softness, vignette, and deterministic 35 mm film grain.
- **Iterative visual refinement**: 4 diagnostic inspection passes caught and fixed front bumper/grille protrusion, wheel-well liner hang-down, side intake recessed box clipping, door-card bleed-through, front firewall protrusion above cowl, instrument cluster/bezel clipping, gated switch orientation, floor light leak, and hero framing.

## Render Command & Timing
- GPU: `NVIDIA GeForce RTX 5090` via ANGLE Direct3D11 WebGL2 (`msedge.exe` headless, `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --enable-webgl`).
- Command: `node capture.mjs --render --w=2160`
  - Renders `ferrari.html?render=1&w=2160&h=2160` deterministically via `window.renderFrame(i / 60)`.
  - Hardware-downscales 2160×2160 → 1080×1080 (`imageSmoothingQuality = 'high'`) and streams raw RGBA directly into `ffmpeg` (`libx264 -profile:v high -level:v 4.2 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart -an`).
- Optimization note: switching `renderer.shadowMap.autoUpdate = false` (single cached 4096×4096 shadow pass) and GPU 2× supersample downscaling lifted throughput from ~1.1 fps to **~3.9 fps** steady state.
- Total final render time: **457.5 s (7 min 37.5 s)** for all 1,800 frames.
