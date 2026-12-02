# Snow Globe

[`prompt.md`](prompt.md) asks a coding agent for one self-contained three.js HTML page: an insanely detailed, cozy snow globe on a windowsill on a snowy winter night, with physics that feel real when it is turned upside down and shaken.

It asks for:
- **The globe:** thick glass full of water (IOR about 1.5 around 1.33), with Fresnel reflections, glints and refraction that slightly magnifies the village. An air bubble always rolls to the highest point. The base is carved walnut and brass, with a music-box key that slowly turns.
- **The village inside:** a timber-framed cottage, a chapel with a clock, snowy pines, a decorated Christmas tree, a frozen pond with two skaters, a footbridge, a lamppost, a snowman, a red steam train, a child with a sled, a fox, a reindeer, string lights and footprints. Everything is modelled in code and gently moving.
- **The room around it:** a windowsill with a knitted blanket, hot cocoa, a candle, books and pine cones. Behind it, a frosted window with snow falling under moonlight, firelight and fairy-light bokeh, all soft behind the sharp globe.
- **Physics:** 20,000+ flakes and some glitter suspended in liquid, with drag, tumbling, sloshing, and a swirling flow that dies down over several seconds. Flakes collide with the glass and the village and settle into drifts, and the next shake kicks them back up. Upside down, the snow piles against the dome.
- **Repeatable frames:** a seeded simulation with a fixed time step, so `window.renderAt(t)` gives the identical image for the same `t`.
- **Live mode:** drag to tilt and turn the globe and fling it to shake it. F flips it, S shakes it, R resets.
- **A video:** a silent, vertical 1080×1920, 60 fps, 20.0 s MP4 rendered frame by frame through `renderAt`: a calm opening, the lift and flip, shaking upside down, the return, and the snow settling.
- **Pure code:** three.js is the only dependency. No models, image textures, HDRIs or fonts.

The prompt has a `{{FOLDER}}` placeholder for the agent's output folder. The repo owner asked for an insanely detailed, cozy snow globe with physics when it is turned upside down and shaken, and left the details to a Claude Opus 5.5 session, which wrote this prompt.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="180" alt="Sonnet 5.6 (next), the final frame: a close view of the snow globe with the glowing cottage and chapel as the last flakes fall"> | Claude Code (T3 Code) | xhigh | 1 h 58 min | [video](generations/sonnet-5.6-next/snowglobe_share.mp4) · [html](generations/sonnet-5.6-next/snowglobe.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

Build time is wall-clock time from the agent's recorded start to its final notes. The generation's [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including what the label rests on.

**How the run was set up.**
- **Who started it:** a Claude Opus 5.5 session started the agent at the repo owner's request.
- **Check question:** the agent first answered the owner's short no-tools check question with "Anthropic".
- **The prompt:** the same agent then got `prompt.md` pasted into the message with its folder filled in. A short lead-in before it asked for the full quality bar and a recorded start time; the exact words are in `generation.json`. No instructions were sent during the build.
- **Other runs:** a Gemini 4 Neon session got the same prompt at the same time, but it stopped early and delivered no video. A GPT-6.2 Astra (Codex) run of the prompt started after this build had finished. Neither is in this repo.

## Sonnet 5.6 (next)

The film is 20.0 s at 1080×1920 and 60 fps, with no sound:
- **0–4 s:** a slow push-in on the globe on the sill, with snow drifting, the train circling and the candle flickering.
- **4–6.2 s:** the globe lifts and turns fully over, tipping toward the camera so the hanging village stays in view. The settled snow peels off the roofs.
- **Until 10 s:** three hard jolts upside down, and about 32,000 flakes swirl through the water.
- **10–12 s:** it turns upright and settles with a small bounce at 11.6 s, with the water still swirling.
- **12–20 s:** the snow calms while the camera pushes in toward the glowing cottage window. The last push-in crops the right side of the globe on purpose.

How it works, from the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md):
- **Refraction by moving geometry:** for spheres with a shared centre, a ray's closest-approach distance to the centre, times the refractive index, stays the same in every layer. So each village vertex solves, in the vertex shader, for where it would appear through the glass and water. That gives true ball-lens magnification with correct depth and antialiasing, instead of a screen-space distortion. Flakes refract only their centre, so they don't smear.
- **The glass:** the sphere is traced analytically. It has Schlick Fresnel, a slightly dispersed room cubemap behind the water, a faint second-surface reflection, the inner shell ring, and glints from the window, fire, fairy lights and candle.
- **The water:**
  - 30,500 flakes and 3,000 glitter flecks run on a fixed 120 Hz step in the globe's own frame.
  - Flakes sink at a size-dependent speed along gravity minus the globe's acceleration, so a jerk throws the snow.
  - The water's spin lags the globe's by 1.8 s, and a damped 1.55 Hz slosh drives a Hill spherical vortex.
  - 19 turbulence modes in three bands decay over 1.6–3.35 s. The flow is the curl of a potential that fades to zero at the glass, so no water flows through the wall.
