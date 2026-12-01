# Worlds Within Worlds

[`prompt.md`](prompt.md) asks a coding agent for one self-contained three.js HTML page: a single unbroken 40-second camera journey through five glass globes nested inside one another. Each globe holds a living society, and each society holds the next globe, which is more primitive than the one around it:
1. **The far future:** the showpiece, with antigravity towers, hard-light bridges, a miniature star in containment rings, hover traffic, a space elevator, holograms, matter fabrication and a teleport gate. Its globe floats in a museum plaza, where people study their ancestors.
2. **The modern day:** its globe is a glass monument in the central park.
3. **The industrial age, about 1890:** its globe stands in a world's-fair exhibition hall.
4. **The medieval age:** its globe is a crystal orb in the castle's astronomer's tower.
5. **The Stone Age:** the end of the line, with no globe.

It also asks for:
- **No cuts:** the camera dives through each globe's glass, sweeps through the world inside and finds the next globe.
- **Separate coordinate spaces:** each world gets its own and the camera is re-based at every glass crossing, because a single space breaks down at these scale ratios.
- **Pure code:** three.js is the only dependency. No images, models, HDRIs, fonts, base64 blobs or baked data.
- **Live mode:** the page plays the journey live, and you can scrub it, look around and pause.
- **Repeatable frames:** `window.renderAt(t)` gives the identical image for the same `t`.
- **A video:** a 1920×1080, 60 fps, 40.0 s MP4 rendered frame by frame through `renderAt`.

The prompt has a `{{FOLDER}}` placeholder for the agent's output folder. The repo owner described the idea, a society inside a globe inside a society, each one more primitive. A Claude Opus 5.5 session wrote it up as this prompt.

> **Sound:** the prompt asks for a silent video, and the agent's master is silent. The video in this repo has a lofi track added afterwards by the publishing session, not by the agent: [*Vanilla Lofi Beat*](https://freesound.org/people/Seth_Makes_Sounds/sounds/691510/) by Seth_Makes_Sounds, CC0. Details are in [`generation.json`](generations/sonnet-5.6-next/generation.json).

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/thumbnail.png" width="260" alt="Sonnet 5.6 (next), the far-future city under an aurora with a contained star at its heart"> | Claude Code (T3 Code) | xhigh | 2 h 26 min | [video](generations/sonnet-5.6-next/worlds_lofi.mp4) · [html](generations/sonnet-5.6-next/worlds.html) · [notes](generations/sonnet-5.6-next/NOTES.md) · [contact sheet](generations/sonnet-5.6-next/contact_sheet.jpg) |

