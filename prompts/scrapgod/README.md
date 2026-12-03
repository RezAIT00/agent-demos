# SCRAPGOD

[`prompt.md`](prompt.md) asks a coding agent for a playable first-person shooter in one three.js HTML file. You fight robots in a foundry orbiting a black hole, and everything you destroy comes back as the final boss.

The prompt names three things never to cut or fake:
1. **Every part comes off.** Robots are built from a shared kit of parts, each with its own health. Losing a leg, gun arm, head or core changes how the robot behaves.
2. **Nothing disappears.** Severed parts stay in the world.
3. **The scrap remembers.** The final boss is built from that debris, and its body reflects how you fought.

It also asks for:
- movement as the main toy: a swing-physics grapple, wall runs, slides, rail grinds, shield surfing, rocket riding and more
- three weapons and a magnetic gauntlet, five enemy types, three waves and a three-phase boss
- procedural visuals and Web Audio sound, with no external assets
- test hooks on `window.__GAME__`, and a check in a real browser before finishing

Each generation delivers:
- `scrapgod.html`: the game as one page. three.js loads from a pinned CDN version, so it needs a network connection.
- `src/` and `build.py`: the source, and the script that joins it into `scrapgod.html`.
- `stills/`: the agent's screenshots.
- `NOTES.md`: the agent's final report.

The prompt has no `{{FOLDER}}` placeholder, so run it in an empty working folder.

## Generations

| Generation | Still | Harness | Effort | Build time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/title.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the SCRAPGOD title screen over the foundry"> | Claude Code (T3 Code) | xhigh | 111 min | [game](generations/sonnet-5.6-next-new-checkpoint/scrapgod.html) · [source](generations/sonnet-5.6-next-new-checkpoint/src/) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) |

Build time is wall-clock time from sending the prompt to the agent's final reply. [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) has the token counts and what the label rests on.

## Playing it

Download `scrapgod.html` and double-click it. Only Chrome was tested.

| Action | Key |
|---|---|
| Move, jump (again in the air), dash | WASD, Space, Shift |
| Slide, or slam in the air | C |
| Grapple: hold to swing, tap to zip | E |
| Fire, gauntlet | Left mouse, right mouse |
| Kick, vent, Overclock | V, R, F |
| Weapons, pause | 1 2 3, Esc |
| Live movement tuning | ` |

## What the agent reports

- Its scripted movement tests passed (35 of 35), with no console errors in any scripted run.
- No person had played it at delivery, so movement feel, difficulty, length and sound are unproven.
- The final boss's legs pass through arena walls, and arena structures can partly hide it while it assembles.

<img src="generations/sonnet-5.6-next-new-checkpoint/stills/boss-assembly-colossus.png" width="49%" alt="The boss assembling from the debris"> <img src="generations/sonnet-5.6-next-new-checkpoint/stills/boss-dive-and-grip.png" width="49%" alt="The later boss phases and the stats screen">
