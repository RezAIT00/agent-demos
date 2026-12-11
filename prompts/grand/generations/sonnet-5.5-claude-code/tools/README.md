# Grand tools and renderer (owner: render helper)

Ready to use: `build.mjs`, `shot.mjs`, the renderer, the material library, a test scene.
One headless browser at a time on this laptop: always go through `tools/shot.mjs` (it locks).

## Build

```
node tools/build.mjs                       # grand.html with every area that exists
node tools/build.mjs --modules city --out scratch/city/city.html
node tools/build.mjs --test                # render test scene instead of the areas
node tools/build.mjs --strict              # final build: a broken or failing area is an error
```

A file that does not compile is left out with a warning, so one half-written area blocks nobody.
`import src from './x.js?worker'` gives a bundled worker or AudioWorklet source as a string.

## Shot

```
node tools/shot.mjs --modules instrument --out scratch/piano/shots --t 0,2 --samples 16 --size 810x1012
node tools/shot.mjs --t 0 --cam 120,80,160,0,30,0,40,2.8     # x,y,z, tx,ty,tz, focalMM, fNumber[, focus, lensScale]
node tools/shot.mjs --test --query view=close                # views: hero wide close street strings hall
node tools/shot.mjs --help
```

It waits for the browser lock, refuses software WebGL, prints page errors, time per frame,
triangles per sample and a hash of each PNG. Use `--samples 8..16` and half size while working;
64 samples at 1620x2025 is the film setting (about 1.1 s a frame on the laptop for the test scene).

## The page with `?render=1` (capture contract)

Query: `w`, `h` (default 1620 x 2025), `samples` (64), `q=film|live`.

| call | result |
| --- | --- |
| `window.ready` | promise: built, shaders compiled |
| `window.renderAt(t)` | promise: frame at film time `t` drawn (GPU finished). Same `t`, same bytes |
| `window.grabFrame()` | promise of a `Uint8Array`, **top-down RGBA**, w*h*4, reused by the next call. POST it as binary |
| `window.grabFramePNG(scale?)` | PNG data URL (slower; for stills) |
| `window.renderAudio()` | only if `src/audio/index.js` exports `renderAudio(ctx)`; passes its result through |
| `window.setDebugCamera(pose or null)` | `{position, target, focalLength, fNumber, focusDistance, lensScale}` |

Library use from another tool:
`import { acquireBrowserLock, acquireLock, launchChrome, serveFiles, serveThreeLocally, assertRealGPU } from './shot.mjs'`.

## Writing an area (`src/<area>/index.js`)

```js
export async function create(ctx) { return { group, update(state) {} }; }
```

`ctx`: `THREE, renderer, scene, quality ('film'|'live'), materials, textures, lights, mirrors, env,
uniforms {uT,uTau,uRate,uFrame,uOrigin,uViewport,uPixelAngle}, rng(name), constants, scale, layout,
score, time, physics, kinematics, stringState, piano`.

`state` (every sub-sample, 64+ per frame): `t, tau, rate, frame, camera {position, quaternion, fov,
focalLength, fNumber, focusDistance, lensScale}, origin, focusPoint, viewDistance, quality`.
`kinematics.update(tau)` and `stringState.update(tau)` have **already been called**: just read them.

Rules that keep the picture right:

- Put everything in your `group`, in world coordinates. The harness moves it by the floating origin.
  Anything added to `ctx.scene` directly is not shifted.
- `update` must be a pure function of `state` (no clocks, no accumulation, no `Math.random`).
- Use `MeshStandardMaterial` / `MeshPhysicalMaterial` (library or your own). Move vertices with
  `ctx.materials.animate` so shadows follow. Meshes cast and receive shadows by default; opt out
  with `mesh.userData.castShadow = false`.
- Vertex-animated or shader-placed meshes: set `frustumCulled = false` or give a correct bounding
  sphere. Chunk big instanced sets spatially so culling works.
- A custom `ShaderMaterial` needs: three's logdepthbuf chunks, fog chunks (`fog: true` and fog
  uniforms), `clipping: true` with clipping chunks (the lid mirror), and a `customDepthMaterial`
  if it should cast shadows.
- Do not create directional or hemisphere lights, and never toggle a light's `visible`
  (it recompiles every shader). Set `intensity = 0` instead.
- `live` quality: far fewer instances, coarser geometry (40 fps floor; the test scene, 9M
  triangles over all passes, runs at about 100 fps, so budget accordingly).
- Film cost is about 6 geometry passes per sample (4 shadow cascades, lid mirror, main) times 64.
  Keep each area near 1M triangles in view, drop `castShadow` on sub-pixel detail, and hide or
  thin what the camera cannot resolve (`state.viewDistance`).

### Materials: `ctx.materials.get(name, variant?, overrides?)`

All are procedural (no UVs, no textures) unless marked. Same arguments give the same shared object.