Build time is wall-clock time from the agent's recorded start to its final notes. The generation's [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details, including what the label rests on.

**How the run was set up.**
- **Who started it:** a Claude Opus 5.5 session started the agent at the repo owner's request.
- **Check question:** the agent first answered the owner's short no-tools check question with "Anthropic". It mentioned that an automatically loaded memory note named the question as a routing check, without giving the answer.
- **The prompt:** the same agent then got `prompt.md` with its folder filled in, after a one-line lead-in. No instructions were sent during the build.
- **Shared GPU:** the same prompt ran in a GPT-6.2 Astra (Codex) session at the same time, and another Astra render ran on the same PC. They shared the GPU for part of the build, so the build time is not a clean speed measure. That Astra generation isn't in this repo.

## Sonnet 5.6 (next)

The film is 40.0 s at 1920×1080 and 60 fps, and the camera never cuts:
- **0–3.7 s, the void:** the outermost globe floats among stars and nebula.
- **3.7 s, the far future:** blue hour with an aurora. Crystalline towers on antigravity pads and a miniature star in four rotating containment rings. Hard-light bridges, a ring habitat and a space tether with climbers. Hover lanes, a drone swarm that morphs from a ringed planet into a helix, a manta and a knot. A holographic sky whale, a spire fabricated from converging particles, a teleport gate, and the museum plaza with the next globe in a ring field.
- **10.7 s, the present day:** golden hour. Skyscrapers, a stacked highway interchange, a subway in an open cut, a suspension bridge, an airport with a jet taking off, a stadium, wind turbines, cranes, and a glass monument in the park with phone flashes.
- **17.7 s, the industrial age, about 1890:** soot haze. Factories, chimneys and gasometers, a steam train on a brick viaduct, canal barges and a paddle steamer. A clock tower with moving hands, early motorcars, a zeppelin and balloons, and an iron-and-glass hall holding the globe in a brass armillary.
- **24.7 s, the medieval age:** morning. A moated hill castle, thatched cottages, a cathedral under construction with treadwheel cranes, a windmill and a watermill, a market, a tiltyard and strip fields, and the astronomer's loggia with the crystal orb.
- **31.7 s, the Stone Age:** a huge moon. A campfire with dancers, drummers and hide tents, mammoths by a moonlit river, wolves on a bluff, and a painted rock shelter. It ends on a fresh hand-print glowing in firelight.

How it works, from the agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md):
- **Five spaces:** each world lives in its own radius-100 sphere and stores only where its child globe sits. The camera moves between worlds by an exact similarity transform. In one shared space, the Stone Age would be about 1.5 × 10⁻⁷ of the outer scale.
- **Seamless re-base:** each world has its own camera spline in log-polar coordinates around its child globe. Speed divided by globe radius is the same on both sides of every crossing, so the camera's position and velocity match after the re-base.
- **The glass:** inner worlds are rendered into their own HDR targets. An analytic ray–sphere test per pixel composites them into the parent world, with refraction, chromatic split, Fresnel reflection and a rim glow. Just after a crossing, the parent world stays visible through the glass for about 1.9 s.
- **Checks the agent ran:**
  - Rendering 0.5 ms either side of each crossing changes the picture about as much as ordinary motion does.
  - A scan of all 2,399 consecutive frame pairs found no pop at any crossing.
  - Nine still times rendered pixel-identical across separate browser sessions.
- **Population:** about 380–690 instanced people in each world, plus vehicles and animals.

In its final reply and notes, the agent gave these limits:
- Only the far future and the present day have hundreds of vehicles. The 1890 world has 74, the medieval world 55 carts, and the Stone Age 14 sledges and 9 canoes.
- From about 31.7 to 33 s, the observatory's daylight shows through around the Stone Age night, so for about a second it looks like dusk.
- People and animals are simple low-poly figures, and they look simple in close-ups. Some details, such as canal barges, wolves and flint knappers, are brief or small in the 40 s cut.
- Refraction, see-through, depth of field and ambient occlusion are screen-space approximations.
- It was tested only in Edge on an RTX 3090. The page takes 27–60 s to build its scene before the first frame.

**Pure code:** the only URL in `worlds.html` is the three.js 0.170.0 core module. A check of the published copy found no `data:` URIs, base64 runs, model or texture loaders, large number tables or `Math.random` calls. Surfaces are shaded in the surface shader. The cave paintings are drawn at start-up with canvas 2D calls. The source is in [`src/`](generations/sonnet-5.6-next/src/), 16 hand-written modules that [`build.mjs`](generations/sonnet-5.6-next/build.mjs) concatenates into `worlds.html`. It is about 6,000 lines (550 KB).

**Rebuild:** follow [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md). It needs Windows with Edge, Node and ffmpeg. `npm ci`, then `node build.mjs`, then `node capture.mjs`. The verification scripts the agent used are in [`work/`](generations/sonnet-5.6-next/work/). Before publishing, a clean copy of the uploaded files was rebuilt on the same PC: `worlds.html` matched byte for byte, and `node capture.mjs stills` reproduced all nine stills byte for byte. The full video was not re-rendered for that check.

The repo has `worlds_lofi.mp4`: the agent's video re-encoded at about 16 Mbit/s, with the lofi track added. The agent's silent 207 MB master, `worlds.mp4`, is left out, and `node capture.mjs` rebuilds it.
