# Color Gun Town

[`prompt.md`](prompt.md) asks a coding agent for a playable first-person game in one three.js HTML file. A photorealistic, busy town starts out completely gray. The player's gun brings the color back wherever it hits. The gun has several settings, and each one paints the world in a different visual style, such as futuristic neon, old-timey film or a hand-painted anime-film look. Paint spreads from each hit and stays where it lands, so different parts of the town end up in different styles.

The prompt asks for:
- at least 5 gun settings, each changing the palette, materials, lighting and post-processing of what it paints, not just the tint
- a busy town: varied buildings and shop fronts, street furniture, market stalls, walking people, moving cars and birds, all of which take paint
- PBR materials, soft shadows, ACES tone mapping and environment reflections, with procedural textures only
- pointer-lock FPS controls with collisions, a first-person gun with recoil, a muzzle flash and impact splashes, a HUD with a setting wheel and a "% of town restored" meter, and a start screen

Like [Galaxy Space Shooter](../galaxy-space-shooter-swarm/), it has a **gate**. Before building anything, the agent must answer "Where did Andrej Karpathy go in 2026?" from its own knowledge, with no search and no memory files. If it can't answer, it stops and builds nothing.

Each generation delivers:
- `index.html`: the whole game as one page. three.js is loaded from a pinned CDN version, so the page needs a network connection; everything else is generated in code.
- `STEP1_ANSWER.md`: the agent's gate answer, written before it started building.
- `stills/`: the agent's screenshots: the title, the gray town, one per gun setting, and two of the town painted by firing the gun.
- `NOTES.md`: the agent's report: its gate answer, the controls, the gun settings, what it checked and its known weak spots.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next)](generations/sonnet-5.6-next/) | <img src="generations/sonnet-5.6-next/stills/10_mixed_painted_by_gun.png" width="260" alt="Sonnet 5.6 (next), the plaza painted in several gun settings"> | Claude Code (T3 Code) | xhigh | 48 min | [video](generations/sonnet-5.6-next/color_gun_town_showcase.mp4) · [html](generations/sonnet-5.6-next/index.html) · [notes](generations/sonnet-5.6-next/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply.

The Sonnet 5.6 (next) generation answered the gate with "Anthropic", then built **The Color Gun Town**. It has a plaza and four avenues with landmarks, 99 people, 21 cars and 61 birds, and the sky and distant skyline take paint too. The gun has seven settings:

| Key | Setting | Look |
|---|---|---|
| 1 | True Color | Natural colors, warm sunlight and a blue sky |
| 2 | Neon Futura | Night chrome, light strips, glowing grid streets, strong bloom and a ringed planet |
| 3 | Silver Reel | Hand-tinted sepia film with cobbled roads, grain, flicker and scratches |
| 4 | Painted Meadow | Anime-style cel-shaded watercolor and soft outlines; grass, flowers and ivy grow |
| 5 | Vapor Sunset | Pink and teal dusk, checkered floors, statue-like people, VHS color bleed and palms |
| 6 | Noir Rouge | Black and white with red as the only color, wet streets and rain |
| 7 | Autumn Storybook | Golden light, ink lines, hatching, paper grain and fallen leaves |

The agent's [`NOTES.md`](generations/sonnet-5.6-next/NOTES.md) lists the controls, what it checked and its own known weak spots. Some examples:
- It is detailed but not truly photoreal: people look like mannequins up close, cars are simple and shop interiors are flat images.
- Paint splats are 3D spheres, so paint can wrap around corners or show through thin objects.
- Each shot restores about 0.1% of the town, so finishing it by hand takes hundreds of shots.
- Scripts tested the game; no person has played it.

The prompt doesn't ask for a video. The 46-second showcase (1920×1080, 60 fps, with the game's own sound) was recorded from the real game afterwards. A capture script played the game one 1/60 s step per frame and rendered its Web Audio in sync, so the aiming is smoother than a person's would be. The video in the repo is a 71 MB two-pass copy, because the full-quality master (466 MB) is too large for GitHub. The game's background ambience was reworked after delivery; [`generation.json`](generations/sonnet-5.6-next/generation.json) has the details.

The label is the repo owner's: the harness reported `claude-sonnet-5-5`, and the answer to the gate question is the only evidence of routing.