| name | variants | notes |
| --- | --- | --- |
| `gilt` | plate, bright, bolt, bronze | gold paint over sand-cast iron; `uDust` |
| `steel` | wire, nickel, dark, worn | **uv.x = length along the wire in units, uv.y = 0..1 around** |
| `copperWinding` | bright, aged | **same wire uv**; `uPitch` (units per turn, 1.2), `uDepth` |
| `brass` | polished, old | `uVerdigris` |
| `spruce` | soundboard, rib | quarter-sawn; `uGrain` [x,z], `uSpacing`, `uBoard` |
| `hardwood` | maple, beech, walnut, mahogany, rosewood, bare, stage | `uAxis` grain direction, `uPlank` |
| `felt` | white, red, green, blue, teal, saffron, hammer, instanced | `uNeedle` 0..1 needle holes (hammer) |
| `redCloth` | | action bushings and punchings |
| `lacquer` | satin | black polyester |
| `plaster` | coral teal saffron lilac mint rose sky cream terracotta indigo butter sage, instanced | |
| `paint` | same colours, black, instanced | woodwork, doors, rails |
| `roofTile` | terracotta slate green blue ochre plum, instanced | tiles follow the slope by normal; `uTile` [w,h] |
| `windowGlass` | dim, bright, dark | **uv 0..1 per pane**; lit rooms, curtains; `uLit`, `uGlow`; colour = frame |
| `lantern` | amber red pink teal gold white green violet, instanced | emissive; `uGlow`; pair with `lights.addGlow` |
| `awning` | a0..a6 | **stripes along uv.x**; `uStripes`, `uColor2` |
| `cloth`, `skin`, `hair` | instanced (any `#rrggbb` works as variant) | citizens |
| `graphite` | | bridge caps |
| `ivory` | ebony | keys |
| `stone` | rose, blue, dust | cobbles; `dust` for dust boulders |
| `foliage` | dark, flower, flowerGold, instanced | leaves |

`overrides`: `{color, roughness, metalness, clearcoat, envMapIntensity, side:'double', u...}`.
Colours are `'#rrggbb'` (sRGB) or `[r,g,b]` (linear).
For per-instance colour use the `instanced` variant (white) with
`ctx.materials.instanceColors(mesh, ctx.materials.palette.houses, rng, jitter)`.
Palettes: `houses, awnings, lanterns, clothing, skin, hair, felt`.
Patterns are anchored to the mesh and offset per instance, so instances never look identical.

### Vertex animation

```js
ctx.materials.animate(mesh, {
  key: 'citizen-walk',            // one per distinct GLSL
  uniforms: { uTau: ctx.uniforms.uTau },
  pars: `uniform float uTau; attribute float aPhase;`,
  position: `transformed.y += 0.05 * sin(uTau * 6.0 + aPhase);`,  // edits `transformed`
  normal: ``,                     // optional, edits `objectNormal` (main pass only)
});
```
Sets `mesh.material` (a clone with your code) and `mesh.customDepthMaterial`. The depth shader has
no `objectNormal`; use the `normal` attribute inside `position` if needed.
For geometry placed by the shader (strings, anything riding them) set `grandUv = vec2(lengthAlong,
around)` and `grandAnchor = transformed` in `position`, so wire materials and patterns follow.
Full working example: `realStrings()` at the end of `src/render/testscene.js`. `fragmentPars` and
`fragment` (runs just before lighting; `diffuseColor`, `roughnessFactor`, `totalEmissiveRadiance`)
are optional.

### Light

- `ctx.lights.addGlow({position:[x,y,z], color, intensity, radius})`: warm light a lantern or window
  throws on the city around it (static, build time, thousands are fine; covers the piano area).
- `ctx.lights.addSpot({position, target, color, intensity, angle, penumbra, castShadow})`: stage
  spot without distance falloff (world coordinates). Build time only.
- `ctx.lights.addBeam({position, target, angle, color, intensity})`: visible shaft in the haze
  (about 0.3 reads well in the hall). Up to 8; change `.intensity` any time.
- `ctx.lights.setKey({direction, color, intensity, angle})`, and `ctx.lights.settings`
  (`skyGain, bounceColor, bounceIntensity, pool`). `pool` is the stage-light falloff on the floor
  around the piano: `{x, z, inner, outer, dim}`.
- The sun comes from +X (the open side of the lid), 33 degrees up; the blue moon from -Z/+X.
  Anything hung over +X will shade the city.

### Lid mirror

`ctx.mirrors.attach(lidMesh, { normal: [0,-1,0], point: [0,0,0], reflectivity: 0.3 })` replaces the
mesh material with black mirror lacquer. `normal`/`point` are local and describe the reflecting face.
Use it for large flat faces only.

### Environment and textures

`ctx.env.setBackgroundVisible(bool)`, `setBackgroundGain(k)`. `ctx.textures.noise(size, seed)`,
`.canvas(w, h, draw)`, `.shader(w, h, glsl, uniforms)`.

## Camera path (storyboard / director)

The harness uses `cameraAt(t)` from `src/film/camera.js`, else `src/film/storyboard.js` (or its
`keyframes`). Fields: `position, target, focalLength, fNumber, focusDistance, lensScale`; optional
`up, roll, exposure (multiplier), haze (fog density per unit), grade`. Export `SENSOR.height` (mm,
default 36). `export const grade = {...}` sets the look for the whole film:
`tonemap ('agx'|'aces'), exposure, saturation, contrast, lift, warmth [r,g,b], bloom, vignette,
aberration, grain` (defaults in `src/render/post.js`).

Aperture is real: `focalLength / fNumber / 2` mm of the camera's own world, so in the city
(`lensScale` 1) depth of field is deep; blur shows on near subjects with long lenses, and in the hall
(`lensScale` 1000). Shadows follow `focusDistance`: point it at the subject.

## Live page (`src/live/index.js`)

```js
export function start(app) {}   // app: { mods, areas, build, createHarness(options), renderAudio(ctx) or null }
```
`const harness = await app.createHarness({ canvas, width: 1080, height: 1350 })`, then
`harness.renderLive({ t, tau?, rate?, camera? })` once per animation frame (`tau` and `rate`
default to the film's time map; `camera` takes the storyboard's fields). Resolution scales itself
to hold the frame rate; `harness.setResolutionScale(s, {automatic})`, `setSize(w, h)`,
`harness.ctx` (piano, kinematics, layout), `harness.camera` (for ray picking: positions are relative
to `harness.ctx.uniforms.uOrigin`). Without `src/live` a minimal play button player is built in.
