# The Zipper: team interface

One HTML file, one WebGL2 renderer, six real worlds nested in one space, one camera with no cuts. Read the brief first: `D:\demos\_prompts\the-zipper.md`. **The bar, quoted:** *"any frame, paused at full size, could pass for a still from a feature film"* and *"extremely detailed, extremely photoreal, and made with obvious care"*. Rejected before: "stylized 3D", block buildings with repeated windows, mannequin people, flat untextured ground, visible copies, popcorn clouds, murky colour. No text, letters, numbers or invented scripts anywhere.

## Who owns what
| Owner | Files | World |
|---|---|---|
| **lead** | `src/engine/*`, `src/zip/*`, `src/film/*`, `src/live/*`, `src/main.js`, `src/shell.html`, `tools/*`, `src/worlds/w0_*.js`, `src/worlds/manhattan/*`, `src/worlds/child/*`, `TEAM.md`, `NOTES.md` | engine, zipper + cloth, Manhattan, child, camera, render |
| **reef** (helper A) | `src/worlds/w1_ocean.js`, `w2_desert.js`, `w3_city.js`, `src/worlds/{ocean,desert,city}/*`, `law/ocean.md`, `law/desert.md`, `law/city.md` | 1 coral ocean, 2 desert, 3 neon city |
| **falls** (helper B) | `src/worlds/w4_jungle.js`, `w5_ice.js`, `src/worlds/{jungle,ice}/*`, `src/sound/*`, `audio_report/*`, `law/jungle.md`, `law/ice.md` | 4 jungle, 5 frozen lake, the whole soundtrack |

Touch only your own files. Engine wishes or bugs: append a short entry to `REQUESTS.md` (what, why, the smallest API that would do) and work around it meanwhile; the lead reads it often. Engine changes will only ever be additive. Keep scratch output in `.work/`.

## Units, axes, time
- Every world has its own frame: **metres, +Y up, right handed, the camera generally travels toward -Z**. Real sizes always.
- Film time `t` is 0..40 s. **Everything you animate is a pure function of t** (or of the slider position `W.zip.s`). No `Math.random`, no `Date`, no state carried between frames. Randomness comes from `rng(seed)`; use seeds `id*1000 + n`.
- Worlds are nested by uniform similarity transforms (`src/film/ifaces.js`): a different scale per world is invisible to a pinhole camera. `CROSS[i]` is when the camera passes from world i to i+1: 5.6, 11.6, 17.0, 22.7, 28.2, 33.9 s.
- The next world is visible *through* the opening long before the camera enters it (see `from` in `ifaces.js`). **What your world looks like from inside the previous one is half of its job**: check it with both worlds built.

**Entering the ocean (changed 15:48):** 1 ocean metre = 80 Manhattan metres. From the rooftop the eye sits at ocean coordinates (0, 2.5, 50), looking toward -Z through an opening whose lower end is near the sea floor and whose top reaches y = 26; the camera crosses at (0, 17, 16). Keep the water surface at y = 26 to 28. The ocean is also drawn at the very end of the film, behind the new sky: there its `t` runs from -1.12 to 0, so make it a smooth function of t from -1.2 to 12.

**Leaving the ice (15:55).** The ice world is the inside of the jacket: ice +Y = into the jacket, ice -Y = out, ice -Z = down the jacket front, 100 ice metres = 1 jacket metre. The lining / underside of the ice sheet **is the jacket's own yellow quilted nylon** (same look as `src/worlds/child/*`: golden yellow vec3(.875,.485,.022), horizontal baffles 6 cm = 6 ice metres apart along Z, sewn seams, soft sheen). The camera sinks through the slit at 33.9 s looking forward along -Z and a little down, keeps sinking, then pitches up so that it looks back at the jacket from outside. From 33.9 to 37.2 s the ice world is **still drawn, seen from below through the open jacket** (its own hole is not marked then): so the aurora, peaks and lake must look good from under the ice looking up (+Y) through the open slit, and its light falls on the child's face and mittens.