- **Snow that settles:** each flake tumbles on its own axis. Collisions use the glass and a 112³ distance field of the village. A 58³ deposit grid builds drifts and piles on the dome, and per-flake thresholds make the snow peel off roofs as the globe turns.
- **Characters:** the skaters, child, fox and reindeer are smoothly blended distance-field shapes, meshed with surface nets.
- **Checks the agent ran:**
  - `tools/stats.js` counts the snow over the film: about 32,800 flakes afloat mid-shake and 6,800 at the end, with none outside the glass.
  - Every frame from 4 to 12 s was projected to check that the whole globe stays in frame. This caught a 12 px clip at 5.12 s, which it fixed.
  - `tools/verify.js` replays the simulation forwards, after rewinding and in a fresh tab. The simulation state is bit-identical every time.

In its final reply and notes, the agent gave these limits:
- Frames are byte-identical in most checks, but the first frame straight after a long rewind differs in 1–2 of 518,400 pixels by 1/255. The agent puts this down to GPU rounding.
- Reflections and the room seen through the globe come from a cubemap with flat stand-ins for the window and sill, not ray tracing.
- The pond doesn't reflect the village; its glints are painted into the ice.
- Collision shapes are simplified, so a flake can rest slightly inside or above a bough. The train and characters don't push the snow aside.
- The fox, the child with the sled and the footprints are only a few pixels tall in the wide shots.
- Live mode ran at about 55 fps at 1280×800 on the RTX 3090. On the PC's integrated AMD GPU, an earlier build managed 10–15 fps.

**Pure code:** the only URLs in `snowglobe.html` are three.js 0.180.0: the core module and two addons (`RoundedBoxGeometry` and `BufferGeometryUtils`). A check of the published copy found no `data:` URIs, base64 runs, model or texture loaders, large number tables or `Math.random` calls. The source is in [`src/`](generations/sonnet-5.6-next/src/): 17 hand-written modules and an HTML template, which [`tools/build.js`](generations/sonnet-5.6-next/tools/build.js) joins into `snowglobe.html`. That is about 5,800 lines (330 KB).

**Rebuild:** follow [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md). It needs Windows with Edge, Node and ffmpeg. Run `npm ci` in `tools/`, then `node tools/build.js` and `node tools/render.js video --ss 2 --crf 17 --out snowglobe.mp4` from the generation folder. Before publishing, a clean copy of the uploaded files rebuilt `snowglobe.html` byte for byte. The five stills match frames of the agent's master MP4 pixel for pixel. The video was not re-rendered for that check.

The repo has `snowglobe_share.mp4`: the agent's video re-encoded at about 32 Mbit/s to fit GitHub's 100 MB limit (SSIM 0.981 against the master). The agent's 114.5 MB master, `snowglobe.mp4`, is left out, and the render command above rebuilds it.