## A world module
`src/worlds/wN_name.js` exports `async create(E)` and returns a `World`. It currently returns a placeholder: replace it piece by piece, always keep it running.
```js
const W = E.world({ id, name, near, far, shadowDepth, shadowR:[r0,r1,r2], visR, ao:{radius, strength},
  sun:{ dir:[x,y,z] /*toward the sun*/, color:[r,g,b] /*illuminance, ~8..14 for a full sun*/, size:.012 /*rad*/, off:false },
  common: `GLSL visible in every shader of this world (sky, air, materials, volume)`, uniformDecl, uniforms,
  sky:  `vec3 sky(vec3 d){...}`,                    // radiance of everything at infinity; also the image based light. include lower hemisphere colour
  air:  `void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){...}`, // aerial perspective / water absorption over d metres. airOD(ro,rd,d,y0,H) helps
  light:`void extraLight(Surf s,inout vec3 dif,inout vec3 spc){...}`,   // optional: many small lights. litDir(s,L,E,shadow,dif,spc) adds one light
  portalPattern:`vec3 portalPattern(vec3 p,vec3 n){...}`,              // optional: caustics etc. on the light coming through the opening
});
W.volume = { glsl:`vec4 medium(vec3 p,vec3 rd,float t){ return vec4(inscatterPerMetre, extinctionPerMetre); }`, steps, maxDist, dist:'a*a', bounds:'t0=..;t1=..;', when:t=>true }; // optional ray-marched medium (sunShadow(p,n,gl_FragCoord.xy) and portalE(p,n,Lm) work inside)
W.mirror = t => ({ n:[0,1,0], d:0, res:.5 });  // optional planar reflection (wet street, ice). Read it in a material: define MIRROR and write vec3 mirrorSpec(Surf s, vec3 envSpecular, vec3 F){ vec2 uv=gl_FragCoord.xy*uMirP.yz + s.N.xz*k; return textureLod(uMir,uv,lod).rgb*F; }
W.portal = t => ({ strips: W.zip.strips(8,(u,s)=>openingWidthAt(u)), color:[r,g,b], near, far, offset }); // light of the NEXT world falling on this one through the opening, shaped and shadowed by it
W.glow = [r,g,b];        // average radiance your world sends back through its own entry opening (the previous world uses it)
W.shadowFocus = (t,cam)=>[{c:[x,y,z], r, near, far}, ...up to 3]; W.visFocus = (t,cam)=>({c, r}); // where the sun cascades / sky-occlusion map look (local metres). Make them tight.
W.cam = [{ t, p:[x,y,z], look:[x,y,z] /*or dir*/, up, roll, fov /*vertical deg*/, focus /*m*/, f /*f-stop*/ }, ...]; // camera keys while inside this world. Tune them; keep the key at your CROSS time on the iface point. The lead has the last word on the camera.
W.update = (t, ctx) => {...};  W.bake = () => W.zip.bake();  W.buildEnv();   // call buildEnv() once after creating, again if the sky changes a lot
```
### Materials and meshes
```js
const m = W.material({ name, instanced:true, attribs:'in vec4 iA;', varyings:['vec3 vC','flat float vId'], uniforms:{}, uniformDecl:'uniform float uX;', common:'GLSL', defines:{MIRROR:1},
  vert:`void vert(inout vec3 p,inout vec3 n){ p=instP(p); n=instN(n); /* p,n leave as world metres */ zipWarp(p,n,iA.xy); }`,
  surf:`void surf(inout Surf s,vec2 uv){ s.albedo=...; s.rough=...; ... }`,   // see struct Surf in src/engine/glsl.js: albedo rough metal spec emit ao sheen trans sss coat ...
  cut:`bool cut(vec2 uv){ return false; }`, shadow:true, side:'front',       // alpha test; never use blended billboards for solid things
  transparent:true, additive:false, alpha:`float alphaOut(Surf s,vec2 uv){...}` }); // glass, spray, smoke. uDist holds scene distance (a, negative inside an opening) for soft particles
W.add({ geometry, material:m, bounds:[x,y,z,r], shadow:true, mirror:true, order:0 });
```
`vert` also runs in the shadow passes (`#ifdef DEPTH_PASS`). `gFace` is -1 on the back side. Helpers in `src/engine/util.js`: `rng, noise3, fbm, curve, smooth, Inst + instanced (iM0..2 matrices, extra vec4 attributes), merge, gridSurface, tube, rbox, tidy`. In `src/engine/glsl.js`: hashes, gradient/value/worley noise, `tn()`/`tfbm()` (cheap 3D texture noise), `bumpN(N,P,height,k)`, `srgb()`, `hsv()`. `E.bake2D({w,h,glsl})` bakes a texture on the GPU. At most **16 samplers per stage** (8 to 9 are used by the engine), so keep to 3 or 4 of your own.

Film frames are the average of N sub-frames: each one re-jitters time (real motion blur), lens (real depth of field), pixel, sun disc, one random sky direction (true shadowed sky light) and the point on the opening that casts portal shadows. So noise and stochastic tricks converge in film mode: use `uJit.xy`, `ign(gl_FragCoord.xy)`.

### The zipper: `src/zip/zip.js`
`new Zip(E, W, {name, L, V, rest:(u,v)=>[x,y,z], flip, s:t=>u, t0, t1, tooth, slider, sim})` then `.build({sheet, lining, tooth, slider, ...})`.
- Sheet coordinates: `u` metres along the zipper (opens from u=0), `v` metres across (- left, + right). `rest(u,v)` is the undeformed surface. `s(t)` is the slider position; everything with u < s is open. `t0..t1` is the film time the cloth solver covers.
- `sheet` / `lining` / `tooth` / `slider` are GLSL bodies acting on `s` (Surf) with `uv`=(u,v) metres and `rest` (undeformed position) for the sheet, `o` (object space) and `id` for teeth and slider.
- The solver is a real mass-spring cloth (GPU, 16 sub-steps per 1/60 s). Shape its behaviour with `sim:{ g, K, Kb, damp, drag, force:'GLSL body returning acceleration from x,v,r,uv,t', collide }`.
- **Whatever stands on the sheet goes with it:** call `zipWarp(p, n, uvOfItsBase)` in `vert` with p,n in undeformed world metres. Things on the sheet must use this, so coral tilts, buildings lean, sand slides.
- `W.zip.slider(s,t)` gives the slider pose on the CPU (`m` Matrix4, `pull` Matrix4, `p`,`x`,`y`,`z`). **Whatever hauls the pull (octopus, rope, train, macaws, dogs) is posed from `W.zip.s`, not from t**, so it follows the hand in explore mode. Give the pull its pose with the `pull:(t,m)=>Matrix4` option (slider space, see `pullHang`).
- The opening is marked with an invisible "hole" mesh; the next world shows only through it.
- The lead is still refining teeth, slider, tape, hem, stitches and solver. The interface above stays.

### Spills
What falls from world i **into** world i+1 is drawn by world i+1 (it falls through that world's air and light): sea into the desert, sand into the neon rain, rain into the jungle, petals and leaves onto the ice. What slides along the sheet to the edge is drawn by the sheet's own world. Real gravity (9.81 m/s2) and drag, as stateless functions of t and of the opening.

## Colour plan (linear radiance is pre-exposed: exposure 1 everywhere; diffuse white in full sun lands near 2..4)
Every 6th frame needs **at least 3 of the 12 hue bins (30 degrees)** holding 3% of pixels each (S >= .35, V >= .25), at least 4 before t = 5 s, and mean V >= .25 (.30 before 5 s). Aim for 5 and bright.
| World | Key | Accents |
|---|---|---|
| 0 Manhattan | gold sun, rose and blue sky | yellow jacket, red mitten, teal ocean light |
| 1 ocean | turquoise to ultramarine water | orange and violet fish, pink, lime and red coral, gold from below |
| 2 desert | rose and gold dunes, violet sky | teal and scarlet balloon, blue tea-tree shadows, magenta/cyan neon from below |
| 3 city | wet blue-black, stacked neon in magenta, cyan, amber, green | warm train windows, coloured umbrellas, green jungle light from below |
| 4 jungle | emerald, jade, white water | scarlet macaws, orchids, blue morphos, a full rainbow, aurora green through the falls |
| 5 ice | ultramarine ice, green and magenta aurora | red and orange harnesses and sled, warm gold from below |

Tone mapping is AgX with a saturated, contrasty look (set in `post.js`, changed at 15:40: power 1.5, saturation 1.62): give it clean colours and real contrast.

## Performance budget (RTX 3090 shared by three builds)
- Live, 1080x1350, one sub-frame: **your world alone under 9 ms**, any two visible worlds under 20 ms. Film sub-frame at 1620x2025 under 60 ms. Never anything near 1 s in one submission.
- Per world: under about 3 M triangles in the camera's view (shadow passes multiply it), under 700 MB of VRAM, under 2 s of JS at load, under about 20 materials. Use instancing, LOD by distance chosen per instance on the CPU at load (the camera path is known), chunk culling through `bounds`. Only what the camera sees needs full detail.
- Samplers, loops and noise octaves cost: bake what you can with `E.bake2D`, scale octaves with distance.

## Tools (run every GPU command through the queue, with your own role name)
```
node D:/demos/_gpu/turn.mjs --name the-zipper-<role> -- node tools/shot.mjs --role <role> --only 1 --t 7,8.5,10 --w 540 --subs 6 --out reef
   --only 1,2        build just these worlds for real, the rest stay cheap stand-ins
   --cam "1;px,py,pz;lx,ly,lz;fov"   free camera in world 1 (several separated by |)   --solo  draw only that world
   --cam "s1;.5,1,-1;0,0,0;40"    camera relative to world 1's slider (X across, Y out of the sheet, Z closed side)
   --w 1080 --ss 1.5 --subs 24       full film quality      --js "code"   run code in the page first (window.Z = {E,F,worlds,THREE})
node D:/demos/_gpu/turn.mjs --name the-zipper-<role> -- node tools/perf.mjs --role <role> --only 1 --t 7,8,9,10,11
```
Stills land in `.work/shots/<role>/`. Look at them at full size, wide and close. Batch several times and cameras in one run: the queue is shared by three films.

## What each agent built
Three agents, all Claude Opus 5.5. The two helpers started no agents of their own. Both helpers handed in and stopped on 20 December at 20:27 (`HANDOFF_reef.md`, `HANDOFF_falls.md`); from then on the lead did everything alone: the end of pass 4, pass 5, the full-quality render, the live page's speed and the delivery checks.

**lead**
- Engine (`src/engine`): materials, G-buffer, sun and sky shadows, light through the openings, ray-marched air, tone mapping, film accumulation, live averaging over time, levels of detail.
- Zipper (`src/zip`): teeth, slider, tape, stitches, hem, the cloth solver on the GPU, the teeth check (`tools/teeth.mjs`).
- Film (`src/film`): how the worlds are nested, the camera and the crossings. Live page (`src/live`): play, sound, explore mode.
- Manhattan (`w0_manhattan.js`, `manhattan/`): the city, the sky cloth, the pouring sea, pigeons, streets, rooftop. The child (`child/`): body, jacket with its own working zipper, hood, fur, scarf, mittens, face, pose.
- Render, measuring and checking tools (`tools/`), the notes, every final render.

**reef**
- Coral ocean (`w1_ocean.js`, `ocean/`): reef, fish, manta, octopus with eight arms on the pull, caustics, sea water falling on.
- Desert (`w2_desert.js`, `desert/`): dunes, bone teeth, caravans, hot air balloon on the pull, sand that runs to the edge.
- Neon city (`w3_city.js`, `city/`): street, signs without writing, elevated train on the pull, cars, people under umbrellas, wet ground, rain, roofs.
- `law/ocean.md`, `law/desert.md`, `law/city.md`, and a critique of the parts it did not build.

**falls**
- Jungle (`w4_jungle.js`, `jungle/`): gorge, waterfall, rainbow, forty macaws on the pull, jade teeth, canopy.
- Frozen lake (`w5_ice.js`, `ice/`): ice, peaks, aurora, dog team and sled on the pull, quilted lining.
- The whole soundtrack (`src/sound`) and `audio_report/`.
- `law/jungle.md`, `law/ice.md`, and a critique of the parts it did not build.

## Explore mode contract (live page, key E)
In explore mode the visitor drags the slider of any world. Your world then gets:
* `W.zip.live === true`, `W.zip.sLive` = the slider position under the hand (cloth, teeth, slider and pull follow by themselves).
* `W.update(t, ctx)` with **t = the film time at which the film's slider stands where the visitor's slider stands** (the inverse of your `s(t)`), so the octopus, balloon, train, birds and dogs stay attached to the slider when it is dragged back and forth, and the spill is as strong as it was at that moment of the film. `t` stands still when the hand stands still.
* `ctx.clock` = seconds since explore mode began. The shader uniform `uTime` is always `t + clock` there (and exactly the film time in the film).
So: everything that depends on the slider uses `t`; everything that must stay alive (fish, kelp, water, flames, rain, snow, leaves, flags, running legs if you like) uses `uTime` in shaders or `t + (ctx.clock || 0)` in JS. The film itself must not change (clock is 0 there, always).
* `W.portal(t)` must work for any slider position between 0 and L.
